// How the Applications table is sliced: stage tabs, filter chips, sort order and view,
// and how that state is written to the page URL so links (like the dashboard's
// "Review N") can open an exact view and the back button works.

import { differenceInCalendarDays, parseISO } from "date-fns"

import { getNextStep } from "@/lib/application-activity"
import { applicationStatuses, type Application, type ApplicationStatus } from "@/lib/applications"
import { workArrangements } from "@/lib/job-details"

export type WorkArrangement = (typeof workArrangements)[number]

export const stageTabs = [
  { id: "all", label: "All", statuses: applicationStatuses },
  { id: "interested", label: "Interested", statuses: ["Interested"] },
  { id: "active", label: "Active", statuses: ["Applied", "Interviewing", "Take-home"] },
  { id: "offers", label: "Offers", statuses: ["Offer"] },
  { id: "closed", label: "Closed", statuses: ["Not moving forward"] },
] as const satisfies readonly { id: string; label: string; statuses: readonly ApplicationStatus[] }[]

export type StageTabId = (typeof stageTabs)[number]["id"]

export function tabStatuses(tab: StageTabId): readonly ApplicationStatus[] {
  return stageTabs.find((item) => item.id === tab)?.statuses ?? applicationStatuses
}

export type TableFilters = {
  /** Narrows within the current tab; empty means every stage in the tab */
  stages: ApplicationStatus[]
  workplace: WorkArrangement | ""
  /** Awaiting a response with nothing happening for 3+ weeks */
  waiting: boolean
  noNextStep: boolean
}

export const emptyFilters: TableFilters = { stages: [], workplace: "", waiting: false, noNextStep: false }

export const sortKeys = ["nextStep", "appliedDate", "lastActivity", "company", "stage"] as const
export type SortKey = (typeof sortKeys)[number]
export type TableSort = { key: SortKey; direction: "asc" | "desc" }

/** Rows open with the most urgent next step on top */
export const defaultSort: TableSort = { key: "nextStep", direction: "asc" }

export const sortOptions: { key: SortKey; direction: "asc" | "desc"; label: string; short: string }[] = [
  { key: "nextStep", direction: "asc", label: "Next step due, soonest first", short: "Next step due" },
  { key: "appliedDate", direction: "desc", label: "Applied date, newest first", short: "Applied date" },
  { key: "lastActivity", direction: "desc", label: "Last activity, most recent first", short: "Last activity" },
  { key: "lastActivity", direction: "asc", label: "Last activity, oldest first", short: "Least recent activity" },
  { key: "company", direction: "asc", label: "Company, A to Z", short: "Company" },
  { key: "stage", direction: "asc", label: "Stage, pipeline order", short: "Stage" },
]

export type TableView = "list" | "board"

export type TableState = {
  tab: StageTabId
  query: string
  filters: TableFilters
  sort: TableSort
  view: TableView
}

export const defaultTableState: TableState = { tab: "all", query: "", filters: emptyFilters, sort: defaultSort, view: "list" }

/** No reply after this many days reads as going stale (matches the dashboard's "3+ weeks") */
export const staleAfterDays = 21

function toDate(value: string) {
  return value.length === 10 ? parseISO(value) : new Date(value)
}

/** Days since an application was sent, or null without an applied date */
export function daysWaiting(application: Application, today = new Date()) {
  return application.appliedDate ? differenceInCalendarDays(today, toDate(application.appliedDate)) : null
}

/**
 * Still awaiting a response 3+ weeks after applying. The dashboard's "Review N" and the
 * table's "No reply in 3+ weeks" filter both use this, so their counts always agree.
 */
export function isGoingStale(application: Application, today = new Date()) {
  if (application.status !== "Applied") return false
  const days = daysWaiting(application, today)
  return days !== null && days >= staleAfterDays
}

/** Applications in a tab, with the filter chips applied (search is separate) */
export function applyTabAndFilters(
  applications: readonly Application[],
  state: Pick<TableState, "tab" | "filters">,
  context: { lastActivity: ReadonlyMap<string, string>; workplaceOf: (id: string) => string | undefined },
) {
  const inTab = tabStatuses(state.tab)
  const { filters } = state
  return applications.filter(
    (application) =>
      inTab.includes(application.status) &&
      (filters.stages.length === 0 || filters.stages.includes(application.status)) &&
      (!filters.workplace || context.workplaceOf(application.id) === filters.workplace) &&
      (!filters.waiting || isGoingStale(application)) &&
      (!filters.noNextStep || !getNextStep(application)),
  )
}

/** Sorts a copy. Rows without the sorted value go last; ties keep their order. */
export function sortApplications(
  applications: readonly Application[],
  sort: TableSort,
  lastActivity: ReadonlyMap<string, string>,
) {
  const time = (value: string | undefined) => (value ? toDate(value).getTime() : null)
  const value = (application: Application): number | string | null => {
    switch (sort.key) {
      case "appliedDate":
        return time(application.appliedDate)
      case "lastActivity":
        return time(lastActivity.get(application.id))
      case "company":
        return application.company.toLowerCase()
      case "stage":
        return applicationStatuses.indexOf(application.status)
      case "nextStep": {
        // A step with a date, then a step without one, then no step at all
        if (!getNextStep(application)) return null
        return time(application.dueDate) ?? Number.MAX_SAFE_INTEGER
      }
    }
  }
  const factor = sort.direction === "asc" ? 1 : -1
  return applications
    .map((application, index) => ({ application, index, value: value(application) }))
    .sort((left, right) => {
      if (left.value === null || right.value === null) {
        if (left.value === right.value) return left.index - right.index
        return left.value === null ? 1 : -1
      }
      const compared =
        typeof left.value === "string" && typeof right.value === "string"
          ? left.value.localeCompare(right.value)
          : Number(left.value) - Number(right.value)
      return compared === 0 ? left.index - right.index : compared * factor
    })
    .map((item) => item.application)
}

// ---------------------------------------------------------------------------
// URL: ?tab=active&stage=Applied&workplace=Remote&waiting=1&nostep=1&q=design&sort=nextStep.asc&view=board
// ---------------------------------------------------------------------------

const urlKeys = ["tab", "stage", "workplace", "waiting", "nostep", "q", "sort", "view"] as const

/** True when the URL says anything about the table view */
export function urlHasTableState(params: URLSearchParams) {
  return urlKeys.some((key) => params.has(key))
}

export function tableStateFromUrl(params: URLSearchParams): TableState {
  const tab = stageTabs.find((item) => item.id === params.get("tab"))?.id ?? "all"
  const inTab = tabStatuses(tab)
  const [sortKey, sortDirection] = (params.get("sort") ?? "").split(".")
  const sort =
    (sortKeys as readonly string[]).includes(sortKey) && (sortDirection === "asc" || sortDirection === "desc")
      ? { key: sortKey as SortKey, direction: sortDirection as "asc" | "desc" }
      : defaultSort
  return {
    tab,
    query: (params.get("q") ?? "").slice(0, 200),
    filters: {
      stages: params.getAll("stage").filter((stage): stage is ApplicationStatus => inTab.includes(stage as ApplicationStatus)),
      workplace: workArrangements.find((item) => item === params.get("workplace")) ?? "",
      waiting: params.get("waiting") === "1",
      noNextStep: params.get("nostep") === "1",
    },
    sort,
    view: params.get("view") === "board" ? "board" : "list",
  }
}

/** The query string for a state, leaving out defaults so plain /applications stays clean */
export function tableStateToUrl(state: TableState, current: URLSearchParams) {
  const params = new URLSearchParams(current)
  for (const key of urlKeys) params.delete(key)
  if (state.tab !== "all") params.set("tab", state.tab)
  for (const stage of state.filters.stages) params.append("stage", stage)
  if (state.filters.workplace) params.set("workplace", state.filters.workplace)
  if (state.filters.waiting) params.set("waiting", "1")
  if (state.filters.noNextStep) params.set("nostep", "1")
  if (state.query.trim()) params.set("q", state.query.trim())
  if (state.sort.key !== defaultSort.key || state.sort.direction !== defaultSort.direction) {
    params.set("sort", `${state.sort.key}.${state.sort.direction}`)
  }
  if (state.view !== "list") params.set("view", state.view)
  return params.toString()
}

/** The link the dashboard uses for "Review N" (awaiting a response for 3+ weeks) */
export const staleApplicationsHref = "/applications?tab=active&stage=Applied&waiting=1"
