"use client";

import { useState, useTransition } from "react";
import {
  CheckCircle2,
  Database,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  applyConfirmedAssistantProposalAction,
  askAssistantAction,
} from "@/lib/actions/assistant";
import type { AssistantProposedAction } from "@/lib/domain/assistant-context";
import type { AssistantWorkspaceData } from "@/lib/data/assistant";

type ChatTurn = {
  id: string;
  userPrompt: string;
  providerUsed: string;
  verifiedFactsSection: string;
  recommendationsSection: string;
  proposedAction: AssistantProposedAction | null;
  proposalStatus?: "pending" | "applied" | "dismissed";
  proposalResultMessage?: string;
};

const COACHING_MODES = [
  { id: "weekly_reset", label: "Weekly Reset", prompt: "What did I accomplish this week and what should I adjust?" },
  { id: "deadline_triage", label: "Deadline Triage", prompt: "Which goals need my attention?" },
  { id: "overload_check", label: "Overload Check", prompt: "What should I prioritise tomorrow?" },
  { id: "quarterly_review", label: "Quarterly Strategy", prompt: "How much progress have I made this quarter?" },
];

const SUGGESTED_QUERIES = [
  "Which goals need my attention?",
  "What did I accomplish this week?",
  "Which goals have I neglected?",
  "What should I prioritise tomorrow?",
  "How much progress have I made this quarter?",
  "Break down: Earn Professional Cloud Architect Certification",
];

export function AssistantWorkspace({
  data,
}: {
  data: AssistantWorkspaceData;
}) {
  const [isPending, startTransition] = useTransition();
  const [prompt, setPrompt] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [error, setError] = useState<string | null>(null);

  function submitQuery(queryText: string) {
    const clean = queryText.trim();
    if (!clean) return;
    setError(null);

    startTransition(async () => {
      const res = await askAssistantAction(clean);
      if (!res.ok || !res.reply) {
        setError(res.error ?? "Unable to process query.");
        return;
      }

      setTurns((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          userPrompt: clean,
          providerUsed: res.reply!.providerUsed,
          verifiedFactsSection: res.reply!.verifiedFactsSection,
          recommendationsSection: res.reply!.recommendationsSection,
          proposedAction: res.reply!.proposedAction,
          proposalStatus: res.reply!.proposedAction ? "pending" : undefined,
        },
      ]);
      setPrompt("");
    });
  }

  function handleConfirmProposal(turnId: string, proposal: AssistantProposedAction) {
    setError(null);
    startTransition(async () => {
      const res = await applyConfirmedAssistantProposalAction(proposal);
      if (!res.ok) {
        setError(res.error ?? "Could not apply proposal.");
        return;
      }

      setTurns((prev) =>
        prev.map((t) =>
          t.id === turnId
            ? {
                ...t,
                proposalStatus: "applied",
                proposalResultMessage: res.message ?? "Applied to workspace.",
              }
            : t
        )
      );
    });
  }

  function handleDismissProposal(turnId: string) {
    setTurns((prev) =>
      prev.map((t) =>
        t.id === turnId ? { ...t, proposalStatus: "dismissed" } : t
      )
    );
  }

  return (
    <div className="content section-content">
      <div className="section-page-heading">
        <div>
          <div className="eyebrow">
            <span className="spark">✳</span>GROUNDED INTELLIGENCE
          </div>
          <h1>
            AI productivity <span>assistant.</span>
          </h1>
          <p className="welcome-sub">
            Evidence-backed goal breakdown, weekly planning, and accountability. Never fabricates records or modifies data without your confirmation.
          </p>
        </div>
      </div>

      {/* Status & Privacy Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--panel)] px-4 py-2.5 text-[11px] text-[var(--muted)] mb-5">
        <span className="flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          Scoped strictly to your private authenticated workspace records.
        </span>
        <span>
          Engine: <strong className="text-[#c5baff]">{data.aiProviderLabel}</strong>
        </span>
      </div>

      {/* Coaching Mode Presets */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
        {COACHING_MODES.map((mode) => (
          <button
            key={mode.id}
            type="button"
            disabled={isPending}
            onClick={() => submitQuery(mode.prompt)}
            className="text-left rounded-xl border border-[#8976da]/30 bg-[#8170d4]/10 p-3 hover:border-[#8976da] transition cursor-pointer"
          >
            <div className="text-[12px] font-medium text-[#d5ccff]">
              {mode.label}
            </div>
            <div className="text-[10px] text-[var(--muted)] mt-0.5 line-clamp-1">
              {mode.prompt}
            </div>
          </button>
        ))}
      </div>

      {/* Suggested Prompts */}
      <div className="flex flex-wrap gap-2 mb-5">
        {SUGGESTED_QUERIES.map((q) => (
          <button
            key={q}
            type="button"
            disabled={isPending}
            onClick={() => submitQuery(q)}
            className="rounded-full border border-[var(--line)] bg-[var(--panel)] px-3 py-1.5 text-[11px] text-[var(--muted)] hover:border-[#8976da] hover:text-[var(--text)] transition cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-[12px] text-red-200">
          {error}
        </div>
      )}

      {/* Conversation Stream */}
      <div className="space-y-4 flex-1 mb-5">
        {turns.length === 0 ? (
          <section className="section-empty surface">
            <div className="section-empty-icon">✳</div>
            <h2>Ask about your real progress or break down a 2027 ambition.</h2>
            <p>
              Every answer explicitly separates verified database facts from advisory recommendations, and any goal or task proposal requires your explicit confirmation.
            </p>
          </section>
        ) : (
          turns.map((turn) => (
            <div
              key={turn.id}
              className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[var(--line)] pb-2.5">
                <span className="text-[13px] font-medium text-[var(--text)]">
                  “{turn.userPrompt}”
                </span>
                <span className="text-[10px] text-[var(--dim)]">
                  {turn.providerUsed}
                </span>
              </div>

              {/* Verified Database Facts */}
              <div className="rounded-lg border border-[var(--line)] bg-[var(--bg)] p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                  <Database className="h-3.5 w-3.5" /> Verified Database Records
                </div>
                <pre className="whitespace-pre-wrap font-sans text-[12px] text-[var(--text)] m-0 leading-relaxed">
                  {turn.verifiedFactsSection}
                </pre>
              </div>

              {/* Recommendations */}
              <div className="rounded-lg border border-[#8976da]/30 bg-[#8170d4]/10 p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#c5baff]">
                  <Sparkles className="h-3.5 w-3.5" /> Advisory Recommendation
                </div>
                <p className="text-[12px] text-[var(--text)] m-0 leading-relaxed">
                  {turn.recommendationsSection}
                </p>
              </div>

              {/* Explicit Confirmation Gate for Proposed Actions */}
              {turn.proposedAction && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-200">
                      Proposed Workspace Action — Confirmation Required
                    </span>
                    {turn.proposalStatus === "applied" && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Confirmed
                      </span>
                    )}
                  </div>

                  <div className="text-[13px] font-medium">
                    {turn.proposedAction.summary}
                  </div>

                  {turn.proposedAction.goalDraft && (
                    <ul className="text-[11px] text-[var(--muted)] space-y-1 list-disc list-inside">
                      {turn.proposedAction.goalDraft.milestones.map((m, idx) => (
                        <li key={idx}>
                          Q{m.quarter}: {m.title}
                        </li>
                      ))}
                    </ul>
                  )}

                  {turn.proposedAction.taskDrafts && (
                    <ul className="text-[11px] text-[var(--muted)] space-y-1 list-disc list-inside">
                      {turn.proposedAction.taskDrafts.map((t, idx) => (
                        <li key={idx}>
                          {t.title} ({t.priority}, scheduled {t.scheduledDate})
                        </li>
                      ))}
                    </ul>
                  )}

                  {turn.proposalStatus === "pending" && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          handleConfirmProposal(turn.id, turn.proposedAction!)
                        }
                        className="rounded-md bg-[#8170d4] px-3.5 py-1.5 text-[11px] font-medium text-white hover:bg-[#9685eb] cursor-pointer"
                      >
                        Confirm &amp; Apply to Workspace
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDismissProposal(turn.id)}
                        className="rounded-md border border-[var(--line)] px-3 py-1.5 text-[11px] text-[var(--muted)] cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}

                  {turn.proposalStatus === "applied" &&
                    turn.proposalResultMessage && (
                      <div className="text-[11px] text-emerald-200">
                        {turn.proposalResultMessage}
                      </div>
                    )}

                  {turn.proposalStatus === "dismissed" && (
                    <div className="text-[11px] text-[var(--dim)]">
                      Proposal dismissed — no records were modified.
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitQuery(prompt);
        }}
        className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-2.5 sticky bottom-4"
      >
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder='Ask a question or type "Break down: <your 2027 ambition>"...'
          className="flex-1 bg-transparent px-3 py-2 text-[13px] focus:outline-none"
        />
        <button
          type="submit"
          disabled={isPending || !prompt.trim()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#8976da] bg-[#8170d4] px-4 py-2 text-[12px] font-medium text-white hover:bg-[#9685eb] disabled:opacity-50 cursor-pointer"
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
          Ask
        </button>
      </form>
    </div>
  );
}
