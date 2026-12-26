import { NextResponse } from "next/server";
import { createServiceClient, refundCredit, supabaseConfigured } from "@/lib/supabase";

export async function POST(request: Request) {
  const secret = process.env.WORKER_AUTH_SECRET;
  const header = request.headers.get("authorization");
  if (!secret || header !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!supabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured" }, { status: 503 });
  }

  const payload = (await request.json()) as {
    job_id?: string;
    status?: string;
    progress?: number;
    video_url?: string;
    blend_url?: string;
    error_message?: string;
    render_seconds?: number;
  };
  if (!payload.job_id || !payload.status) {
    return NextResponse.json({ error: "job_id and status are required" }, { status: 400 });
  }

  const service = createServiceClient();
  const { data: job, error } = await service
    .from("jobs")
    .select("id, user_id, status")
    .eq("id", payload.job_id)
    .single();
  if (error || !job) return NextResponse.json({ error: "unknown job" }, { status: 404 });

  await service
    .from("jobs")
    .update({
      status: payload.status,
      progress: payload.progress ?? (payload.status === "completed" ? 100 : undefined),
      video_url: payload.video_url ?? undefined,
      blend_url: payload.blend_url ?? undefined,
      error_message: payload.error_message ?? undefined,
      render_seconds: payload.render_seconds ?? undefined,
      updated_at: new Date().toISOString(),
    })
    .eq("id", payload.job_id);

  if (payload.status === "failed" && job.status !== "failed") {
    await refundCredit(job.user_id, job.id);
  }
  return NextResponse.json({ ok: true });
}
