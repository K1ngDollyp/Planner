"use client";

import Link from "next/link";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-[var(--bg)] text-[var(--text)]">
      <section className="max-w-md w-full rounded-xl border border-[var(--line)] bg-[var(--panel)] p-7 text-center space-y-4">
        <div className="text-[10px] font-semibold uppercase tracking-widest text-[#b4a7ff]">
          2027 OS · Recovery
        </div>
        <h1 className="text-[20px] font-medium m-0">
          Something interrupted this view.
        </h1>
        <p className="text-[12px] text-[var(--muted)] leading-relaxed m-0">
          Your saved workspace data is safe. Try reloading this section or return to Command Center.
        </p>
        <div className="flex items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={reset}
            className="rounded-lg border border-[#8976da] bg-[#8170d4] px-4 py-2 text-[12px] font-medium text-white cursor-pointer"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-lg border border-[var(--line)] px-4 py-2 text-[12px] text-[var(--muted)]"
          >
            Command Center
          </Link>
        </div>
      </section>
    </main>
  );
}
