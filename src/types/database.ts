export type ThemeMode = "dark" | "light" | "system";

export type GoalType = "binary" | "numeric" | "percentage" | "milestone";
export type PriorityLevel = "critical" | "high" | "medium" | "low";
export type GoalStatus =
  | "not_started"
  | "in_progress"
  | "on_track"
  | "needs_attention"
  | "at_risk"
  | "completed"
  | "paused";

export type MilestonePeriodType = "quarter" | "month" | "custom";
export type MilestoneStatus = "not_started" | "in_progress" | "completed" | "paused";

export type TaskStatus = "backlog" | "todo" | "in_progress" | "completed" | "cancelled";

export interface Profile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  timezone: string;
  currency: string;
  secondary_currency: string | null;
  fx_rate_to_primary?: number | null;
  week_start: number;
  work_start_time: string | null;
  work_end_time: string | null;
  onboarding_completed: boolean;
  onboarding_step: number;
  created_at: string;
  updated_at: string;
}

export interface UserPreferences {
  id: string;
  user_id: string;
  theme: ThemeMode;
  dashboard_layout: string[];
  notifications_enabled: boolean;
  deadline_reminders: boolean;
  habit_reminders: boolean;
  review_reminders: boolean;
  streak_display_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface LifeCategory {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  color: string;
  icon: string | null;
  sort_order: number;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface AnnualVision {
  id: string;
  user_id: string;
  year: number;
  vision_statement: string | null;
  top_priorities: string[];
  created_at: string;
  updated_at: string;
}

export interface Goal {
  id: string;
  user_id: string;
  category_id: string | null;
  title: string;
  description: string | null;
  motivation: string | null;
  desired_outcome: string | null;
  success_criteria: string | null;
  goal_type: GoalType;
  priority: PriorityLevel;
  status: GoalStatus;
  start_date: string | null;
  target_date: string | null;
  target_value: number | null;
  current_value: number | null;
  unit: string | null;
  progress: number;
  notes: string | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface Milestone {
  id: string;
  user_id: string;
  goal_id: string;
  title: string;
  description: string | null;
  period_type: MilestonePeriodType;
  quarter: number | null;
  month: number | null;
  start_date: string | null;
  target_date: string | null;
  status: MilestoneStatus;
  completion_criteria: string | null;
  notes: string | null;
  sort_order: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export type HabitFrequencyType = "daily" | "weekdays" | "weekly" | "custom";
export type RecurrenceRule = "daily" | "weekdays" | "weekly" | "monthly";

export interface GoalMetric {
  id: string;
  user_id: string;
  goal_id: string;
  recorded_value: number;
  note: string | null;
  recorded_at: string;
  created_at: string;
}

export interface Subtask {
  id: string;
  user_id: string;
  task_id: string;
  title: string;
  is_completed: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  user_id: string;
  goal_id: string | null;
  project_id: string | null;
  milestone_id: string | null;
  title: string;
  description: string | null;
  priority: PriorityLevel;
  status: TaskStatus;
  due_date: string | null;
  scheduled_date: string | null;
  scheduled_start_time: string | null;
  scheduled_end_time: string | null;
  estimated_minutes: number | null;
  actual_minutes: number | null;
  tags: string[];
  notes: string | null;
  recurrence_rule: string | null;
  is_top_priority: boolean;
  rescheduled_count: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  subtasks?: Subtask[];
}

export interface Habit {
  id: string;
  user_id: string;
  category_id: string | null;
  goal_id: string | null;
  name: string;
  description: string | null;
  frequency_type: HabitFrequencyType;
  target_frequency: number;
  days_of_week: number[];
  start_date: string;
  reminder_time: string | null;
  is_paused: boolean;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface HabitLog {
  id: string;
  user_id: string;
  habit_id: string;
  log_date: string;
  completed: boolean;
  note: string | null;
  created_at: string;
}

export interface DailyJournalContent {
  notes?: string;
  accomplished?: string;
  went_well?: string;
  improve?: string;
  learned?: string;
  tomorrow?: string;
}

export type ProjectStatus =
  | "planning"
  | "active"
  | "on_hold"
  | "completed"
  | "archived";

export interface Project {
  id: string;
  user_id: string;
  goal_id: string | null;
  name: string;
  description: string | null;
  priority: PriorityLevel;
  status: ProjectStatus;
  start_date: string | null;
  deadline: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type FocusMode = "pomodoro" | "custom" | "short_break" | "long_break";

export interface FocusSession {
  id: string;
  user_id: string;
  goal_id: string | null;
  project_id: string | null;
  task_id: string | null;
  mode: FocusMode;
  planned_minutes: number;
  actual_minutes: number;
  status: "active" | "completed" | "cancelled";
  started_at: string;
  ended_at: string | null;
  created_at: string;
}

export type JournalEntryType = "daily" | "weekly" | "monthly" | "freeform";

export interface JournalEntry {
  id: string;
  user_id: string;
  entry_type: JournalEntryType;
  title: string;
  content: Record<string, string>;
  entry_date: string;
  mood: string | null;
  tags: string[];
  related_goal_ids: string[];
  created_at: string;
  updated_at: string;
}

export type ResourceType =
  | "article"
  | "book"
  | "course"
  | "video"
  | "documentation"
  | "website"
  | "note";

export interface ResourceItem {
  id: string;
  user_id: string;
  goal_id: string | null;
  project_id: string | null;
  title: string;
  description: string | null;
  url: string | null;
  resource_type: ResourceType;
  tags: string[];
  status: "saved" | "in_progress" | "completed";
  progress_current?: number;
  progress_total?: number | null;
  unit?: string | null;
  rating?: number | null;
  key_takeaways?: string | null;
  created_at: string;
  updated_at: string;
}

export interface WeeklyReviewRecord {
  id: string;
  user_id: string;
  week_start_date: string;
  summary: Record<string, unknown>;
  achievements: string | null;
  challenges: string | null;
  lessons: string | null;
  next_week_priorities: string | null;
  created_at: string;
  updated_at: string;
}

export interface MonthlyReviewRecord {
  id: string;
  user_id: string;
  year: number;
  month: number;
  summary: Record<string, unknown>;
  achievements: string | null;
  improvements: string | null;
  goals_to_reconsider: string | null;
  next_month_priorities: string | null;
  created_at: string;
  updated_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  message: string | null;
  notification_type: string;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  scheduled_for: string | null;
  created_at: string;
}

export type FinancialTargetType = "savings" | "income" | "expense";

export interface FinancialGoal {
  id: string;
  user_id: string;
  goal_id: string | null;
  title: string;
  target_type: FinancialTargetType;
  target_amount: number;
  current_amount: number;
  currency: string;
  target_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface FinancialContribution {
  id: string;
  user_id: string;
  financial_goal_id: string;
  amount: number;
  contribution_date: string;
  note: string | null;
  created_at: string;
}

export type VisionBoardItemType = "image" | "statement" | "milestone" | "note";

export interface VisionBoardItem {
  id: string;
  user_id: string;
  category_id: string | null;
  title: string;
  statement: string | null;
  image_path: string | null;
  signed_image_url?: string | null;
  item_type: VisionBoardItemType;
  sort_order: number;
  created_at: string;
  updated_at: string;
}
