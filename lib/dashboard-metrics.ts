import { addDays, differenceInCalendarDays, format, isWithinInterval, parseISO, startOfDay, startOfWeek, subWeeks } from "date-fns"

import type { Application, ApplicationStatus, StatusEvent } from "@/lib/applications"

/** A status that means the company got back to you (any outcome, including a rejection). */
const responseStatuses = new Set<ApplicationStatus>(["Interviewing", "Take-home", "Offer", "Not moving forward"])

const weekOptions = { weekStartsOn: 1 } as const // Monday

export function toDate(value: string) {
  // Plain dates (yyyy-MM-dd) are treated as local dates; timestamps keep their time zone.
  return value.length === 10 ? parseISO(value) : new Date(value)
}

/** When each application first got a response, based on its status history. */
export function getResponseDates(applications: readonly Application[], events: readonly StatusEvent[]) {
  const byId = new Map(applications.map((application) => [application.id, application]))
  const responses = new Map<string, Date>()

  for (const event of events) {
    if (responses.has(event.applicationId) || !responseStatuses.has(event.toStatus)) continue
    const application = byId.get(event.applicationId)
    if (!application) continue

    // Added straight into a response stage (e.g. back-filling an old application):
    // the applied date is the best estimate we have.
    const date = event.fromStatus === null && application.appliedDate ? toDate(application.appliedDate) : toDate(event.changedAt)
    responses.set(event.applicationId, date)
  }

  return responses
}

export type WeeklyActivity = { week: string; applications: number; responses: number }

export function getWeeklyActivity(
  applications: readonly Application[],
  events: readonly StatusEvent[],
  weeks = 4,
  now = new Date(),
): WeeklyActivity[] {
  const currentWeek = startOfWeek(now, weekOptions)
  const responseDates = [...getResponseDates(applications, events).values()]
  const appliedDates = applications.flatMap((application) => (application.appliedDate ? [toDate(application.appliedDate)] : []))

  return Array.from({ length: weeks }, (_, index) => {
    const start = subWeeks(currentWeek, weeks - 1 - index)
    const end = addDays(start, 7)
    const inWeek = (date: Date) => date >= start && date < end

    return {
      week: format(start, "MMM d"),
      applications: appliedDates.filter(inWeek).length,
      responses: responseDates.filter(inWeek).length,
    }
  })
}

export function getAppliedThisWeek(applications: readonly Application[], now = new Date()) {
  const interval = { start: startOfWeek(now, weekOptions), end: now }
  return applications.filter(
    (application) => application.appliedDate && isWithinInterval(toDate(application.appliedDate), interval),
  ).length
}

export type UpcomingStep = {
  key: string
  application: Application
  /** What to do, e.g. the application's next step or "Reach out to Jane Doe" */
  title: string
  href: string
  dueDate?: string
  dueLabel: string
  isOverdue: boolean
  /** A quick action shown beside the step, e.g. "Practice" for an upcoming interview */
  action?: { kind: "practice" | "outreach" | "follow-up"; label: string; href: string }
}

/** A recruiter logged on an application's Networking tab */
export type RecruiterContact = {
  contactId: string
  applicationId: string
  name: string
  /** True once the person has reached out (or heard back), so no follow-up nudge is needed */
  contacted: boolean
}

/** Suggest checking in this many days after applying without hearing back */
export const followUpAfterDays = 7
/** Stop suggesting a follow-up once the application is this old */
const followUpWindowDays = 21
/** Keep follow-up nudges from crowding out interviews and other steps */
const maxFollowUps = 2

/** A networking contact the user plans to reach out to on a given date */
export type PlannedOutreach = {
  contactId: string
  applicationId: string
  name: string
  /** A first reach-out, or a nudge after reaching out without a reply */
  kind: "reach-out" | "follow-up"
  reachOutOn: string
}

/** Stop suggesting a contact follow-up this many days after it was due */
const contactFollowUpWindowDays = 14

export function dueLabel(dueDate: string | undefined, today: Date) {
  if (!dueDate) return { label: "No date set", isOverdue: false }

  const date = toDate(dueDate)
  const days = differenceInCalendarDays(date, today)
  // Timestamps (interviews) also show the time
  const time = dueDate.length > 10 ? ` · ${format(date, "h:mm a")}` : ""

  if (days < 0) return { label: `Overdue · ${format(date, "MMM d")}`, isOverdue: true }
  if (days === 0) return { label: `Today${time}`, isOverdue: false }
  if (days === 1) return { label: `Tomorrow${time}`, isOverdue: false }
  return { label: `${format(date, "EEE, MMM d")}${time}`, isOverdue: false }
}

export const interviewRoundLabels: Record<NonNullable<Application["interviewStage"]>, string> = {
  recruiter: "Recruiter screen",
  "hiring-manager": "Hiring manager interview",
  "team-technical-case": "Team, technical, or case interview",
  "final-executive": "Final round interview",
}

/**
 * Next steps from active applications plus planned networking outreach, in chronological order
 * (undated last).
 */
export function getUpcomingSteps(
  applications: readonly Application[],
  outreach: readonly PlannedOutreach[] = [],
  recruiters: readonly RecruiterContact[] = [],
  now = new Date(),
) {
  const today = startOfDay(now)
  const step = (
    key: string,
    application: Application,
    title: string,
    href: string,
    dueDate?: string,
    action?: UpcomingStep["action"],
  ): UpcomingStep => {
    const { label, isOverdue } = dueLabel(dueDate, today)
    return { key, application, title, href, dueDate, dueLabel: label, isOverdue, action }
  }

  const applicationSteps = applications
    .filter(
      (application) =>
        application.status !== "Not moving forward" &&
        application.nextStep &&
        application.nextStep !== "—" &&
        application.nextStep !== "No next step set",
    )
    .map((application) =>
      step(`application-${application.id}`, application, application.nextStep, `/applications/${application.id}`, application.dueDate),
    )

  const byId = new Map(applications.map((application) => [application.id, application]))
  const outreachSteps = outreach.flatMap((item) => {
    const application = byId.get(item.applicationId)
    if (!application || application.status === "Not moving forward") return []
    const isFollowUp = item.kind === "follow-up"
    if (isFollowUp && differenceInCalendarDays(today, toDate(item.reachOutOn)) > contactFollowUpWindowDays) return []
    const href = `/applications/${application.id}?tab=networking`
    return [
      step(
        `contact-${item.contactId}`,
        application,
        isFollowUp ? `Follow up with ${item.name}` : `Reach out to ${item.name}`,
        href,
        item.reachOutOn,
        // Opens the message drafter for this person on the Networking tab
        { kind: "outreach", label: isFollowUp ? "Draft follow-up" : "Draft outreach", href: `${href}&draft=${item.contactId}` },
      ),
    ]
  })

  // Scheduled interviews, until the day has passed
  const interviewSteps = applications.flatMap((application) => {
    if (application.status !== "Interviewing" || !application.interviewAt) return []
    if (differenceInCalendarDays(toDate(application.interviewAt), today) < 0) return []
    const round = application.interviewStage ? interviewRoundLabels[application.interviewStage] : "Interview"
    return [
      step(
        `interview-${application.id}`,
        application,
        round,
        `/applications/${application.id}?tab=interview`,
        application.interviewAt,
        { kind: "practice", label: "Practice", href: `/applications/${application.id}?tab=interview` },
      ),
    ]
  })

  // Still awaiting a response a week after applying: nudge a check-in with the recruiter
  const plannedContactIds = new Set(outreach.map((item) => item.contactId))
  const followUpSteps = applications
    .flatMap((application) => {
      if (application.status !== "Applied" || !application.appliedDate) return []
      const daysSinceApplied = differenceInCalendarDays(today, toDate(application.appliedDate))
      if (daysSinceApplied < followUpAfterDays || daysSinceApplied > followUpWindowDays) return []

      const appRecruiters = recruiters.filter((recruiter) => recruiter.applicationId === application.id)
      // Already in touch, or a reach-out is already on the list
      if (appRecruiters.some((recruiter) => recruiter.contacted || plannedContactIds.has(recruiter.contactId))) return []

      const recruiterName = appRecruiters[0]?.name
      const href = `/applications/${application.id}?tab=networking`
      const followUp = step(
        `follow-up-${application.id}`,
        application,
        recruiterName ? `Follow up with ${recruiterName}` : "Follow up with the recruiter",
        href,
        format(addDays(toDate(application.appliedDate), followUpAfterDays), "yyyy-MM-dd"),
        { kind: "follow-up", label: "Follow up", href },
      )
      // A nudge, not a missed deadline
      return [{ ...followUp, dueLabel: `No reply in ${daysSinceApplied} days`, isOverdue: false, daysSinceApplied }]
    })
    // Most recent applications first, where a check-in is most likely to help
    .sort((left, right) => left.daysSinceApplied - right.daysSinceApplied)
    .slice(0, maxFollowUps)
    .map(({ daysSinceApplied: _days, ...followUp }) => followUp)

  // Follow-up nudges aren't missed deadlines, so they sort as due today rather than above today's tasks
  const followUpKeys = new Set(followUpSteps.map(({ key }) => key))
  const sortTime = ({ key, dueDate }: UpcomingStep) => {
    const time = toDate(dueDate!).getTime()
    return followUpKeys.has(key) ? Math.max(time, today.getTime()) : time
  }
  // One chronological list, soonest first: overdue, then today, then later; undated last.
  // A date-only step sorts before a timed one on the same day.
  const byDueDate = (left: UpcomingStep, right: UpcomingStep) => {
    if (left.dueDate && right.dueDate) return sortTime(left) - sortTime(right)
    if (left.dueDate) return -1
    if (right.dueDate) return 1
    return 0
  }
  // Follow-ups go last so they trail other steps due at the same time (the sort is stable)
  const steps = [...interviewSteps, ...applicationSteps, ...outreachSteps, ...followUpSteps].sort(byDueDate)

  const dueSoonCount = steps.filter(
    ({ dueDate }) => dueDate && differenceInCalendarDays(toDate(dueDate), today) <= 7,
  ).length

  return { steps, dueSoonCount }
}

// ---------------------------------------------------------------------------
// Response and interview rates
// ---------------------------------------------------------------------------
export const dashboardRanges = [
  { id: "30d", label: "Last 30 days", days: 30 },
  { id: "90d", label: "Last 90 days", days: 90 },
  { id: "all", label: "All time", days: null },
] as const

export type DashboardRange = (typeof dashboardRanges)[number]["id"]

/** Applications this new haven't had a fair chance to hear back, so rates leave them out */
export const responseWindowDays = 14

const interviewStatuses = new Set<ApplicationStatus>(["Interviewing", "Take-home", "Offer"])

export type ApplicationMetrics = {
  /** The applications behind the numbers, for drill-downs */
  lists: { sent: Application[]; responded: Application[]; interviewed: Application[] }
  /** Sent applications (anything past Interested) applied within the range */
  sent: number
  active: number
  rejected: number
  offers: number
  interviewingNow: number
  /** Sent applications old enough to count toward rates */
  eligible: number
  tooRecent: number
  responded: number
  interviewed: number
  /** Of `interviewed`, how many were later rejected */
  rejectedAfterInterview: number
  /** Percentages of `eligible`, or null when nothing is old enough yet */
  responseRate: number | null
  interviewRate: number | null
}

export function getApplicationMetrics(
  applications: readonly Application[],
  events: readonly StatusEvent[],
  range: DashboardRange,
  now = new Date(),
): ApplicationMetrics {
  const today = startOfDay(now)
  const days = dashboardRanges.find((item) => item.id === range)?.days ?? null
  const rangeStart = days === null ? null : addDays(today, -days)

  // Applications that ever reached an interview stage, even if later rejected
  const everInterviewed = new Set(
    events.filter((event) => interviewStatuses.has(event.toStatus)).map((event) => event.applicationId),
  )

  const rangeEnd = addDays(today, 1)
  const sent = applications.filter((application) => {
    if (application.status === "Interested") return false
    if (!rangeStart) return true
    // A time range needs an applied date to place the application in it. The upper bound only
    // matters for a previous period (see getPreviousPeriodMetrics).
    if (!application.appliedDate) return false
    const applied = toDate(application.appliedDate)
    return applied >= rangeStart && applied < rangeEnd
  })

  const isTooRecent = (application: Application) =>
    Boolean(application.appliedDate) &&
    differenceInCalendarDays(today, toDate(application.appliedDate!)) < responseWindowDays

  const eligible = sent.filter((application) => !isTooRecent(application))
  const responded = eligible.filter((application) => application.status !== "Applied").length
  // Reached an interview: in an interview stage now, has one in its history, or was
  // rejected with a recorded interview round ("How far did it get?")
  const reachedInterview = (application: Application) =>
    interviewStatuses.has(application.status) ||
    everInterviewed.has(application.id) ||
    (application.status === "Not moving forward" && Boolean(application.interviewStage))
  const interviewedApplications = eligible.filter(reachedInterview)
  const interviewed = interviewedApplications.length
  const rejectedAfterInterview = interviewedApplications.filter(
    (application) => application.status === "Not moving forward",
  ).length
  const rejected = sent.filter((application) => application.status === "Not moving forward").length

  return {
    lists: {
      sent,
      responded: eligible.filter((application) => application.status !== "Applied"),
      interviewed: interviewedApplications,
    },
    sent: sent.length,
    active: sent.length - rejected,
    rejected,
    offers: sent.filter((application) => application.status === "Offer").length,
    // Take-homes are part of an interview process, so they count as interviewing
    interviewingNow: sent.filter((application) => application.status === "Interviewing" || application.status === "Take-home").length,
    eligible: eligible.length,
    tooRecent: sent.length - eligible.length,
    responded,
    interviewed,
    rejectedAfterInterview,
    responseRate: eligible.length === 0 ? null : (responded / eligible.length) * 100,
    interviewRate: eligible.length === 0 ? null : (interviewed / eligible.length) * 100,
  }
}

/**
 * The same metrics for the period just before the selected range (e.g. the 30 days before the
 * last 30), measured as of that period's end. Null for "All time". Statuses are today's, so this
 * is a close approximation rather than a snapshot.
 */
export function getPreviousPeriodMetrics(
  applications: readonly Application[],
  events: readonly StatusEvent[],
  range: DashboardRange,
  now = new Date(),
) {
  const days = dashboardRanges.find((item) => item.id === range)?.days ?? null
  if (days === null) return null
  return getApplicationMetrics(applications, events, range, addDays(now, -days))
}

/** Rate changes only show once both periods have this many applications old enough to count */
export const minEligibleForChange = 10

/** Change in percentage points between two rates, or null when there's too little data */
export function rateChange(current: ApplicationMetrics, previous: ApplicationMetrics | null, key: "responseRate" | "interviewRate") {
  if (!previous) return null
  if (current.eligible < minEligibleForChange || previous.eligible < minEligibleForChange) return null
  const now = current[key], before = previous[key]
  if (now === null || before === null) return null
  const points = Math.round((now - before) * 10) / 10
  return Math.abs(points) < 0.1 ? null : points
}

/** How many weeks the activity chart shows for a range */
export function weeksForRange(range: DashboardRange) {
  return range === "30d" ? 5 : range === "90d" ? 13 : 12
}
