import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

const REPO = path.resolve(process.cwd(), "..");

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "invalid job" }, { status: 400 });
  }
  const file = path.join(REPO, "output", "jobs", id, "output.blend");
  try {
    const data = await readFile(file);
    return new NextResponse(data, {
      headers: {
        "content-type": "application/octet-stream",
        "content-disposition": `attachment; filename="${id}.blend"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "blend not ready" }, { status: 404 });
  }
}
