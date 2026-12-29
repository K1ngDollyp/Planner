"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Loader2, Sparkles, X } from "lucide-react";
import { upsertGoalAction, upsertMilestoneAction } from "@/lib/actions/goals";
import { upsertHabitAction } from "@/lib/actions/habits";

type Blueprint = {
  id: string;
  category: "Goal Blueprint" | "Habit Bundle";
  title: string;
  description: string;
  goal?: {
    title: string;
    motivation: string;
    priority: "high" | "medium" | "critical";
    milestones: Array<{ title: string; quarter: 1 | 2 | 3 | 4 }>;
  };
  habits?: Array<{
    name: string;
    description: string;
    frequencyType: "daily" | "weekdays";
  }>;
};

const BLUEPRINTS: Blueprint[] = [
  {
    id: "cert-blueprint",
    category: "Goal Blueprint",
    title: "Earn a Professional Certification",
    description: "Structured Q1–Q4 roadmap with study plan, practice exams, and exam booking.",
    goal: {
      title: "Earn Professional Certification",
      motivation: "Deepen technical mastery and expand career opportunities in 2027.",
      priority: "high",
      milestones: [
        { title: "Select certification and complete curriculum map", quarter: 1 },
        { title: "Finish 50% of core study modules and labs", quarter: 2 },
        { title: "Score 80%+ consistently on practice exams", quarter: 3 },
        { title: "Pass final certification exam", quarter: 4 },
      ],
    },
  },
  {
    id: "ship-product-blueprint",
    category: "Goal Blueprint",
    title: "Launch a Side Project / Product",
    description: "Take an idea from research and MVP build to public launch and iteration.",
    goal: {
      title: "Launch My 2027 Product",
      motivation: "Turn creative energy into a real, shipped asset.",
      priority: "high",
      milestones: [
        { title: "Validate problem and finalize MVP scope", quarter: 1 },
        { title: "Build and test working alpha version", quarter: 2 },
        { title: "Onboard first 10 real users and collect feedback", quarter: 3 },
        { title: "Public launch and Q4 growth review", quarter: 4 },
      ],
    },
  },
  {
    id: "morning-routine-bundle",
    category: "Habit Bundle",
    title: "Grounded Morning Routine",
    description: "3 simple daily habits to start your morning with clarity before checking feeds.",
    habits: [
      { name: "Hydrate & 10-min sunlight walk", description: "Right after waking up", frequencyType: "daily" },
      { name: "Review Top 3 Priorities", description: "Confirm today's plan in 2027 OS", frequencyType: "weekdays" },
      { name: "25-min Deep Work Block", description: "Before email or messages", frequencyType: "weekdays" },
    ],
  },
  {
    id: "evening-winddown-bundle",
    category: "Habit Bundle",
    title: "Evening Shutdown Routine",
    description: "Close out the day cleanly so tomorrow starts calm.",
    habits: [
      { name: "Log daily reflection & wins", description: "Quick 2-minute check-in", frequencyType: "daily" },
      { name: "Read 20 pages", description: "Screen-free evening reading", frequencyType: "daily" },
    ],
  },
];

export function BlueprintsModal({
  todayIso,
  onClose,
}: {
  todayIso: string;
  onClose: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [appliedId, setAppliedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function applyBlueprint(bp: Blueprint) {
    setError(null);
    startTransition(async () => {
      if (bp.goal) {
        const res = await upsertGoalAction({
          title: bp.goal.title,
          motivation: bp.goal.motivation,
          goalType: "milestone",
          priority: bp.goal.priority,
          status: "not_started",
          startDate: "2027-01-01",
          targetDate: "2027-12-31",
        });
        if (!res.ok || !res.id) {
          setError(res.error ?? "Unable to create goal blueprint.");
          return;
        }
        for (const ms of bp.goal.milestones) {
          await upsertMilestoneAction({
            goalId: res.id,
            title: ms.title,
            periodType: "quarter",
            quarter: ms.quarter,
            status: "not_started",
          });
        }
      }

      if (bp.habits) {
        for (const h of bp.habits) {
          const res = await upsertHabitAction({
            name: h.name,
            description: h.description,
            frequencyType: h.frequencyType,
            targetFrequency: h.frequencyType === "daily" ? 7 : 5,
            daysOfWeek: h.frequencyType === "weekdays" ? [1, 2, 3, 4, 5] : [],
            startDate: todayIso,
          });
          if (!res.ok) {
            setError(res.error ?? "Unable to create habit bundle.");
            return;
          }
        }
      }

      setAppliedId(bp.id);
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl rounded-xl border border-[var(--line)] bg-[var(--panel)] p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-widest text-[#b4a7ff] flex items-center gap-1">
              <Sparkles className="h-3 w-3" /> Smart Templates &amp; Blueprints
            </div>
            <h2 className="text-[18px] font-medium m-0">
              Start fast with proven 2027 frameworks
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[var(--muted)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-200">
            {error}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {BLUEPRINTS.map((bp) => {
            const done = appliedId === bp.id;
            return (
              <div
                key={bp.id}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <span className="rounded bg-[#8170d4]/20 px-2 py-0.5 text-[9px] uppercase font-semibold tracking-wider text-[#c5baff]">
                    {bp.category}
                  </span>
                  <h3 className="text-[14px] font-medium mt-2 mb-1">
                    {bp.title}
                  </h3>
                  <p className="text-[11px] text-[var(--muted)] m-0">
                    {bp.description}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isPending || done}
                  onClick={() => applyBlueprint(bp)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#8976da]/60 bg-[#8170d4]/20 py-2 text-[11px] font-medium text-[#d5ccff] hover:bg-[#8170d4]/30 cursor-pointer disabled:opacity-60"
                >
                  {done ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Added to workspace
                    </>
                  ) : isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    "Use template"
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
