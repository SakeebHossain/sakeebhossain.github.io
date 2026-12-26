# Screenplay Stage

This repository holds the personal site and a screenplay-to-3D animation pipeline.

- `/` and `/games/` are the existing static site.
- `worker/` turns a `storyboard.json` into a lip-synced 1080p MP4 with Piper, Rhubarb, Blender 5.2 EEVEE, and FFmpeg.
- `web/` is the Next.js dashboard, credit billing, and job API.
- `SPEC.md` is the product specification.

## Local render

The production worker requires an NVIDIA GPU and fails if EEVEE falls back to Mesa `llvmpipe`. On a machine without a GPU, allow software OpenGL explicitly:

```bash
bash worker/setup_local.sh
export BLENDER_BIN="$HOME/tools/blender/blender-5.2.6-linux-x64/blender"
export RHUBARB_BIN="$HOME/tools/rhubarb/Rhubarb-Lip-Sync-1.14.0-Linux/rhubarb"
export PIPER_PYTHON="$HOME/tools/venv/bin/python"
export ASSETS_DIR="$PWD/assets"
export ALLOW_SOFTWARE_GL=1
export EEVEE_SAMPLES=4
cd worker && "$PIPER_PYTHON" pipeline.py --input test_storyboard.json --output-dir ../output
```

Voice models (`assets/voices/*.onnx`) are downloaded by the setup script and are not committed.

## Web app

```bash
cd web
cp .env.example .env.local
npm install
LOCAL_RENDER=1 npm run dev
```

Without Supabase credentials the dashboard runs in local demo mode. Production needs the variables in `web/.env.example`, the SQL in `web/supabase/migrations/001_init.sql`, a Modal secret named `screenplay-3d-worker`, and the asset volume mounted at `/assets`.

```bash
modal deploy worker/modal_app.py
```
