import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

const REPO = path.resolve(process.cwd(), "..");

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "invalid job" }, { status: 400 });
  }
  const file = path.join(REPO, "output", "jobs", id, "output.mp4");
  try {
    const data = await readFile(file);
    return new NextResponse(data, {
      headers: {
        "content-type": "video/mp4",
        "cache-control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "video not ready" }, { status: 404 });
  }
}
