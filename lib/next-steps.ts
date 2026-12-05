// Everything the Next steps widget and the "All next steps" drawer show, in one place:
// steps on the user, steps they're waiting on, what's done, and past interviews to log.

import { differenceInCalendarDays, startOfDay, subDays } from "date-fns"

import type { Application } from "@/lib/applications"
import {
  dueLabel,
  getUpcomingSteps,
  interviewRoundLabels,
  toDate,
  type PlannedOutreach,
  type RecruiterContact,
  type UpcomingStep,
} from "@/lib/dashboard-metrics"
import { followUpKey, interviewKey, outreachKey, type Task } from "@/lib/tasks"

export type StepKind = "next-step" | "task" | "interview" | "outreach" | "follow-up"

export type StepItem = UpcomingStep & {
  kind: StepKind
  /** Shown with an hourglass; the other side owns it */
  waiting: boolean
  task?: Task
  contactId?: string
  outreachKind?: PlannedOutreach["kind"]
  /** "urgent" (red): overdue, today, or within a few hours. "soon" (amber): tomorrow. */
  urgency?: Urgency
}

export type Urgency = "urgent" | "soon"

/** Timed steps this close count as urgent even if they fall on tomorrow's date */
const urgentWithinHours = 6

export function urgencyOf(dueDate: string | undefined, now: Date): Urgency | undefined {
  if (!dueDate) return undefined
  const due = toDate(dueDate)
  const days = differenceInCalendarDays(due, startOfDay(now))
  if (days <= 0) return "urgent"
  if (dueDate.length > 10 && due.getTime() - now.getTime() <= urgentWithinHours * 3_600_000) return "urgent"
  if (days === 1) return "soon"
  return undefined
}

export type DoneItem = { key: string; application: Application; title: string; completedAt: string; task: Task }

export type PastInterview = { key: string; application: Application; round: string; interviewAt: string }

/** Past interviews stay on the list as a prompt for this many days */
const pastInterviewWindowDays = 14
/** "Done this week" */
const doneWindowDays = 7

export function roundLabel(application: Application) {
  return application.interviewStage ? interviewRoundLabels[application.interviewStage] : "Interview"
}

function taskDue(task: Task) {
  if (!task.dueDate) return undefined
  return task.dueTime ? `${task.dueDate}T${task.dueTime}` : task.dueDate
}

function byDue(left: { dueDate?: string }, right: { dueDate?: string }) {
  if (left.dueDate && right.dueDate) return toDate(left.dueDate).getTime() - toDate(right.dueDate).getTime()
  if (left.dueDate) return -1
  if (right.dueDate) return 1
  return 0
}

export function buildNextSteps({
  applications,
  outreach,
  recruiters,
  tasks,
  now = new Date(),
}: {
  applications: readonly Application[]
  outreach: readonly PlannedOutreach[]
  recruiters: readonly RecruiterContact[]
  tasks: readonly Task[]
  now?: Date
}) {
  const today = startOfDay(now)
  const byId = new Map(applications.map((application) => [application.id, application]))
  const usedKeys = new Set(tasks.flatMap((task) => (task.sourceKey && task.status !== "open" ? [task.sourceKey] : [])))
  const outreachByContact = new Map(outreach.map((item) => [item.contactId, item]))

  // Suggested steps, minus the ones already completed or dismissed
  const suggested = getUpcomingSteps(applications, outreach, recruiters, now).steps.flatMap((step): StepItem[] => {
    const id = step.application.id
    if (step.key.startsWith("interview-")) {
      if (step.application.interviewAt && usedKeys.has(interviewKey(id, step.application.interviewAt))) return []
      return [{ ...step, kind: "interview", waiting: false }]
    }
    if (step.key.startsWith("follow-up-")) {
      if (usedKeys.has(followUpKey(id))) return []
      return [{ ...step, kind: "follow-up", waiting: false }]
    }
    if (step.key.startsWith("contact-")) {
      const contactId = step.key.slice("contact-".length)
      if (step.dueDate && usedKeys.has(outreachKey(contactId, step.dueDate))) return []
      return [{ ...step, kind: "outreach", waiting: false, contactId, outreachKind: outreachByContact.get(contactId)?.kind }]
    }
    return [{ ...step, kind: "next-step", waiting: false }]
  })

  const onMe: StepItem[] = [...suggested]
  const waiting: StepItem[] = []
  for (const task of tasks) {
    if (task.status !== "open") continue
    const application = byId.get(task.applicationId)
    if (!application || application.status === "Not moving forward") continue
    const due = taskDue(task)
    const href = `/applications/${application.id}`
    const base = { key: `task-${task.id}`, application, title: task.title, href, dueDate: due, kind: "task" as const, task }
    const checkInDue = task.waiting && task.dueDate && differenceInCalendarDays(toDate(task.dueDate), today) <= 0
    if (task.waiting && !checkInDue) {
      const label = task.dueDate ? `Check in ${dueLabel(task.dueDate, today).label.replace(/^Tomorrow$/, "tomorrow")}` : "No check-in date"
      waiting.push({ ...base, dueLabel: label, isOverdue: false, waiting: true })
      continue
    }
    if (checkInDue) {
      // No reply by the check-in date: it becomes a follow-up on the user
      const days = differenceInCalendarDays(today, toDate(task.createdAt))
      onMe.push({
        ...base,
        dueDate: task.dueDate,
        dueLabel: days > 0 ? `Check in today · no reply in ${days} ${days === 1 ? "day" : "days"}` : "Check in today",
        isOverdue: false,
        waiting: false,
        action: { kind: "follow-up", label: "Follow up", href: `${href}?tab=networking` },
      })
      continue
    }
    const { label, isOverdue } = dueLabel(due, today)
    onMe.push({ ...base, dueLabel: label, isOverdue, waiting: false })
  }
  // Reminders to follow up aren't deadlines, so they never get an urgency color
  for (const item of onMe) if (item.kind !== "follow-up") item.urgency = urgencyOf(item.dueDate, now)
  onMe.sort(byDue)
  waiting.sort(byDue)

  const doneSince = subDays(today, doneWindowDays)
  const done: DoneItem[] = tasks
    .filter((task) => task.status === "done" && task.completedAt && new Date(task.completedAt) >= doneSince)
    .flatMap((task) => {
      const application = byId.get(task.applicationId)
      return application ? [{ key: `done-${task.id}`, application, title: task.title, completedAt: task.completedAt!, task }] : []
    })
    .sort((left, right) => right.completedAt.localeCompare(left.completedAt))

  // Interviews whose day has passed without being logged
  const pastInterviews: PastInterview[] = applications.flatMap((application) => {
    if (application.status !== "Interviewing" || !application.interviewAt) return []
    const days = differenceInCalendarDays(today, toDate(application.interviewAt))
    if (days < 1 || days > pastInterviewWindowDays) return []
    const key = interviewKey(application.id, application.interviewAt)
    if (usedKeys.has(key)) return []
    return [{ key, application, round: roundLabel(application), interviewAt: application.interviewAt }]
  })

  const dueSoonCount = onMe.filter(({ dueDate }) => dueDate && differenceInCalendarDays(toDate(dueDate), today) <= 7).length

  return { onMe, waiting, done, pastInterviews, dueSoonCount }
}

export type NextSteps = ReturnType<typeof buildNextSteps>
