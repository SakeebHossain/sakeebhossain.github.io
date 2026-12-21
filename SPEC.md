# Technical Specification: Screenplay-to-3D Animation SaaS

## 1. Overview
A web application that converts plain-English screenplays into 1080p 3D animated videos using **Blender 5.2 LTS (EEVEE)** on serverless Linux GPUs. Users purchase credit packs, submit a screenplay, and receive a deterministic, lip-synced 3D video (`.mp4`) and optional `.blend` scene file.

### Core Design Constraints
* **Zero-User Idle Cost:** All GPU compute must scale to zero when idle.
* **Deterministic 3D Pipeline:** No diffusion video models. Characters, sets, lighting, and cameras are staged programmatically via Blender Python (`bpy`).
* **Self-Hosted Audio:** TTS and phoneme extraction run inside the same GPU container as Blender to keep variable costs under ~$0.25 per 1-minute video.
* **Credit-Pack Billing:** No "unlimited" tiers. Credits are deducted atomically before job execution and refunded automatically on worker failure.

## 2. Tech Stack

| Layer | Technology | Notes |
| :--- | :--- | :--- |
| **Frontend & API** | Next.js (App Router, TypeScript, Tailwind CSS) | Hosted on Vercel. |
| **Database & Auth** | Supabase (PostgreSQL + Auth + Realtime) | Tracks users, credit balances, and live job status. |
| **Payments** | Stripe Checkout & Webhooks | One-time credit pack purchases (e.g., $5 = 15 credits). |
| **LLM Director** | Anthropic Claude API or Google Gemini API | Uses Structured Outputs to convert screenplay text -> `storyboard.json`. |
| **Serverless GPU** | Modal (Python SDK, `@app.function(gpu="L4")`) | Scales to zero; per-second billing. Uses Modal Volumes for `.blend` assets and voice models. |
| **3D Engine** | Blender 5.2 LTS (Headless Linux, EEVEE via EGL) | Single-GPU real-time rendering. |
| **Voice & Lip-Sync** | Piper TTS (self-hosted) + Rhubarb Lip Sync CLI | Generates 16-bit 44.1kHz `.wav` audio + JSON `mouthCues`. |
| **Video Assembly** | FFmpeg | Stitches PNG frame sequences + `.wav` dialogue into H.264 `.mp4`. |
| **Object Storage** | Cloudflare R2 (S3-compatible) | Stores final `.mp4` and `.blend` outputs with zero egress fees. |

## 3. Repository Structure

```text
/
├── SPEC.md
├── web/
│   ├── src/app/api/jobs/route.ts
│   ├── src/app/api/webhooks/modal/route.ts
│   ├── src/app/api/webhooks/stripe/route.ts
│   ├── src/app/dashboard/page.tsx
│   ├── src/app/page.tsx
│   └── src/lib/{director,supabase,r2}.ts
├── worker/
│   ├── modal_app.py
│   ├── pipeline.py
│   ├── tts_lipsync.py
│   ├── blender_stage.py
│   └── schemas.py
└── assets/
    ├── sets/
    ├── characters/
    └── voices/
```

## 4. Database Schema
See `web/supabase/migrations/001_init.sql` for `profiles`, `jobs`, `credit_transactions`, and the atomic `deduct_credit` / `refund_credit` functions.

## 5. Core Data Contract: `storyboard.json`
Validated with Zod in `web/src/lib/storyboard.ts` and Pydantic in `worker/schemas.py`. Required fields: `title`, `set_id`, `fps`, `resolution` `[1920, 1080]`, `cast`, and `shots` with camera presets, actions, and optional dialogue.

## 6. Blender Asset Contract
* Sets live at `assets/sets/<set_id>.blend` and contain `MARKER_A/B/C`, EEVEE lights, and cameras named `CAM_WIDE_ESTABLISHING`, `CAM_CLOSEUP_A`, `CAM_CLOSEUP_B`, and `CAM_OVER_SHOULDER_A`.
* Characters live at `assets/characters/<rig_asset>.blend` with collection `CHARACTER_ROOT`, Rhubarb shape keys `mouth_A` through `mouth_H` and `mouth_X`, emotion keys `emo_neutral`, `emo_happy`, `emo_angry`, `emo_surprised`, `emo_annoyed`, and NLA clips `idle_neutral`, `idle_sip_coffee`, `talk_gesture_01`, `point_accuse`, `walk_forward`.

## 7. Worker Pipeline
1. Piper writes each dialogue line, FFmpeg resamples it to 16-bit 44.1 kHz mono, and Rhubarb writes `mouthCues`.
2. `blender -b` stages the set, applies clips, emotions, and lip sync, then renders EEVEE PNGs. Production refuses a software renderer.
3. FFmpeg muxes frames and delayed dialogue into H.264/AAC.
4. The Modal worker uploads the MP4 and blend to R2 and calls the web webhook. Failures report `status: failed` so the credit is refunded.

## 8. API Routes
* `POST /api/jobs` authenticates, validates a 2,000 character screenplay, deducts one credit, directs the storyboard, and dispatches Modal.
* `POST /api/webhooks/modal` verifies `WORKER_AUTH_SECRET` and refunds on failure.
* `POST /api/webhooks/stripe` verifies the Stripe signature and fulfills credit packs idempotently on `stripe_session_id`.

## 9. Local verification notes
Phase 1 is verified with `python worker/pipeline.py --input worker/test_storyboard.json`. This development machine has no NVIDIA GPU, so local verification sets `ALLOW_SOFTWARE_GL=1`. Modal renders keep the NVIDIA EGL check and refuse `llvmpipe`.
