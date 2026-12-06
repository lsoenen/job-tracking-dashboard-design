"use client"

// The Applications table, built from the "Table Improvements" mockups:
// https://www.figma.com/design/xucFHzn6D4Y3XmAe7lEkXi/All-mockups?node-id=131-988
//   A: stage tabs, filter chips, sort menu, sticky header, hover actions, stale flags
//   B: row selection with a bulk action bar
//   C: click a row to preview it beside a compact table, with keyboard navigation
//   D: a board view with a column per stage

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { format, parseISO } from "date-fns"
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  Clock,
  Ellipsis,
  FileSpreadsheet,
  Kanban,
  List,
  ListFilter,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react"

import { AddApplicationSheet } from "@/components/add-application-sheet"
import { AppliedDatePicker } from "@/components/applied-date-picker"
import { ApplicationPreviewPanel, Kbd } from "@/components/application-preview-panel"
import { ApplicationStatusControl } from "@/components/application-status-control"
import { ApplicationsBoard } from "@/components/applications-board"
import { ApplicationsBulkBar } from "@/components/applications-bulk-bar"
import { useApplications } from "@/components/applications-provider"
import { CompanyAvatar, LogoAttribution } from "@/components/company-avatar"
import { DeleteApplicationDialog } from "@/components/delete-application-dialog"
import { EditApplicationSheet } from "@/components/edit-application-sheet"
import { ImportApplicationsDialog } from "@/components/import-applications-dialog"
import { useCompleteNextSteps } from "@/components/next-steps/use-complete-next-steps"
import { useContactActivity } from "@/components/use-application-contacts"
import { formatLocation, useApplicationLocations } from "@/components/use-application-locations"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import { formatDaysAgo, formatFullDate, getLastActivity, getNextStep } from "@/lib/application-activity"
import { safeExternalUrl } from "@/lib/application-helpers"
import {
  applyTabAndFilters,
  defaultTableState,
  emptyFilters,
  isGoingStale,
  sortApplications,
  sortOptions,
  stageTabs,
  tableStateFromUrl,
  tableStateToUrl,
  tabStatuses,
  urlHasTableState,
  type StageTabId,
  type TableFilters,
  type TableState,
} from "@/lib/application-table"
import { statusLabel, type ApplicationStatus } from "@/lib/applications"
import { workArrangements } from "@/lib/job-details"
import { parseCompanyListing } from "@/lib/networking"
import { cn } from "cn"

const savedViewKey = "applications-table-view-v2"

/** Row actions that only show on hover or focus (and always on touch screens); "⋯" always shows */
const rowHoverOnly =
  "opacity-0 transition-opacity group-hover/row:opacity-100 group-focus-within/row:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"

/** Typing, a menu or a dialog has the keyboard: leave arrow keys and Esc alone */
function keyboardBusy(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(
    target.isContentEditable ||
      target.closest("input, textarea, select, [role=dialog], [role=alertdialog], [role=menu], [role=listbox], [role=combobox]"),
  )
}

export function ApplicationsTable() {
  const {
    applications: applicationRows,
    addApplication,
    updateApplicationAppliedDate,
    updateApplicationStatus,
    statusEvents,
  } = useApplications()
  const contactActivity = useContactActivity()
  const completeNextSteps = useCompleteNextSteps()
  const locations = useApplicationLocations(applicationRows)

  const [view, setView] = useState<TableState>(defaultTableState)
  const [restored, setRestored] = useState(false)
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [focusStep, setFocusStep] = useState(false)
  const [cursorId, setCursorId] = useState<string | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [headerStuck, setHeaderStuck] = useState(false)
  const stickySentinel = useRef<HTMLDivElement>(null)

  // The URL wins (a shared or dashboard link), then this device's last view
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (urlHasTableState(params)) {
      setView(tableStateFromUrl(params))
    } else {
      try {
        const saved = window.localStorage.getItem(savedViewKey)
        if (saved) setView(tableStateFromUrl(new URLSearchParams(saved)))
      } catch {}
    }
    setRestored(true)
  }, [])

  // Keep the URL and saved view in step, without adding history entries
  useEffect(() => {
    if (!restored) return
    const query = tableStateToUrl(view, new URLSearchParams(window.location.search))
    window.history.replaceState(null, "", query ? `${window.location.pathname}?${query}` : window.location.pathname)
    try {
      window.localStorage.setItem(savedViewKey, tableStateToUrl(view, new URLSearchParams()))
    } catch {}
  }, [restored, view])

  // A shadow under the sticky header once the table scrolls under it
  useEffect(() => {
    const sentinel = stickySentinel.current
    if (!sentinel) return
    const observer = new IntersectionObserver(([entry]) =>
      setHeaderStuck(!entry.isIntersecting && entry.boundingClientRect.top < 0),
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [view.view])

  const lastActivity = useMemo(
    () => getLastActivity(applicationRows, statusEvents, contactActivity),
    [applicationRows, statusEvents, contactActivity],
  )

  const tabCounts = useMemo(
    () =>
      Object.fromEntries(
        stageTabs.map((tab) => [tab.id, applicationRows.filter((application) => (tab.statuses as readonly string[]).includes(application.status)).length]),
      ) as Record<StageTabId, number>,
    [applicationRows],
  )

  const visibleApplications = useMemo(() => {
    const inView = applyTabAndFilters(applicationRows, view, {
      lastActivity,
      workplaceOf: (id) => locations.get(id)?.workArrangement,
    })
    const query = view.query.trim().toLowerCase()
    const searched = query
      ? inView.filter((application) =>
          [
            application.company,
            application.role,
            application.description ?? "",
            application.sourceUrl ?? "",
            statusLabel(application.status),
            application.appliedDate ? format(parseISO(application.appliedDate), "MMM d, yyyy") : "",
            getNextStep(application)?.text ?? "",
            locations.get(application.id)?.location ?? "",
            locations.get(application.id)?.workArrangement ?? "",
          ]
            .join(" ")
            .toLowerCase()
            .includes(query),
        )
      : inView
    return sortApplications(searched, view.sort, lastActivity)
  }, [applicationRows, view, lastActivity, locations])

  const previewApplication = applicationRows.find((application) => application.id === previewId) ?? null
  const editingApplication = applicationRows.find((application) => application.id === editingId) ?? null
  const deletingApplication = applicationRows.find((application) => application.id === deletingId) ?? null
  // Bulk actions only touch rows that are still on screen
  const selectedApplications = visibleApplications.filter((application) => selectedIds.has(application.id))
  const allSelected = visibleApplications.length > 0 && selectedApplications.length === visibleApplications.length
  const compact = Boolean(previewApplication) && view.view === "list"
  const sortOption =
    sortOptions.find((option) => option.key === view.sort.key && option.direction === view.sort.direction) ?? sortOptions[0]

  const update = useCallback((patch: Partial<TableState>) => setView((current) => ({ ...current, ...patch })), [])
  const updateFilters = useCallback(
    (patch: Partial<TableFilters>) => setView((current) => ({ ...current, filters: { ...current.filters, ...patch } })),
    [],
  )

  function changeTab(tab: StageTabId) {
    setView((current) => ({ ...current, tab, filters: { ...current.filters, stages: [] } }))
    setSelectedIds(new Set())
  }

  function openPreview(id: string, options: { focusStep?: boolean } = {}) {
    setPreviewId(id)
    setCursorId(id)
    setFocusStep(Boolean(options.focusStep))
  }

  function handleStatusChange(applicationId: string, status: ApplicationStatus) {
    const application = applicationRows.find((item) => item.id === applicationId)
    updateApplicationStatus(applicationId, status)
    if (status !== "Not moving forward" || !application || application.status === status) return

    // Nothing on record says this reached an interview: offer to record how far it got
    const interviewedOnRecord =
      Boolean(application.interviewStage) ||
      statusEvents.some(
        (event) =>
          event.applicationId === applicationId &&
          (event.toStatus === "Interviewing" || event.toStatus === "Take-home" || event.toStatus === "Offer"),
      )
    if (interviewedOnRecord) return

    toast("Marked as not moving forward", {
      description: "Did it get to an interview first? Recording it keeps your interview rate accurate.",
      duration: 10000,
      action: { label: "Record how far", onClick: () => setEditingId(applicationId) },
    })
  }

  // ↑ ↓ move between rows (and switch the preview), Enter previews, Esc closes
  useEffect(() => {
    if (view.view !== "list") return
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || keyboardBusy(event.target)) return
      const ids = visibleApplications.map((application) => application.id)
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        if (ids.length === 0) return
        event.preventDefault()
        const current = ids.indexOf(cursorId ?? previewId ?? "")
        const next =
          current === -1
            ? event.key === "ArrowDown" ? 0 : ids.length - 1
            : Math.max(0, Math.min(ids.length - 1, current + (event.key === "ArrowDown" ? 1 : -1)))
        const id = ids[next]
        setCursorId(id)
        if (previewId) {
          setPreviewId(id)
          setFocusStep(false)
        }
        document.querySelector(`[data-row-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "nearest" })
      } else if (event.key === "Enter") {
        const target = event.target instanceof HTMLElement ? event.target : null
        if (target && target !== document.body && target.closest("button, a, [role=checkbox]")) return
        if (cursorId && ids.includes(cursorId)) {
          event.preventDefault()
          openPreview(cursorId)
        }
      } else if (event.key === "Escape" && previewId) {
        setPreviewId(null)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [view.view, visibleApplications, cursorId, previewId])

  const activeChips: { key: string; label: string; remove: () => void }[] = [
    ...view.filters.stages.map((stage) => ({
      key: `stage-${stage}`,
      label: `Stage: ${statusLabel(stage)}`,
      remove: () => updateFilters({ stages: view.filters.stages.filter((item) => item !== stage) }),
    })),
    ...(view.filters.workplace
      ? [{ key: "workplace", label: `Workplace: ${view.filters.workplace}`, remove: () => updateFilters({ workplace: "" }) }]
      : []),
    ...(view.filters.waiting
      ? [{ key: "waiting", label: "No reply in 3+ weeks", remove: () => updateFilters({ waiting: false }) }]
      : []),
    ...(view.filters.noNextStep
      ? [{ key: "nostep", label: "No next step", remove: () => updateFilters({ noNextStep: false }) }]
      : []),
  ]
  const hasFilters = activeChips.length > 0 || Boolean(view.query.trim())
  const tabStageOptions = tabStatuses(view.tab)

  const nextStepHeader = (className: string) => (
    <th
      scope="col"
      aria-sort={view.sort.key === "nextStep" ? (view.sort.direction === "asc" ? "ascending" : "descending") : undefined}
      className={cn(className, view.sort.key === "nextStep" && "text-foreground")}
    >
      <span className="inline-flex items-center gap-1 pl-6">
        Next step
        {view.sort.key === "nextStep" &&
          (view.sort.direction === "asc" ? <ArrowUp aria-hidden="true" className="size-3" /> : <ArrowDown aria-hidden="true" className="size-3" />)}
      </span>
    </th>
  )

  const preview = previewApplication && (
    <ApplicationPreviewPanel
      key={previewApplication.id}
      application={previewApplication}
      onClose={() => setPreviewId(null)}
      onEdit={() => setEditingId(previewApplication.id)}
      onDelete={() => setDeletingId(previewApplication.id)}
      onStatusChange={handleStatusChange}
      focusNextStep={focusStep}
      showKeyboardHints={view.view === "list"}
    />
  )

  return (
    <div className="flex flex-col gap-4">
      {/* Stage tabs and the list / board switch */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div role="tablist" aria-label="Filter by stage" className="flex max-w-full overflow-x-auto rounded-lg bg-muted p-[3px]">
          {stageTabs.map((tab) => {
            const active = view.tab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => changeTab(tab.id)}
                className={cn(
                  "flex h-7 items-center gap-1 rounded-md px-2.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  active ? "bg-background text-foreground shadow-xs" : "text-foreground/80 hover:text-foreground",
                )}
              >
                {tab.label}
                <span className={cn("tabular-nums", active ? "text-foreground" : "text-muted-foreground")}>{tabCounts[tab.id]}</span>
              </button>
            )
          })}
        </div>

        <div role="group" aria-label="Layout" className="flex rounded-lg bg-muted p-[3px]">
          {(
            [
              { id: "list", label: "List", icon: List },
              { id: "board", label: "Board", icon: Kanban },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view.view === id}
              onClick={() => {
                update({ view: id })
                setPreviewId(null)
              }}
              className={cn(
                "flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                view.view === id ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon aria-hidden="true" className="size-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className={cn(compact && "grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]")}>
      <Card className="min-w-0 gap-0 overflow-visible py-0 shadow-none">
        {/* Search, filters, sort and add */}
        <div className="flex flex-col gap-3 border-b border-border p-3 sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md border border-input bg-background px-3 text-muted-foreground focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20 sm:max-w-[300px]">
              <Search aria-hidden="true" className="size-4 shrink-0" />
              <span className="sr-only">Search applications</span>
              <input
                type="search"
                value={view.query}
                onChange={(event) => update({ query: event.target.value })}
                placeholder="Search company, role, notes…"
                className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
            </label>

            <Popover>
              <PopoverTrigger render={<Button type="button" variant="outline" size="sm" className="h-8" />}>
                <ListFilter data-icon="inline-start" aria-hidden="true" />
                Add filter
              </PopoverTrigger>
              <PopoverContent align="start" className="w-64 gap-3 p-3">
                {tabStageOptions.length > 1 && (
                  <fieldset className="flex flex-col gap-0.5">
                    <legend className="mb-1 px-1 text-xs font-medium text-muted-foreground">Stage</legend>
                    {tabStageOptions.map((status) => (
                      <label key={status} className="flex cursor-pointer items-center gap-2 rounded-sm px-1 py-1 text-sm hover:bg-muted/60">
                        <Checkbox
                          checked={view.filters.stages.includes(status)}
                          onCheckedChange={(checked) =>
                            updateFilters({
                              stages: checked === true
                                ? [...view.filters.stages, status]
                                : view.filters.stages.filter((stage) => stage !== status),
                            })
                          }
                        />
                        {statusLabel(status)}
                      </label>
                    ))}
                  </fieldset>
                )}
                <fieldset className="flex flex-col gap-1">
                  <legend className="mb-1 px-1 text-xs font-medium text-muted-foreground">Workplace</legend>
                  <div className="flex flex-wrap gap-1">
                    {workArrangements.map((arrangement) => {
                      const on = view.filters.workplace === arrangement
                      return (
                        <button
                          key={arrangement}
                          type="button"
                          aria-pressed={on}
                          onClick={() => updateFilters({ workplace: on ? "" : arrangement })}
                          className={cn(
                            "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                            on ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {arrangement}
                        </button>
                      )
                    })}
                  </div>
                </fieldset>
                <fieldset className="flex flex-col gap-0.5">
                  <legend className="mb-1 px-1 text-xs font-medium text-muted-foreground">Needs attention</legend>
                  <label className="flex cursor-pointer items-center gap-2 rounded-sm px-1 py-1 text-sm hover:bg-muted/60">
                    <Checkbox checked={view.filters.waiting} onCheckedChange={(checked) => updateFilters({ waiting: checked === true })} />
                    No reply in 3+ weeks
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-sm px-1 py-1 text-sm hover:bg-muted/60">
                    <Checkbox checked={view.filters.noNextStep} onCheckedChange={(checked) => updateFilters({ noNextStep: checked === true })} />
                    No next step
                  </label>
                </fieldset>
              </PopoverContent>
            </Popover>

            {!compact && (
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button type="button" variant="outline" size="sm" className="h-8" />}>
                <SlidersHorizontal data-icon="inline-start" aria-hidden="true" />
                <span className="hidden sm:inline">Sort:</span> {sortOption.short}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-60">
                {sortOptions.map((option) => {
                  const on = option === sortOption
                  return (
                    <DropdownMenuItem
                      key={`${option.key}.${option.direction}`}
                      onClick={() => update({ sort: { key: option.key, direction: option.direction } })}
                    >
                      <Check aria-hidden="true" className={cn(!on && "invisible")} />
                      {option.label}
                    </DropdownMenuItem>
                  )
                })}
              </DropdownMenuContent>
            </DropdownMenu>
            )}

            <div className={cn("ml-auto flex gap-2", compact && "hidden")}>
              <AddApplicationSheet onAdd={addApplication} />
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={<Button type="button" size="icon-sm" variant="outline" className="size-8" aria-label="More options" title="More options" />}
                >
                  <Ellipsis aria-hidden="true" />
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem onClick={() => setImportOpen(true)}>
                    <FileSpreadsheet aria-hidden="true" />
                    Import from Excel or CSV…
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <ImportApplicationsDialog open={importOpen} onOpenChange={setImportOpen} />
            </div>
          </div>

          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {activeChips.map((chip) => (
                <span key={chip.key} className="inline-flex h-7 items-center gap-1 rounded-full border border-primary/25 bg-primary/[0.06] pr-1 pl-2.5 text-xs font-medium text-foreground">
                  {chip.label}
                  <button
                    type="button"
                    onClick={chip.remove}
                    aria-label={`Remove filter: ${chip.label}`}
                    className="flex size-5 items-center justify-center rounded-full text-muted-foreground hover:bg-primary/10 hover:text-foreground"
                  >
                    <X aria-hidden="true" className="size-3" />
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={() => updateFilters(emptyFilters)}
                className="ml-1 text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
              >
                Clear all
              </button>
            </div>
          )}
        </div>

        {view.view === "board" ? (
          <ApplicationsBoard
            applications={visibleApplications}
            statuses={view.filters.stages.length > 0 ? tabStageOptions.filter((status) => view.filters.stages.includes(status)) : tabStageOptions}
            lastActivity={lastActivity}
            onStatusChange={handleStatusChange}
            onOpen={(id) => openPreview(id)}
          />
        ) : (
          <div>
            <div className="min-w-0">
              <div ref={stickySentinel} aria-hidden="true" className="h-px" />
              <table className="-mt-px w-full table-fixed text-left text-sm">
                <caption className="sr-only">
                  Job applications with their company, role, applied date, stage, next step and last activity. Select a row to preview it.
                </caption>
                <thead
                  className={cn(
                    "sticky top-0 z-10 bg-muted text-[13px] text-muted-foreground transition-shadow [&_th]:h-[41px] [&_th]:py-0 [&_th]:align-middle [&_th]:font-medium [&_th]:whitespace-nowrap",
                    headerStuck && "shadow-[0_6px_12px_-6px_rgb(0_0_0/0.18)]",
                  )}
                >
                  <tr className="border-b border-border">
                    {!compact && (
                    <th scope="col" className="w-12 pr-3 pl-4">
                      <Checkbox
                        aria-label={allSelected ? "Deselect all applications" : "Select all applications"}
                        checked={allSelected}
                        indeterminate={selectedApplications.length > 0 && !allSelected}
                        disabled={visibleApplications.length === 0}
                        onCheckedChange={() =>
                          setSelectedIds(allSelected ? new Set() : new Set(visibleApplications.map((application) => application.id)))
                        }
                      />
                    </th>
                    )}
                    {compact ? (
                      <>
                        <th scope="col" className="pr-3 pl-4">Company &amp; role</th>
                        <th scope="col" className="w-[162px] pr-3">Stage</th>
                        {nextStepHeader("w-[192px] pr-4")}
                      </>
                    ) : (
                      // Widths from the spec: 16px edges, 12px between columns; company and role share what's left
                      <>
                        <th scope="col" className="pr-3">Company</th>
                        <th scope="col" className="pr-3">Role</th>
                        <th scope="col" className="hidden w-[116px] pr-3 xl:table-cell">Applied</th>
                        <th scope="col" className="w-[162px] pr-3">Stage</th>
                        {nextStepHeader("hidden w-[188px] pr-3 md:table-cell")}
                        <th scope="col" className="hidden w-[100px] pr-3 lg:table-cell">Last activity</th>
                        <th scope="col" className="w-[100px] pr-4"><span className="sr-only">Actions</span></th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visibleApplications.map((application) => {
                    const checked = selectedIds.has(application.id)
                    const previewing = application.id === previewApplication?.id
                    const isCursor = application.id === cursorId && !previewing
                    const nextStep = getNextStep(application)
                    const activity = lastActivity.get(application.id)
                    const stale = isGoingStale(application)
                    const location = locations.get(application.id)
                    const locationLabel = location ? formatLocation(location) : ""
                    const company = parseCompanyListing(application.company).name || application.company
                    const postingUrl = safeExternalUrl(application.sourceUrl)
                    const href = `/applications/${encodeURIComponent(application.id)}`

                    // Two single lines, like the spec: the step, then when it's due (never wraps)
                    const nextStepCell = nextStep ? (
                      <div className="flex min-w-0 items-start gap-2">
                        <Checkbox
                          checked={false}
                          onCheckedChange={() => void completeNextSteps([application])}
                          aria-label={`Mark done: ${nextStep.text}, ${company}`}
                          title="Mark done"
                          className="mt-0.5 rounded-full border-muted-foreground/40 transition-colors group-hover/row:border-muted-foreground hover:border-primary"
                        />
                        <div className="min-w-0 flex-1">
                        <p title={nextStep.text} className="truncate text-[13px] leading-[19px] text-foreground">{nextStep.text}</p>
                        {nextStep.dueLabel && (
                          <p
                            className={cn(
                              "mt-0.5 truncate text-xs leading-[17px]",
                              nextStep.isOverdue ? "font-medium text-destructive" : nextStep.dueLabel === "Due today" || nextStep.dueLabel === "Due tomorrow" ? "text-warning" : "text-muted-foreground",
                            )}
                          >
                            {nextStep.dueLabel}
                          </p>
                        )}
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-start pl-6 whitespace-nowrap">
                        <span className="text-[13px] leading-[19px] text-muted-foreground">No next step</span>
                        <button
                          type="button"
                          onClick={() => openPreview(application.id, { focusStep: true })}
                          className="mt-0.5 inline-flex items-center gap-0.5 rounded-sm text-xs leading-[17px] font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                          <Plus aria-hidden="true" className="size-3" />
                          Add a step
                        </button>
                      </div>
                    )

                    return (
                      <tr
                        key={application.id}
                        data-row-id={application.id}
                        aria-selected={previewing}
                        onClick={(event) => {
                          const target = event.target as HTMLElement
                          // Clicks inside menus rendered in a portal still bubble here
                          if (!event.currentTarget.contains(target)) return
                          if (target.closest("button, a, input, label, [role=checkbox]")) return
                          openPreview(application.id)
                        }}
                        className={cn(
                          "group/row h-[60px] scroll-mt-12 scroll-mb-24 cursor-pointer transition-colors [&>td]:py-1.5 [&>td]:align-middle",
                          previewing
                            ? "bg-primary/[0.06] shadow-[inset_3px_0_0_var(--primary)]"
                            : checked
                              ? "bg-primary/[0.06]"
                              : "hover:bg-muted/40",
                          isCursor && "bg-muted/50 shadow-[inset_3px_0_0_var(--border)]",
                        )}
                      >
                        {!compact && (
                        <td className="pr-3 pl-4">
                          <Checkbox
                            aria-label={`Select ${application.role} at ${company}`}
                            checked={checked}
                            onCheckedChange={(on) =>
                              setSelectedIds((current) => {
                                const next = new Set(current)
                                if (on === true) next.add(application.id)
                                else next.delete(application.id)
                                return next
                              })
                            }
                          />
                        </td>
                        )}

                        <td className={cn("overflow-hidden pr-3", compact && "pl-4")}>
                          <button
                            type="button"
                            onClick={() => openPreview(application.id)}
                            aria-label={`Preview ${application.role} at ${company}`}
                            className="flex w-full min-w-0 items-center gap-2.5 rounded-sm text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                          >
                            <CompanyAvatar company={application.company} logo={application.logo} initials={application.initials} className="size-7" />
                            <span className="flex min-w-0 flex-col">
                              <span title={application.company} className="truncate text-sm font-medium text-foreground">{company}</span>
                              {compact ? (
                                <span title={application.role} className="truncate text-xs text-muted-foreground">{application.role}</span>
                              ) : (
                                locationLabel && (
                                  <span title={locationLabel} className="truncate text-xs text-muted-foreground">{locationLabel}</span>
                                )
                              )}
                            </span>
                          </button>
                        </td>

                        {!compact && (
                          <td className="overflow-hidden pr-3">
                            <Link
                              href={href}
                              aria-label={`Open ${application.role} at ${company}`}
                              className="group/role inline-flex max-w-full items-center gap-1 rounded-sm text-sm text-foreground hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                            >
                              <span title={application.role} className="truncate underline-offset-4 group-hover/role:underline">{application.role}</span>
                              <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover/role:opacity-100 group-focus-visible/role:opacity-100" />
                            </Link>
                            {application.postingClosed && application.status === "Interested" && (
                              <p className="truncate text-xs text-muted-foreground">No longer accepting applications</p>
                            )}
                          </td>
                        )}

                        {!compact && (
                          <td className="hidden overflow-hidden pr-3 xl:table-cell">
                            <AppliedDatePicker
                              value={application.appliedDate}
                              company={application.company}
                              role={application.role}
                              onChange={(appliedDate) => updateApplicationAppliedDate(application.id, appliedDate)}
                            />
                          </td>
                        )}

                        <td className="overflow-hidden pr-3">
                          <ApplicationStatusControl application={application} onStatusChange={handleStatusChange} />
                        </td>

                        <td className={cn("overflow-hidden", compact ? "pr-4" : "hidden pr-3 md:table-cell")}>{nextStepCell}</td>

                        {!compact && (
                          <td className="hidden overflow-hidden pr-3 lg:table-cell">
                            {activity ? (
                              <time
                                dateTime={activity}
                                title={stale ? `No reply for 3+ weeks · ${formatFullDate(activity)}` : formatFullDate(activity)}
                                className={cn("flex items-center gap-1 truncate text-[13px] whitespace-nowrap", stale ? "font-medium text-warning" : "text-muted-foreground")}
                              >
                                {stale && <Clock aria-hidden="true" className="size-3.5 shrink-0" />}
                                {formatDaysAgo(activity)}
                              </time>
                            ) : (
                              <span className="text-[13px] text-muted-foreground">—</span>
                            )}
                          </td>
                        )}

                        {!compact && (
                          <td className="pr-4 text-right">
                            <div className="flex items-center justify-end gap-0.5">
                              <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                className={cn(rowHoverOnly, "text-muted-foreground")}
                                aria-label={`${nextStep ? "Change" : "Add"} next step for ${application.role} at ${company}`}
                                title={nextStep ? "Change next step" : "Add next step"}
                                onClick={() => openPreview(application.id, { focusStep: true })}
                              >
                                <Plus aria-hidden="true" />
                              </Button>
                              {postingUrl && (
                                <a
                                  href={postingUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`Open the job posting for ${application.role} at ${company}`}
                                  title="Open posting"
                                  className={cn(
                                    rowHoverOnly,
                                    "inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                                  )}
                                >
                                  <ArrowUpRight aria-hidden="true" className="size-4" />
                                </a>
                              )}
                              <DropdownMenu>
                                <DropdownMenuTrigger
                                  render={
                                    <Button
                                      type="button"
                                      size="icon-sm"
                                      variant="ghost"
                                      aria-label={`More actions for ${application.role} at ${company}`}
                                      className="text-muted-foreground"
                                    />
                                  }
                                >
                                  <Ellipsis aria-hidden="true" />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent className="min-w-40">
                                  <DropdownMenuItem render={<Link href={href} />}>
                                    <ArrowUpRight aria-hidden="true" />
                                    Open full page
                                  </DropdownMenuItem>
                                  {nextStep && (
                                    <DropdownMenuItem onClick={() => void completeNextSteps([application])}>
                                      <Check aria-hidden="true" />
                                      Mark next step done
                                    </DropdownMenuItem>
                                  )}
                                  <DropdownMenuItem onClick={() => setEditingId(application.id)}>
                                    <Pencil aria-hidden="true" />
                                    Edit
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => setDeletingId(application.id)}
                                    className="text-destructive data-highlighted:bg-destructive/10 [&_svg]:text-destructive"
                                  >
                                    <Trash2 aria-hidden="true" />
                                    Delete
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </td>
                        )}
                      </tr>
                    )
                  })}
                  {visibleApplications.length === 0 && (
                    <tr>
                      <td colSpan={compact ? 3 : 8} className="px-3 py-12 text-center text-sm text-muted-foreground">
                        <p role="status">
                          {applicationRows.length === 0
                            ? "No roles in your tracker yet. Add an application to get started."
                            : hasFilters
                              ? "No applications match these filters."
                              : "Nothing in this stage yet."}
                        </p>
                        {hasFilters && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="mt-3"
                            onClick={() => update({ query: "", filters: emptyFilters })}
                          >
                            Clear search and filters
                          </Button>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-b-xl border-t border-border px-3 py-2.5 text-xs text-muted-foreground sm:px-4">
          <p>
            Showing {visibleApplications.length} of {applicationRows.length} · sorted by {sortOption.short.toLowerCase()}
          </p>
          {view.view === "list" && !compact && (
            <p className="hidden items-center gap-1.5 lg:flex" aria-hidden="true">
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd> move
              <span className="mx-1" />
              <Kbd>Enter</Kbd> preview
              <span className="mx-1" />
              <Kbd>Esc</Kbd> close
            </p>
          )}
          <LogoAttribution />
        </div>
      </Card>

      {compact && preview && (
        <Card className="min-w-0 gap-0 py-0 shadow-none lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto">{preview}</Card>
      )}
      </div>

      {view.view === "board" && (
        <Sheet open={Boolean(previewApplication)} onOpenChange={(open) => !open && setPreviewId(null)}>
          <SheetContent showCloseButton={false} className="overflow-y-auto sm:max-w-xl">
            {preview}
          </SheetContent>
        </Sheet>
      )}

      <ApplicationsBulkBar selected={selectedApplications} onClear={() => setSelectedIds(new Set())} />
      <EditApplicationSheet application={editingApplication} onOpenChange={(open) => !open && setEditingId(null)} />
      <DeleteApplicationDialog
        application={deletingApplication}
        onOpenChange={(open) => !open && setDeletingId(null)}
        onDeleted={(id) => {
          if (id === previewId) setPreviewId(null)
          setSelectedIds((current) => {
            const next = new Set(current)
            next.delete(id)
            return next
          })
        }}
      />
    </div>
  )
}
