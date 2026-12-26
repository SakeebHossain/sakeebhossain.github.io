import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { directScreenplay } from "@/lib/director";
import { demoCreateJob, demoSnapshot } from "@/lib/demo-store";
import { localRenderEnabled, startLocalRender } from "@/lib/local-render";
import { createServiceClient, createUserClient, deductCredit, refundCredit, supabaseConfigured } from "@/lib/supabase";

const MAX_CHARS = 2000;

export async function GET() {
  if (!supabaseConfigured()) {
    const store = await demoSnapshot();
    const { access } = await import("fs/promises");
    const path = await import("path");
    const repo = path.resolve(process.cwd(), "..");
    for (const job of store.jobs) {
      if (job.status === "completed" || job.status === "failed") continue;
      try {
        await access(path.join(repo, "output", "jobs", job.id, "result.json"));
        job.status = "completed";
        job.progress = 100;
        job.video_url = `/api/jobs/${job.id}/video`;
        job.blend_url = `/api/jobs/${job.id}/blend`;
        const { demoUpdateJob } = await import("@/lib/demo-store");
        await demoUpdateJob(job.id, job);
      } catch {
        // Render is still running or was not started.
      }
    }
    return NextResponse.json({ credits: store.credits, jobs: store.jobs, mode: "local-demo" });
  }
  const supabase = await createUserClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const service = createServiceClient();
  const [{ data: profile }, { data: jobs }] = await Promise.all([
    service.from("profiles").select("credits").eq("id", auth.user.id).single(),
    service.from("jobs").select("*").eq("user_id", auth.user.id).order("created_at", { ascending: false }),
  ]);
  return NextResponse.json({ credits: profile?.credits ?? 0, jobs: jobs ?? [], mode: "supabase" });
}

export async function POST(request: Request) {
  const body = (await request.json()) as { title?: string; screenplay?: string };
  const screenplay = (body.screenplay ?? "").trim();
  const title = (body.title ?? "Untitled scene").trim().slice(0, 120) || "Untitled scene";
  if (!screenplay) return NextResponse.json({ error: "Screenplay is required" }, { status: 400 });
  if (screenplay.length > MAX_CHARS) {
    return NextResponse.json({ error: "Screenplay must be 2000 characters or fewer" }, { status: 400 });
  }

  if (!supabaseConfigured()) {
    try {
      const job = await demoCreateJob(title, screenplay);
      const storyboard = await directScreenplay(screenplay, title);
      if (localRenderEnabled()) {
        void startLocalRender(job.id, storyboard);
      }
      return NextResponse.json({ job_id: job.id, storyboard });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not create job";
      return NextResponse.json({ error: message }, { status: 400 });
    }
  }

  const supabase = await createUserClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const jobId = randomUUID();
  const service = createServiceClient();
  const inserted = await service.from("jobs").insert({
    id: jobId,
    user_id: auth.user.id,
    title,
    screenplay,
    status: "queued",
    progress: 0,
  });
  if (inserted.error) {
    return NextResponse.json({ error: inserted.error.message }, { status: 500 });
  }

  const paid = await deductCredit(auth.user.id, jobId);
  if (!paid) {
    await service.from("jobs").delete().eq("id", jobId);
    return NextResponse.json({ error: "Not enough credits" }, { status: 402 });
  }

  try {
    await service
      .from("jobs")
      .update({ status: "directing", progress: 10, updated_at: new Date().toISOString() })
      .eq("id", jobId);
    const storyboard = await directScreenplay(screenplay, title);
    await service
      .from("jobs")
      .update({ storyboard_json: storyboard, status: "queued", progress: 20, updated_at: new Date().toISOString() })
      .eq("id", jobId);

    const modalUrl = process.env.MODAL_RENDER_URL;
    const secret = process.env.WORKER_AUTH_SECRET;
    const callback = process.env.PUBLIC_APP_URL
      ? `${process.env.PUBLIC_APP_URL.replace(/\/$/, "")}/api/webhooks/modal`
      : null;
    if (!modalUrl || !secret || !callback) {
      throw new Error("Render worker is not configured");
    }
    const dispatched = await fetch(modalUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({
        job_id: jobId,
        storyboard_json: storyboard,
        callback_url: callback,
      }),
    });
    if (!dispatched.ok) {
      throw new Error(`Worker rejected the job (${dispatched.status})`);
    }
    return NextResponse.json({ job_id: jobId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Job failed";
    await service
      .from("jobs")
      .update({ status: "failed", error_message: message, progress: 100 })
      .eq("id", jobId);
    await refundCredit(auth.user.id, jobId);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
