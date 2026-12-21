"use client";

import { FormEvent, useEffect, useState } from "react";

type Job = {
  id: string;
  title: string;
  status: string;
  progress: number;
  video_url: string | null;
  error_message: string | null;
  created_at: string;
};

export function DashboardClient() {
  const [title, setTitle] = useState("Coffee Break");
  const [screenplay, setScreenplay] = useState(
    "ALICE: You finished the coffee.\nBOB: I needed it.",
  );
  const [credits, setCredits] = useState<number | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [mode, setMode] = useState("local-demo");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const response = await fetch("/api/jobs");
    const payload = await response.json();
    if (!response.ok) {
      setError(payload.error ?? "Could not load jobs");
      return;
    }
    setCredits(payload.credits);
    setJobs(payload.jobs ?? []);
    setMode(payload.mode ?? "supabase");
  }

  useEffect(() => {
    const initial = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => void refresh(), 3000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const response = await fetch("/api/jobs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title, screenplay }),
    });
    const payload = await response.json();
    setBusy(false);
    if (!response.ok) {
      setError(payload.error ?? "Could not start the render");
      return;
    }
    await refresh();
  }

  async function buyCredits() {
    setError(null);
    const response = await fetch("/api/checkout", { method: "POST" });
    const payload = await response.json();
    if (!response.ok) {
      setError(payload.error ?? "Checkout failed");
      return;
    }
    if (payload.url) {
      window.location.href = payload.url;
      return;
    }
    await refresh();
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-amber-700">Screenplay stage</p>
          <h1 className="text-3xl font-semibold">Dashboard</h1>
        </div>
        <div className="rounded-2xl border border-stone-300 bg-white px-4 py-3 text-right">
          <p className="text-sm text-stone-500">Credits</p>
          <p className="text-2xl font-semibold">{credits ?? "—"}</p>
          <button
            type="button"
            onClick={() => void buyCredits()}
            className="mt-2 rounded-full bg-stone-900 px-3 py-1 text-sm text-white"
          >
            Buy 15 credits · $5
          </button>
        </div>
      </header>

      {mode === "local-demo" && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Local demo mode is on because Supabase, Stripe, and Modal are not configured on this
          machine. Submitting a screenplay spends a demo credit and, when local rendering is
          enabled, runs the Blender pipeline here.
        </p>
      )}

      <form onSubmit={(event) => void onSubmit(event)} className="rounded-2xl border border-stone-300 bg-white p-4">
        <label className="block text-sm font-medium">
          Title
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
          />
        </label>
        <label className="mt-4 block text-sm font-medium">
          Screenplay
          <textarea
            value={screenplay}
            onChange={(event) => setScreenplay(event.target.value)}
            maxLength={2000}
            rows={8}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm"
          />
        </label>
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-sm text-stone-500">{screenplay.length}/2000</p>
          <button
            type="submit"
            disabled={busy}
            className="rounded-full bg-amber-700 px-4 py-2 text-white disabled:opacity-60"
          >
            {busy ? "Submitting…" : "Render scene · 1 credit"}
          </button>
        </div>
        {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      </form>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Jobs</h2>
        {jobs.length === 0 && <p className="text-stone-500">No renders yet.</p>}
        {jobs.map((job) => (
          <article key={job.id} className="rounded-2xl border border-stone-300 bg-white p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-medium">{job.title}</h3>
              <p className="text-sm text-stone-500">
                {job.status} · {job.progress}%
              </p>
            </div>
            {job.error_message && <p className="mt-2 text-sm text-red-700">{job.error_message}</p>}
            {job.video_url && (
              <video className="mt-3 w-full rounded-xl bg-black" controls src={job.video_url} />
            )}
          </article>
        ))}
      </section>
    </main>
  );
}
