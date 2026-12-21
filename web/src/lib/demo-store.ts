import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";

export type DemoJob = {
  id: string;
  title: string;
  screenplay: string;
  status: string;
  progress: number;
  video_url: string | null;
  blend_url: string | null;
  error_message: string | null;
  created_at: string;
};

type Store = {
  credits: number;
  jobs: DemoJob[];
};

const STORE_PATH = path.join(process.cwd(), ".data", "store.json");

async function readStore(): Promise<Store> {
  try {
    return JSON.parse(await readFile(STORE_PATH, "utf8")) as Store;
  } catch {
    return { credits: 15, jobs: [] };
  }
}

async function writeStore(store: Store): Promise<void> {
  await mkdir(path.dirname(STORE_PATH), { recursive: true });
  await writeFile(STORE_PATH, JSON.stringify(store, null, 2));
}

export async function demoSnapshot(): Promise<Store> {
  return readStore();
}

export async function demoAddCredits(amount: number): Promise<number> {
  const store = await readStore();
  store.credits += amount;
  await writeStore(store);
  return store.credits;
}

export async function demoCreateJob(title: string, screenplay: string): Promise<DemoJob> {
  const store = await readStore();
  if (store.credits < 1) {
    throw new Error("Not enough credits");
  }
  store.credits -= 1;
  const job: DemoJob = {
    id: randomUUID(),
    title,
    screenplay,
    status: "queued",
    progress: 5,
    video_url: null,
    blend_url: null,
    error_message: null,
    created_at: new Date().toISOString(),
  };
  store.jobs.unshift(job);
  await writeStore(store);
  return job;
}

export async function demoUpdateJob(id: string, patch: Partial<DemoJob>): Promise<void> {
  const store = await readStore();
  store.jobs = store.jobs.map((job) => (job.id === id ? { ...job, ...patch } : job));
  await writeStore(store);
}

export async function demoRefund(id: string): Promise<void> {
  const store = await readStore();
  const job = store.jobs.find((item) => item.id === id);
  if (!job || job.status !== "failed") return;
  const already = store.jobs.find((item) => item.id === id && item.error_message?.includes("[refunded]"));
  if (already) return;
  store.credits += 1;
  job.error_message = `${job.error_message ?? "failed"} [refunded]`;
  await writeStore(store);
}
