import { spawn } from "child_process";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { demoRefund, demoUpdateJob } from "./demo-store";
import type { Storyboard } from "./storyboard";

const REPO = path.resolve(process.cwd(), "..");

export function localRenderEnabled(): boolean {
  return process.env.LOCAL_RENDER === "1";
}

export async function startLocalRender(jobId: string, storyboard: Storyboard): Promise<void> {
  const work = path.join(REPO, "output", "jobs", jobId);
  await mkdir(work, { recursive: true });
  const storyboardPath = path.join(work, "storyboard.json");
  await writeFile(storyboardPath, JSON.stringify(storyboard, null, 2));
  await demoUpdateJob(jobId, { status: "rendering", progress: 25 });

  const python = process.env.PIPER_PYTHON ?? "python3";
  const child = spawn(
    python,
    ["pipeline.py", "--input", storyboardPath, "--output-dir", work],
    {
      cwd: path.join(REPO, "worker"),
      env: {
        ...process.env,
        ALLOW_SOFTWARE_GL: process.env.ALLOW_SOFTWARE_GL ?? "1",
        EEVEE_SAMPLES: process.env.EEVEE_SAMPLES ?? "4",
        ASSETS_DIR: process.env.ASSETS_DIR ?? path.join(REPO, "assets"),
      },
      stdio: "ignore",
      detached: true,
    },
  );
  child.unref();

  const timer = setInterval(async () => {
    try {
      const { access } = await import("fs/promises");
      await access(path.join(work, "result.json"));
      clearInterval(timer);
      await demoUpdateJob(jobId, {
        status: "completed",
        progress: 100,
        video_url: `/api/jobs/${jobId}/video`,
        blend_url: `/api/jobs/${jobId}/blend`,
      });
    } catch {
      // Still rendering.
    }
  }, 4000);

  child.on("exit", async (code) => {
    if (code === 0) return;
    clearInterval(timer);
    await demoUpdateJob(jobId, {
      status: "failed",
      progress: 100,
      error_message: `Local render exited with code ${code}`,
    });
    await demoRefund(jobId);
  });
}
