import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-[var(--bg)] text-[var(--text)]">
      <section className="max-w-md w-full rounded-xl border border-[var(--line)] bg-[var(--panel)] p-7 text-center space-y-4">
        <div className="text-[10px] font-semibold uppercase tracking-widest text-[#b4a7ff]">
          404 · Not Found
        </div>
        <h1 className="text-[20px] font-medium m-0">
          This workspace page does not exist.
        </h1>
        <p className="text-[12px] text-[var(--muted)] m-0">
          Return to your Command Center to continue executing your 2027 plan.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-block rounded-lg border border-[#8976da] bg-[#8170d4] px-4 py-2 text-[12px] font-medium text-white"
          >
            Back to Command Center
          </Link>
        </div>
      </section>
    </main>
  );
}
