"use client";

import { useMemo, useState, useTransition } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Edit3, Loader2, Plus, Trash2, X } from "lucide-react";
import {
  addFinancialContributionAction,
  deleteFinancialContributionAction,
  deleteFinancialGoalAction,
  upsertFinancialGoalAction,
} from "@/lib/actions/finance";
import type { FinanceWorkspaceData } from "@/lib/data/finance";
import type { FinancialGoal, FinancialTargetType } from "@/types/database";

const CURRENCIES = ["NGN", "USD", "EUR", "GBP", "KES", "ZAR", "CAD"];

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: currency || "NGN",
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

export function FinanceWorkspace({ data }: { data: FinanceWorkspaceData }) {
  const [isPending, startTransition] = useTransition();
  const [typeFilter, setTypeFilter] = useState<"all" | FinancialTargetType>(
    "all"
  );

  // Target Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState<FinancialGoal | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [targetType, setTargetType] =
    useState<FinancialTargetType>("savings");
  const [targetAmount, setTargetAmount] = useState("");
  const [currency, setCurrency] = useState(data.defaultCurrency || "NGN");
  const [targetDate, setTargetDate] = useState("2027-12-31");
  const [goalId, setGoalId] = useState("");
  const [notes, setNotes] = useState("");

  // Contribution Modal / Selected Target
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [contribAmount, setContribAmount] = useState("");
  const [contribDate, setContribDate] = useState(data.todayIso);
  const [contribNote, setContribNote] = useState("");

  const filteredTargets = useMemo(
    () =>
      data.financialGoals.filter((fg) =>
        typeFilter === "all" ? true : fg.target_type === typeFilter
      ),
    [data.financialGoals, typeFilter]
  );

  const selectedTarget = useMemo(
    () => data.financialGoals.find((fg) => fg.id === selectedId) ?? null,
    [data.financialGoals, selectedId]
  );

  function openNewTarget() {
    setEditingTarget(null);
    setTitle("");
    setTargetType("savings");
    setTargetAmount("");
    setCurrency(data.defaultCurrency || "NGN");
    setTargetDate("2027-12-31");
    setGoalId("");
    setNotes("");
    setError(null);
    setEditorOpen(true);
  }

  function openEditTarget(fg: FinancialGoal) {
    setEditingTarget(fg);
    setTitle(fg.title);
    setTargetType(fg.target_type);
    setTargetAmount(String(fg.target_amount));
    setCurrency(fg.currency || "NGN");
    setTargetDate(fg.target_date ?? "");
    setGoalId(fg.goal_id ?? "");
    setNotes(fg.notes ?? "");
    setError(null);
    setEditorOpen(true);
  }

  function handleSaveTarget(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await upsertFinancialGoalAction({
        id: editingTarget?.id,
        goalId: goalId || null,
        title,
        targetType,
        targetAmount: Number(targetAmount),
        currency,
        targetDate: targetDate || null,
        notes,
      });
      if (!res.ok) {
        setError(res.error ?? "Unable to save financial target");
        return;
      }
      setEditorOpen(false);
    });
  }

  function handleLogContribution(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTarget) return;
    setError(null);
    startTransition(async () => {
      const res = await addFinancialContributionAction({
        financialGoalId: selectedTarget.id,
        amount: Number(contribAmount),
        contributionDate: contribDate,
        note: contribNote,
      });
      if (!res.ok) {
        setError(res.error ?? "Unable to log contribution");
        return;
      }
      setContribAmount("");
      setContribNote("");
    });
  }

  const savingsTargets = data.financialGoals.filter(
    (g) => g.target_type === "savings"
  );
  const incomeTargets = data.financialGoals.filter(
    (g) => g.target_type === "income"
  );
  const expenseTargets = data.financialGoals.filter(
    (g) => g.target_type === "expense"
  );

  const sumByCurrency = (
    items: FinancialGoal[],
    field: "target_amount" | "current_amount",
    curr: string
  ) =>
    items
      .filter((i) => i.currency === curr)
      .reduce((acc, i) => acc + Number(i[field] ?? 0), 0);

  const primaryCurr = data.defaultCurrency || "NGN";
  const secondaryCurr = data.secondaryCurrency;

  // Monthly contribution trend series (last 6+ active months from real contributions)
  const monthlyTrendData = useMemo(() => {
    const bucket = new Map<string, number>();
    for (const c of data.contributions) {
      const ym = c.contribution_date.slice(0, 7);
      const fg = data.financialGoals.find((g) => g.id === c.financial_goal_id);
      if (fg && fg.currency === primaryCurr) {
        bucket.set(ym, (bucket.get(ym) ?? 0) + Number(c.amount ?? 0));
      }
    }
    return Array.from(bucket.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([month, amount]) => ({ month, amount }));
  }, [data.contributions, data.financialGoals, primaryCurr]);

  return (
    <div className="content section-content">
      <div className="section-page-heading">
        <div>
          <div className="eyebrow">
            <span className="spark">✳</span>INTENTIONAL STEWARDSHIP
          </div>
          <h1>
            Financial <span>targets.</span>
          </h1>
          <p className="welcome-sub">
            Track savings targets, income goals, planned expenses, financial milestones, and historical contributions ({data.defaultCurrency} default).
          </p>
        </div>

        <button
          type="button"
          onClick={openNewTarget}
          className="setup-button cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" /> New financial target
        </button>
      </div>

      {/* Summary Strip (Dual-Currency) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4">
          <div className="text-[9px] font-semibold uppercase tracking-wider text-[var(--dim)]">
            SAVINGS PROGRESS ({primaryCurr})
          </div>
          <div className="text-[19px] font-medium mt-1 text-emerald-300">
            {formatMoney(sumByCurrency(savingsTargets, "current_amount", primaryCurr), primaryCurr)}
          </div>
          <div className="text-[11px] text-[var(--muted)]">
            of {formatMoney(sumByCurrency(savingsTargets, "target_amount", primaryCurr), primaryCurr)} target
          </div>
          {secondaryCurr && (
            <div className="mt-2 pt-2 border-t border-[var(--line)] text-[11px] text-[var(--muted)]">
              <strong className="text-emerald-300/90">
                {formatMoney(sumByCurrency(savingsTargets, "current_amount", secondaryCurr), secondaryCurr)}
              </strong>{" "}
              of {formatMoney(sumByCurrency(savingsTargets, "target_amount", secondaryCurr), secondaryCurr)} ({secondaryCurr})
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4">
          <div className="text-[9px] font-semibold uppercase tracking-wider text-[var(--dim)]">
            INCOME TARGETS ({primaryCurr})
          </div>
          <div className="text-[19px] font-medium mt-1 text-[#b4a7ff]">
            {formatMoney(sumByCurrency(incomeTargets, "current_amount", primaryCurr), primaryCurr)}
          </div>
          <div className="text-[11px] text-[var(--muted)]">
            of {formatMoney(sumByCurrency(incomeTargets, "target_amount", primaryCurr), primaryCurr)} target
          </div>
          {secondaryCurr && (
            <div className="mt-2 pt-2 border-t border-[var(--line)] text-[11px] text-[var(--muted)]">
              <strong className="text-[#b4a7ff]/90">
                {formatMoney(sumByCurrency(incomeTargets, "current_amount", secondaryCurr), secondaryCurr)}
              </strong>{" "}
              of {formatMoney(sumByCurrency(incomeTargets, "target_amount", secondaryCurr), secondaryCurr)} ({secondaryCurr})
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4">
          <div className="text-[9px] font-semibold uppercase tracking-wider text-[var(--dim)]">
            PLANNED EXPENSES FUNDED ({primaryCurr})
          </div>
          <div className="text-[19px] font-medium mt-1">
            {formatMoney(sumByCurrency(expenseTargets, "current_amount", primaryCurr), primaryCurr)}
          </div>
          <div className="text-[11px] text-[var(--muted)]">
            of {formatMoney(sumByCurrency(expenseTargets, "target_amount", primaryCurr), primaryCurr)} budgeted
          </div>
          {secondaryCurr && (
            <div className="mt-2 pt-2 border-t border-[var(--line)] text-[11px] text-[var(--muted)]">
              <strong className="text-[var(--text)]">
                {formatMoney(sumByCurrency(expenseTargets, "current_amount", secondaryCurr), secondaryCurr)}
              </strong>{" "}
              of {formatMoney(sumByCurrency(expenseTargets, "target_amount", secondaryCurr), secondaryCurr)} ({secondaryCurr})
            </div>
          )}
        </div>
      </div>

      {/* Monthly Contributions Cashflow Chart */}
      {monthlyTrendData.length > 0 && (
        <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 mb-5 space-y-2.5">
          <div>
            <h3 className="text-[14px] font-medium m-0">
              Monthly Contributions Trend ({primaryCurr})
            </h3>
            <p className="text-[11px] text-[var(--muted)] m-0">
              Verified contributions logged across your {primaryCurr} financial targets.
            </p>
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyTrendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#292a2e" />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: "#929198" }} />
                <YAxis tick={{ fontSize: 10, fill: "#929198" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#151618",
                    borderColor: "#292a2e",
                    fontSize: "11px",
                  }}
                />
                <Bar dataKey="amount" name={primaryCurr} fill="#7cc8a2" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 border-b border-[var(--line)] pb-3 mb-5">
        {(
          [
            { id: "all", label: "All Targets" },
            { id: "savings", label: "Savings" },
            { id: "income", label: "Income" },
            { id: "expense", label: "Planned Expenses" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTypeFilter(t.id)}
            className={`rounded-md px-3 py-1.5 text-[11px] font-medium cursor-pointer ${
              typeFilter === t.id
                ? "bg-[#8170d4]/20 text-[#c5baff] border border-[#8976da]/50"
                : "text-[var(--muted)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {filteredTargets.length === 0 ? (
        <section className="section-empty surface">
          <div className="section-empty-icon">¤</div>
          <h2>No financial targets configured yet.</h2>
          <p>
            Set a savings goal, annual income target, or planned major expense in {data.defaultCurrency} or your preferred currency.
          </p>
          <button
            type="button"
            onClick={openNewTarget}
            className="empty-action cursor-pointer"
          >
            Add financial target <span>＋</span>
          </button>
        </section>
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2">
          {filteredTargets.map((fg) => {
            const target = Number(fg.target_amount ?? 0);
            const current = Number(fg.current_amount ?? 0);
            const pct =
              target > 0
                ? Math.min(100, Math.round((current / target) * 100))
                : 0;
            const fgContribs = data.contributions.filter(
              (c) => c.financial_goal_id === fg.id
            );

            return (
              <article
                key={fg.id}
                onClick={() => setSelectedId(fg.id)}
                className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3 hover:border-[#8976da]/60 transition cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded bg-[#8170d4]/20 px-2 py-0.5 text-[9px] uppercase font-semibold tracking-wider text-[#c5baff]">
                      {fg.target_type}
                    </span>
                    <h3 className="text-[15px] font-medium m-0 mt-1.5">
                      {fg.title}
                    </h3>
                  </div>
                  <span className="text-[15px] font-semibold text-[#b4a7ff]">
                    {pct}%
                  </span>
                </div>

                <div className="text-[13px]">
                  <strong>{formatMoney(current, fg.currency)}</strong>{" "}
                  <span className="text-[var(--muted)]">
                    of {formatMoney(target, fg.currency)}
                  </span>
                </div>

                <div className="h-2 rounded-full bg-[var(--bg)] overflow-hidden">
                  <div
                    className="h-full bg-[#8876ef]"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {/* Financial Milestone Checkpoints (25% / 50% / 75% / 100%) */}
                <div className="grid grid-cols-4 gap-1.5 pt-1">
                  {[25, 50, 75, 100].map((mark) => (
                    <div
                      key={mark}
                      className={`rounded border px-2 py-1 text-center text-[9px] ${
                        pct >= mark
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                          : "border-[var(--line)] bg-[var(--bg)] text-[var(--dim)]"
                      }`}
                    >
                      {mark}% ({formatMoney((target * mark) / 100, fg.currency)})
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between text-[10px] text-[var(--muted)] pt-1">
                  <span>{fgContribs.length} contribution(s) logged</span>
                  <span>
                    {fg.target_date ? `Target: ${fg.target_date}` : "2027"}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Financial Target Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-xl border border-[var(--line)] bg-[var(--panel)] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[18px] font-medium">
                {editingTarget ? "Edit financial target" : "New financial target"}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1 text-[var(--muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTarget} className="space-y-4">
              {error && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-200">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-[11px] text-[var(--muted)] mb-1">
                  Target title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., 2027 Emergency Reserve Fund"
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[13px]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Type
                  </label>
                  <select
                    value={targetType}
                    onChange={(e) =>
                      setTargetType(e.target.value as FinancialTargetType)
                    }
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                  >
                    <option value="savings">Savings target</option>
                    <option value="income">Income target</option>
                    <option value="expense">Planned expense</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Target amount *
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="1"
                    required
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    placeholder="5000000"
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Linked annual goal (optional)
                  </label>
                  <select
                    value={goalId}
                    onChange={(e) => setGoalId(e.target.value)}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                  >
                    <option value="">None</option>
                    {data.annualGoals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Target date
                  </label>
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[var(--muted)] mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contribution cadence or purpose..."
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
                />
              </div>

              <div className="pt-3 border-t border-[var(--line)] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="rounded-lg border border-[var(--line)] px-4 py-2 text-[12px] text-[var(--muted)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#8976da] bg-[#8170d4] px-4 py-2 text-[12px] font-medium text-white cursor-pointer"
                >
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save target
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Contribution & History Drawer */}
      {selectedTarget && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/60 backdrop-blur-xs">
          <aside className="w-full max-w-lg h-full bg-[var(--panel)] border-l border-[var(--line)] p-6 overflow-y-auto flex flex-col gap-5">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[#b4a7ff]">
                  {selectedTarget.target_type} · {selectedTarget.currency}
                </span>
                <h2 className="text-[20px] font-medium m-0">
                  {selectedTarget.title}
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const fg = selectedTarget;
                    setSelectedId(null);
                    openEditTarget(fg);
                  }}
                  className="p-1.5 rounded border border-[var(--line)] text-[var(--muted)] cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="p-1.5 text-[var(--muted)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4">
              <div className="text-[22px] font-medium text-emerald-300">
                {formatMoney(
                  Number(selectedTarget.current_amount ?? 0),
                  selectedTarget.currency
                )}
              </div>
              <div className="text-[12px] text-[var(--muted)]">
                Target:{" "}
                {formatMoney(
                  Number(selectedTarget.target_amount ?? 0),
                  selectedTarget.currency
                )}
              </div>
            </div>

            <form
              onSubmit={handleLogContribution}
              className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4 space-y-3"
            >
              <div className="text-[13px] font-medium">Log contribution</div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="number"
                  step="any"
                  min="1"
                  required
                  value={contribAmount}
                  onChange={(e) => setContribAmount(e.target.value)}
                  placeholder={`Amount (${selectedTarget.currency})`}
                  className="rounded border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
                />
                <input
                  type="date"
                  value={contribDate}
                  onChange={(e) => setContribDate(e.target.value)}
                  className="rounded border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
                />
              </div>
              <input
                type="text"
                value={contribNote}
                onChange={(e) => setContribNote(e.target.value)}
                placeholder="Note (e.g., April salary allocation)"
                className="w-full rounded border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
              />
              <button
                type="submit"
                disabled={isPending}
                className="w-full rounded-lg bg-[#8170d4] py-2 text-[12px] font-medium text-white cursor-pointer"
              >
                Add contribution
              </button>
            </form>

            <section className="space-y-2 flex-1">
              <h3 className="text-[13px] font-medium m-0">
                Historical contributions
              </h3>
              {data.contributions.filter(
                (c) => c.financial_goal_id === selectedTarget.id
              ).length === 0 ? (
                <p className="text-[12px] text-[var(--muted)]">
                  No contributions recorded yet.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {data.contributions
                    .filter((c) => c.financial_goal_id === selectedTarget.id)
                    .map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[12px]"
                      >
                        <div>
                          <div className="font-medium text-emerald-300">
                            +{formatMoney(Number(c.amount), selectedTarget.currency)}
                          </div>
                          <div className="text-[10px] text-[var(--muted)]">
                            {c.contribution_date}
                            {c.note ? ` · ${c.note}` : ""}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              await deleteFinancialContributionAction(c.id);
                            })
                          }
                          className="text-[var(--dim)] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </section>

            <div className="pt-3 border-t border-[var(--line)] flex justify-end">
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    await deleteFinancialGoalAction(selectedTarget.id);
                    setSelectedId(null);
                  })
                }
                className="inline-flex items-center gap-1 text-[12px] text-red-400 hover:underline cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete target
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
