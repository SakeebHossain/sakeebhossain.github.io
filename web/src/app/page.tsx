import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-4xl flex-col justify-center gap-6 px-4 py-16">
      <p className="text-sm uppercase tracking-[0.25em] text-amber-700">Deterministic 3D</p>
      <h1 className="max-w-2xl text-5xl font-semibold tracking-tight">
        Turn a screenplay into a lip-synced 1080p scene.
      </h1>
      <p className="max-w-2xl text-lg text-stone-600">
        Characters, cameras, and lighting are staged in Blender. Dialogue is spoken with
        self-hosted Piper voices and timed with Rhubarb mouth cues. One credit renders one scene.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/dashboard" className="rounded-full bg-stone-900 px-5 py-2 text-white">
          Open dashboard
        </Link>
        <span className="rounded-full border border-stone-300 px-5 py-2 text-stone-700">
          $5 buys 15 credits
        </span>
      </div>
    </main>
  );
}
