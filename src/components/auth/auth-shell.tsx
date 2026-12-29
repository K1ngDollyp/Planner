import Link from "next/link";

type AuthShellProps = {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
};

export function AuthShell({ eyebrow, title, subtitle, children, footer }: AuthShellProps) {
  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-12 bg-[var(--bg)] text-[var(--text)]">
      <div className="w-full max-w-[420px]">
        <div className="mb-8 flex justify-center">
          <Link href="/" className="flex items-center gap-2.5 text-[18px] font-semibold tracking-wide">
            <span className="brand-mark"><span /></span>
            <span>2027 <b className="text-[#b0a4ff] tracking-widest ml-0.5">OS</b></span>
          </Link>
        </div>

        <section className="rounded-xl border border-[#292a2e] bg-[#151618] p-7">
          <div className="text-[10px] font-semibold tracking-[0.14em] text-[#9f99ad] uppercase mb-2">
            {eyebrow}
          </div>
          <h1 className="text-[22px] font-medium tracking-tight text-[#eeedf0] mb-1.5">
            {title}
          </h1>
          <p className="text-[12px] leading-relaxed text-[#85838b] mb-6">
            {subtitle}
          </p>

          {children}
        </section>

        {footer && (
          <div className="mt-5 text-center text-[12px] text-[#85838b]">
            {footer}
          </div>
        )}
      </div>
    </main>
  );
}
