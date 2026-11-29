export const applicationStatuses = [
  "Interested",
  "Applied",
  "Interviewing",
  "Take-home",
  "Offer",
  "Not moving forward",
] as const

export type ApplicationStatus = (typeof applicationStatuses)[number]

/**
 * What each status is called on screen. "Applied" is still the stored value
 * (so existing data and spreadsheet imports keep working), shown as "Awaiting response".
 */
export const applicationStatusLabels: Record<ApplicationStatus, string> = {
  Interested: "Interested",
  Applied: "Awaiting response",
  Interviewing: "Interviewing",
  "Take-home": "Take-home",
  Offer: "Offer",
  "Not moving forward": "Not moving forward",
}

export function statusLabel(status: ApplicationStatus) {
  return applicationStatusLabels[status] ?? status
}

export const interviewStages = [
  "recruiter",
  "hiring-manager",
  "team-technical-case",
  "final-executive",
] as const

export type InterviewStage = (typeof interviewStages)[number]

/** Options for "How far did it get?" on a rejected application */
export const furthestStageLabels: Record<InterviewStage | "none", string> = {
  none: "Before an interview",
  recruiter: "Recruiter screen",
  "hiring-manager": "Hiring manager",
  "team-technical-case": "Team, technical, case, or take-home",
  "final-executive": "Final or executive round",
}

/** A stored interview timestamp as a value for <input type="datetime-local"> (local time) */
export function interviewInputValue(interviewAt?: string) {
  if (!interviewAt) return ""
  const date = new Date(interviewAt)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** A datetime-local input value (local time) as a stored ISO timestamp; empty clears it */
export function interviewAtFromInput(value: string) {
  if (!value) return ""
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "" : date.toISOString()
}

export function isInterviewStatus(status: ApplicationStatus) {
  return status === "Interviewing"
}

export type Application = {
  id: string
  company: string
  role: string
  initials: string
  logo?: string
  /** True until the app has tried to find this company's logo */
  logoPending?: boolean
  description?: string
  sourceUrl?: string
  companyUrl?: string
  canvasJobId?: string
  /** True when the linked job posting is no longer listed on the company's job board */
  postingClosed?: boolean
  status: ApplicationStatus
  appliedDate?: string
  interviewStage?: InterviewStage
  /** ISO timestamp of the next scheduled interview (Interviewing stage only) */
  interviewAt?: string
  nextStep: string
  /** ISO date (yyyy-MM-dd) the next step is due */
  dueDate?: string
  /** Display label derived from dueDate, e.g. "Nov 30" or "—" */
  due: string
}

export type NewApplication = Omit<Application, "id" | "initials" | "due" | "logoPending">

export type StatusEvent = {
  applicationId: string
  fromStatus: ApplicationStatus | null
  toStatus: ApplicationStatus
  changedAt: string
}
