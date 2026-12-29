"use client";

import { useState } from "react";
import {
  Calendar,
  CalendarDays,
  Columns3,
  ListChecks,
  Plus,
  SunMedium,
} from "lucide-react";
import { DailyPlannerTab } from "@/components/planner/daily-planner-tab";
import { WeeklyPlannerTab } from "@/components/planner/weekly-planner-tab";
import { TasksViewsTab } from "@/components/planner/tasks-views-tab";
import { TaskEditorModal } from "@/components/planner/task-editor-modal";
import type { PlannerWorkspaceData } from "@/lib/data/planner";
import type { Task } from "@/types/database";

type WorkspaceTab = "daily" | "weekly" | "list" | "kanban" | "calendar";

export function PlannerWorkspace({
  data,
  openNewOnMount = false,
  initialGoalId = null,
}: {
  data: PlannerWorkspaceData;
  openNewOnMount?: boolean;
  initialGoalId?: string | null;
}) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("daily");
  const [selectedDate, setSelectedDate] = useState(data.todayIso);

  const [modalOpen, setModalOpen] = useState(openNewOnMount);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [modalDefaultDate, setModalDefaultDate] = useState<string | null>(
    openNewOnMount ? data.todayIso : null
  );

  function openNewTask(forDate: string | null) {
    setEditingTask(null);
    setModalDefaultDate(forDate);
    setModalOpen(true);
  }

  function openEditTask(task: Task) {
    setEditingTask(task);
    setModalDefaultDate(null);
    setModalOpen(true);
  }

  return (
    <div className="content section-content">
      <div className="section-page-heading">
        <div>
          <div className="eyebrow">
            <span className="spark">✳</span>MAKE TODAY COUNT
          </div>
          <h1>
            Tasks <span>&amp; planner.</span>
          </h1>
          <p className="welcome-sub">
            Connect daily priorities and weekly time-blocks directly to your annual goals.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            openNewTask(activeTab === "daily" ? selectedDate : null)
          }
          className="setup-button cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" /> New task
        </button>
      </div>

      {!data.isSupabaseConfigured && (
        <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-[12px] text-amber-200">
          Connect Supabase in <code>.env.local</code> to persist tasks, subtasks, time-blocks, and daily reflections.
        </div>
      )}

      {/* Workspace Mode Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--line)] pb-3 mb-5">
        {(
          [
            { id: "daily", label: "Daily Planner", icon: SunMedium },
            { id: "weekly", label: "Weekly Planner", icon: CalendarDays },
            { id: "list", label: "Task List", icon: ListChecks },
            { id: "kanban", label: "Kanban Board", icon: Columns3 },
            { id: "calendar", label: "Calendar", icon: Calendar },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-medium transition cursor-pointer ${
                activeTab === tab.id
                  ? "bg-[#8170d4]/20 text-[#c5baff] border border-[#8976da]/50"
                  : "text-[var(--muted)] hover:text-[var(--text)] border border-transparent"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === "daily" && (
        <DailyPlannerTab
          data={data}
          selectedDate={selectedDate}
          onChangeDate={setSelectedDate}
          onNewTaskForDate={(iso) => openNewTask(iso)}
          onEditTask={openEditTask}
        />
      )}

      {activeTab === "weekly" && (
        <WeeklyPlannerTab
          data={data}
          anchorDate={selectedDate}
          onChangeAnchorDate={setSelectedDate}
          onOpenDayInDaily={(iso) => {
            setSelectedDate(iso);
            setActiveTab("daily");
          }}
          onNewTaskForDate={(iso) => openNewTask(iso)}
          onEditTask={openEditTask}
        />
      )}

      {(activeTab === "list" ||
        activeTab === "kanban" ||
        activeTab === "calendar") && (
        <TasksViewsTab
          data={data}
          subView={activeTab}
          onEditTask={openEditTask}
          onNewTaskForDate={openNewTask}
        />
      )}

      {modalOpen && (
        <TaskEditorModal
          task={editingTask}
          defaultScheduledDate={modalDefaultDate}
          defaultGoalId={initialGoalId}
          goals={data.goals}
          milestones={data.milestones}
          projects={data.projects}
          onClose={() => {
            setModalOpen(false);
            setEditingTask(null);
          }}
        />
      )}
    </div>
  );
}
