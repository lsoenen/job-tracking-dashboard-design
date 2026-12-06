import { differenceInCalendarDays, format, parseISO } from "date-fns"

import type { Application, StatusEvent } from "@/lib/applications"

function toDate(value: string) {
  // Plain dates (yyyy-MM-dd) are local dates; timestamps keep their time zone
  return value.length === 10 ? parseISO(value) : new Date(value)
}

/**
 * The most recent thing that happened on each application: when it was applied to, a stage
 * change, or reaching out to someone there. Returns ISO dates or timestamps by application id.
 */
export function getLastActivity(
  applications: readonly Application[],
  statusEvents: readonly StatusEvent[],
  /** The latest date the user contacted someone, by application id */
  contactActivity: ReadonlyMap<string, string>,
) {
  const latest = new Map<string, { value: string; time: number }>()
  const consider = (applicationId: string, value: string | undefined) => {
    if (!value) return
    const time = toDate(value).getTime()
    if (Number.isNaN(time)) return
    const current = latest.get(applicationId)
    if (!current || time > current.time) latest.set(applicationId, { value, time })
  }

  const hasAppliedDate = new Set<string>()
  for (const application of applications) {
    consider(application.id, application.appliedDate)
    consider(application.id, contactActivity.get(application.id))
    if (application.appliedDate) hasAppliedDate.add(application.id)
  }
  for (const event of statusEvents) {
    // The "added" event is stamped when the row was saved (e.g. an import today), not when anything
    // happened on the job: the applied date already covers that
    if (event.fromStatus === null && hasAppliedDate.has(event.applicationId)) continue
    consider(event.applicationId, event.changedAt)
  }

  return new Map([...latest].map(([id, { value }]) => [id, value]))
}

/** "Today", "Yesterday", "5 days ago", "3 wk ago", "2 mo ago" */
export function formatDaysAgo(value: string, now = new Date()) {
  const days = differenceInCalendarDays(now, toDate(value))
  if (days <= 0) return "Today"
  if (days === 1) return "Yesterday"
  if (days < 14) return `${days} days ago`
  if (days < 60) return `${Math.floor(days / 7)} wk ago`
  if (days < 365) return `${Math.floor(days / 30)} mo ago`
  return `${Math.floor(days / 365)} yr ago`
}

export function formatFullDate(value: string) {
  return format(toDate(value), "MMM d, yyyy")
}

/** The application's next step with a due label, or null when none is set */
export function getNextStep(application: Application, now = new Date()) {
  const text = application.nextStep?.trim()
  if (!text || text === "—" || text === "No next step set") return null
  if (!application.dueDate) return { text, dueLabel: undefined, isOverdue: false }

  const days = differenceInCalendarDays(toDate(application.dueDate), now)
  const date = format(toDate(application.dueDate), "MMM d")
  return {
    text,
    dueLabel: days < 0 ? `Overdue · ${date}` : days === 0 ? "Due today" : days === 1 ? "Due tomorrow" : `Due ${date}`,
    isOverdue: days < 0,
  }
}
