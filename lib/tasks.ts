// Rows in application_tasks: next steps the user adds or edits, and records of completing or
// dismissing steps the app suggests (so those stop coming back).

export type TaskStatus = "open" | "done" | "dismissed"
export type TaskSource = "manual" | "next-step" | "interview" | "outreach" | "follow-up"

export type Task = {
  id: string
  applicationId: string
  title: string
  /** yyyy-MM-dd */
  dueDate?: string
  /** HH:mm */
  dueTime?: string
  /** The other side owns it, e.g. "Hear back about the next round" */
  waiting: boolean
  status: TaskStatus
  source: TaskSource
  sourceKey?: string
  completedAt?: string
  createdAt: string
}

export type TaskRow = {
  id: string
  application_id: string
  title: string
  due_date: string | null
  due_time: string | null
  waiting: boolean
  status: TaskStatus
  source: TaskSource
  source_key: string | null
  completed_at: string | null
  created_at: string
}

export const taskColumns = "id, application_id, title, due_date, due_time, waiting, status, source, source_key, completed_at, created_at"

export function taskFromRow(row: TaskRow): Task {
  return {
    id: row.id,
    applicationId: row.application_id,
    title: row.title,
    dueDate: row.due_date ?? undefined,
    dueTime: row.due_time ? row.due_time.slice(0, 5) : undefined,
    waiting: row.waiting,
    status: row.status,
    source: row.source,
    sourceKey: row.source_key ?? undefined,
    completedAt: row.completed_at ?? undefined,
    createdAt: row.created_at,
  }
}

export type TaskDraft = Omit<Task, "id" | "createdAt">

export function taskToRow(draft: Partial<TaskDraft>) {
  const row: Record<string, unknown> = {}
  if (draft.applicationId !== undefined) row.application_id = draft.applicationId
  if (draft.title !== undefined) row.title = draft.title.trim().slice(0, 300)
  if (draft.dueDate !== undefined) row.due_date = draft.dueDate || null
  if (draft.dueTime !== undefined) row.due_time = draft.dueTime || null
  if (draft.waiting !== undefined) row.waiting = draft.waiting
  if (draft.status !== undefined) row.status = draft.status
  if (draft.source !== undefined) row.source = draft.source
  if (draft.sourceKey !== undefined) row.source_key = draft.sourceKey || null
  if (draft.completedAt !== undefined) row.completed_at = draft.completedAt || null
  return row
}

/** Identifies one scheduled interview, so logging it hides it (and its "did it happen?" prompt) */
export const interviewKey = (applicationId: string, interviewAt: string) => `interview:${applicationId}:${interviewAt}`
/** Identifies the "follow up with the recruiter" nudge for an application */
export const followUpKey = (applicationId: string) => `follow-up:${applicationId}`
/** Identifies one planned contact reach-out or follow-up, so editing or dismissing it hides the suggestion */
export const outreachKey = (contactId: string, date: string) => `outreach:${contactId}:${date}`
