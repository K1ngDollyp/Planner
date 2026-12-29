"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { recordFocusSessionAction } from "@/lib/actions/focus";
import type { FocusMode } from "@/types/database";

type TimerState = {
  mode: FocusMode;
  plannedMinutes: number;
  isRunning: boolean;
  hasStarted: boolean;
  startedAtIso: string | null;
  lastResumeEpochMs: number | null;
  accumulatedSeconds: number;
  goalId: string;
  projectId: string;
  taskId: string;
  contextLabel: string;
};

const DEFAULT_MINUTES: Record<FocusMode, number> = {
  pomodoro: 25,
  short_break: 5,
  long_break: 15,
  custom: 45,
};

const INITIAL_STATE: TimerState = {
  mode: "pomodoro",
  plannedMinutes: 25,
  isRunning: false,
  hasStarted: false,
  startedAtIso: null,
  lastResumeEpochMs: null,
  accumulatedSeconds: 0,
  goalId: "",
  projectId: "",
  taskId: "",
  contextLabel: "",
};

const STORAGE_KEY = "2027-os-focus-timer-v1";

function loadInitialTimerState(): TimerState {
  if (typeof window === "undefined") return INITIAL_STATE;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<TimerState>;
    return {
      ...INITIAL_STATE,
      ...parsed,
    };
  } catch {
    return INITIAL_STATE;
  }
}

type FocusTimerContextValue = {
  state: TimerState;
  elapsedSeconds: number;
  remainingSeconds: number;
  lastLogNotice: string | null;
  configureSession: (params: {
    mode?: FocusMode;
    plannedMinutes?: number;
    goalId?: string;
    projectId?: string;
    taskId?: string;
    contextLabel?: string;
  }) => void;
  startOrResume: () => void;
  pause: () => void;
  reset: () => void;
  finishAndLog: () => Promise<void>;
};

const FocusTimerContext = createContext<FocusTimerContextValue | null>(null);

export function FocusTimerProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [state, setState] = useState<TimerState>(loadInitialTimerState);
  const [tickMs, setTickMs] = useState<number>(0);
  const [lastLogNotice, setLastLogNotice] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  const elapsedSeconds = useMemo(() => {
    const liveRunSeconds =
      state.isRunning && state.lastResumeEpochMs && tickMs > 0
        ? Math.max(0, Math.floor((tickMs - state.lastResumeEpochMs) / 1000))
        : 0;
    return state.accumulatedSeconds + liveRunSeconds;
  }, [state.isRunning, state.lastResumeEpochMs, state.accumulatedSeconds, tickMs]);

  const targetSeconds = state.plannedMinutes * 60;
  const remainingSeconds = Math.max(0, targetSeconds - elapsedSeconds);

  const persistSession = useCallback(
    async (snapshot: TimerState, totalElapsedSec: number) => {
      const actualMinutes = Math.max(1, Math.round(totalElapsedSec / 60));
      const res = await recordFocusSessionAction({
        mode: snapshot.mode,
        plannedMinutes: snapshot.plannedMinutes,
        actualMinutes,
        status: "completed",
        goalId: snapshot.goalId || null,
        projectId: snapshot.projectId || null,
        taskId: snapshot.taskId || null,
        startedAt: snapshot.startedAtIso ?? new Date().toISOString(),
      });

      if (res.ok) {
        setLastLogNotice(
          `Logged ${actualMinutes}m ${snapshot.mode.replace("_", " ")} session.`
        );
      } else {
        setLastLogNotice(
          res.error ??
            `Completed ${actualMinutes}m session locally (connect Supabase to persist).`
        );
      }
    },
    []
  );

  useEffect(() => {
    if (!state.isRunning) return;

    const immediate = window.setTimeout(() => {
      setTickMs(Date.now());
    }, 0);

    const timer = window.setInterval(() => {
      const now = Date.now();
      setTickMs(now);

      const liveSec = state.lastResumeEpochMs
        ? Math.max(0, Math.floor((now - state.lastResumeEpochMs) / 1000))
        : 0;
      const currentElapsed = state.accumulatedSeconds + liveSec;

      if (currentElapsed >= state.plannedMinutes * 60) {
        const finishedSnapshot = state;
        setState((prev) => ({
          ...prev,
          isRunning: false,
          hasStarted: false,
          startedAtIso: null,
          lastResumeEpochMs: null,
          accumulatedSeconds: 0,
        }));
        void persistSession(finishedSnapshot, finishedSnapshot.plannedMinutes * 60);
      }
    }, 1000);

    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(timer);
    };
  }, [state, persistSession]);

  const configureSession = useCallback(
    (params: {
      mode?: FocusMode;
      plannedMinutes?: number;
      goalId?: string;
      projectId?: string;
      taskId?: string;
      contextLabel?: string;
    }) => {
      setState((prev) => {
        const nextMode = params.mode ?? prev.mode;
        const shouldResetClock =
          !prev.hasStarted &&
          (params.mode !== undefined || params.plannedMinutes !== undefined);
        const nextMinutes =
          params.plannedMinutes ??
          (params.mode ? DEFAULT_MINUTES[params.mode] : prev.plannedMinutes);

        return {
          ...prev,
          mode: nextMode,
          plannedMinutes: shouldResetClock ? nextMinutes : prev.plannedMinutes,
          goalId: params.goalId !== undefined ? params.goalId : prev.goalId,
          projectId:
            params.projectId !== undefined ? params.projectId : prev.projectId,
          taskId: params.taskId !== undefined ? params.taskId : prev.taskId,
          contextLabel:
            params.contextLabel !== undefined
              ? params.contextLabel
              : prev.contextLabel,
        };
      });
    },
    []
  );

  const startOrResume = useCallback(() => {
    const now = Date.now();
    setTickMs(now);
    setLastLogNotice(null);
    setState((prev) => ({
      ...prev,
      isRunning: true,
      hasStarted: true,
      startedAtIso: prev.startedAtIso ?? new Date(now).toISOString(),
      lastResumeEpochMs: now,
    }));
  }, []);

  const pause = useCallback(() => {
    const now = Date.now();
    setTickMs(now);
    setState((prev) => {
      if (!prev.isRunning) return prev;
      const delta = prev.lastResumeEpochMs
        ? Math.max(0, Math.floor((now - prev.lastResumeEpochMs) / 1000))
        : 0;
      return {
        ...prev,
        isRunning: false,
        lastResumeEpochMs: null,
        accumulatedSeconds: prev.accumulatedSeconds + delta,
      };
    });
  }, []);

  const reset = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isRunning: false,
      hasStarted: false,
      startedAtIso: null,
      lastResumeEpochMs: null,
      accumulatedSeconds: 0,
    }));
  }, []);

  const finishAndLog = useCallback(async () => {
    const now = Date.now();
    const live =
      state.isRunning && state.lastResumeEpochMs
        ? Math.max(0, Math.floor((now - state.lastResumeEpochMs) / 1000))
        : 0;
    const totalSec = state.accumulatedSeconds + live;
    if (totalSec < 30) {
      setLastLogNotice("Run the focus session for at least 30 seconds before logging.");
      return;
    }

    const snapshot = state;
    setState((prev) => ({
      ...prev,
      isRunning: false,
      hasStarted: false,
      startedAtIso: null,
      lastResumeEpochMs: null,
      accumulatedSeconds: 0,
    }));
    await persistSession(snapshot, totalSec);
  }, [state, persistSession]);

  const value = useMemo(
    () => ({
      state,
      elapsedSeconds,
      remainingSeconds,
      lastLogNotice,
      configureSession,
      startOrResume,
      pause,
      reset,
      finishAndLog,
    }),
    [
      state,
      elapsedSeconds,
      remainingSeconds,
      lastLogNotice,
      configureSession,
      startOrResume,
      pause,
      reset,
      finishAndLog,
    ]
  );

  return (
    <FocusTimerContext.Provider value={value}>
      {children}
    </FocusTimerContext.Provider>
  );
}

export function useFocusTimer() {
  const ctx = useContext(FocusTimerContext);
  if (!ctx) {
    throw new Error("useFocusTimer must be used within FocusTimerProvider");
  }
  return ctx;
}

export function formatTimerClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
