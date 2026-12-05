"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { format, parseISO } from "date-fns"
import { ArrowDown, ArrowDownUp, ArrowUp, ArrowUpRight, ChevronDown, Ellipsis, FileSpreadsheet, MapPin, Pencil, Search, Trash2 } from "lucide-react"

import { AddApplicationSheet } from "@/components/add-application-sheet"
import { AppliedDatePicker } from "@/components/applied-date-picker"
import { ApplicationPreviewPanel } from "@/components/application-preview-panel"
import { ApplicationStatusControl } from "@/components/application-status-control"
import { DeleteApplicationDialog } from "@/components/delete-application-dialog"
import { EditApplicationSheet } from "@/components/edit-application-sheet"
import { ImportApplicationsDialog } from "@/components/import-applications-dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useApplications } from "@/components/applications-provider"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { avatarTint } from "@/lib/avatar-tint"
import { logoSrc } from "@/lib/logos"
import { LogoAttribution } from "@/components/company-avatar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import { applicationStatusClassName } from "@/lib/application-helpers"
import { applicationStatuses, statusLabel, type Application, type ApplicationStatus } from "@/lib/applications"
import { StatusLabel } from "@/components/status-label"
import { useContactActivity } from "@/components/use-application-contacts"
import { formatLocation, useApplicationLocations, type WorkArrangement } from "@/components/use-application-locations"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { workArrangements } from "@/lib/job-details"
import { parseCompanyListing } from "@/lib/networking"
import { formatDaysAgo, formatFullDate, getLastActivity, getNextStep } from "@/lib/application-activity"
import { cn } from "cn"

const trackerViewKey = "applications-tracker-view"

const sortKeys = ["appliedDate", "nextStep", "lastActivity"] as const
type SortKey = (typeof sortKeys)[number]
type TableSort = { key: SortKey; direction: "asc" | "desc" }

const sortLabels: Record<SortKey, { name: string; asc: string; desc: string }> = {
  appliedDate: { name: "applied date", asc: "oldest first", desc: "newest first" },
  nextStep: { name: "next step due date", asc: "soonest first", desc: "latest first" },
  lastActivity: { name: "last activity", asc: "least recent first", desc: "most recent first" },
}

/** A column header that sorts the table */
function SortableHeader({
  sortKey,
  label,
  sort,
  onSort,
  className,
}: {
  sortKey: SortKey
  label: string
  sort: TableSort | null
  onSort: (key: SortKey) => void
  className?: string
}) {
  const direction = sort?.key === sortKey ? sort.direction : null
  const labels = sortLabels[sortKey]
  // What clicking will do next
  const nextDirection = direction ? (direction === "desc" ? "asc" : "desc") : sortKey === "nextStep" ? "asc" : "desc"

  return (
    <th
      scope="col"
      aria-sort={direction === "desc" ? "descending" : direction === "asc" ? "ascending" : "none"}
      className={cn("px-2 py-2 font-medium sm:px-3", className)}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        aria-label={`Sort by ${labels.name}, ${labels[nextDirection]}`}
        className="flex max-w-full items-center gap-1 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <span className="truncate">{label}</span>
        {direction === "desc" ? (
          <ArrowDown aria-hidden="true" className="size-3 shrink-0" />
        ) : direction === "asc" ? (
          <ArrowUp aria-hidden="true" className="size-3 shrink-0" />
        ) : (
          <ArrowDownUp aria-hidden="true" className="size-3 shrink-0" />
        )}
      </button>
    </th>
  )
}

export function ApplicationsTable() {
  const [query, setQuery] = useState("")
  const [filters, setFilters] = useState({
    company: "",
    role: "",
    appliedDate: "",
    stage: [] as string[],
    workplace: "" as WorkArrangement | "",
  })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [sort, setSort] = useState<TableSort | null>(null)
  const [viewRestored, setViewRestored] = useState(false)
  const contactActivity = useContactActivity()

  // Remember search, filters and sort on this device
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(trackerViewKey) ?? "null")
      if (saved && typeof saved === "object") {
        const text = (value: unknown) => (typeof value === "string" ? value : "")
        if (typeof saved.query === "string") setQuery(saved.query)
        if (saved.filters && typeof saved.filters === "object") {
          setFilters({
            company: text(saved.filters.company),
            role: text(saved.filters.role),
            appliedDate: text(saved.filters.appliedDate),
            stage: Array.isArray(saved.filters.stage)
              ? saved.filters.stage.filter((stage: unknown) =>
                  (applicationStatuses as readonly unknown[]).includes(stage),
                )
              : [],
            workplace: workArrangements.find((item) => item === saved.filters.workplace) ?? "",
          })
        }
        if (
          saved.sort &&
          sortKeys.includes(saved.sort.key) &&
          (saved.sort.direction === "asc" || saved.sort.direction === "desc")
        ) {
          setSort({ key: saved.sort.key, direction: saved.sort.direction })
        } else if (saved.appliedDateSort === "asc" || saved.appliedDateSort === "desc") {
          // Views saved before more columns were sortable
          setSort({ key: "appliedDate", direction: saved.appliedDateSort })
        }
      }
    } catch {}
    setViewRestored(true)
  }, [])

  useEffect(() => {
    if (!viewRestored) return
    try {
      window.localStorage.setItem(trackerViewKey, JSON.stringify({ query, filters, sort }))
    } catch {}
  }, [viewRestored, query, filters, sort])

  const {
    applications: applicationRows,
    addApplication,
    updateApplicationAppliedDate,
    updateApplicationStatus,
    statusEvents,
  } = useApplications()
  const locations = useApplicationLocations(applicationRows)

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
  const lastActivity = useMemo(
    () => getLastActivity(applicationRows, statusEvents, contactActivity),
    [applicationRows, statusEvents, contactActivity],
  )
  const selectedApplication = applicationRows.find((application) => application.id === selectedId)
  // The preview panel takes half the width, so the extra columns only show without it
  const showDetailColumns = !selectedApplication

  function toggleSort(key: SortKey) {
    setSort((current) =>
      current?.key === key
        ? { key, direction: current.direction === "desc" ? "asc" : "desc" }
        // Due dates read best soonest first; the other dates newest first
        : { key, direction: key === "nextStep" ? "asc" : "desc" },
    )
  }
  const editingApplication = applicationRows.find((application) => application.id === editingId) ?? null
  const deletingApplication = applicationRows.find((application) => application.id === deletingId) ?? null
  const filteredApplications = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    const matchesFilter = (value: string, filter: string) =>
      value.toLowerCase().includes(filter.trim().toLowerCase())

    const filteredRows = applicationRows.filter((application) => {
      const matchesQuery =
        !normalizedQuery ||
        [
          application.company,
          application.role,
          application.description ?? "",
          application.sourceUrl ?? "",
          application.status,
          statusLabel(application.status),
          application.appliedDate ? format(parseISO(application.appliedDate), "MMM d, yyyy") : "",
          application.nextStep,
          application.due,
          locations.get(application.id)?.location ?? "",
          locations.get(application.id)?.workArrangement ?? "",
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalizedQuery)

      return (
        matchesQuery &&
        matchesFilter(application.company, filters.company) &&
        matchesFilter(application.role, filters.role) &&
        matchesFilter(
          application.appliedDate ? format(parseISO(application.appliedDate), "MMM d, yyyy") : "",
          filters.appliedDate,
        ) &&
        (filters.stage.length === 0 || filters.stage.includes(application.status)) &&
        (!filters.workplace || locations.get(application.id)?.workArrangement === filters.workplace)
      )
    })

    if (!sort) return filteredRows

    const sortValue = (application: Application) => {
      const value =
        sort.key === "appliedDate"
          ? application.appliedDate
          : sort.key === "nextStep"
            ? getNextStep(application) ? application.dueDate : undefined
            : lastActivity.get(application.id)
      return value ? new Date(value.length === 10 ? `${value}T12:00:00` : value).getTime() : null
    }

    return [...filteredRows].sort((left, right) => {
      const leftValue = sortValue(left)
      const rightValue = sortValue(right)

      // Rows without a date always go last
      if (leftValue === null) return rightValue === null ? 0 : 1
      if (rightValue === null) return -1

      return sort.direction === "asc" ? leftValue - rightValue : rightValue - leftValue
    })
  }, [applicationRows, query, filters, sort, lastActivity, locations])
  const hasActiveFilters = Boolean(
    query.trim() ||
    filters.stage.length > 0 ||
    filters.company ||
    filters.role ||
    filters.appliedDate ||
    filters.workplace,
  )

  return (
    <Card className="gap-0 border-border shadow-none">
      <CardHeader className="border-b border-border">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">Applications ({applicationRows.length})</CardTitle>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <label className="flex h-7 w-full items-center gap-2 rounded-md border border-input bg-background px-3 text-muted-foreground focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20 sm:w-[260px]">
              <Search aria-hidden="true" className="size-4 shrink-0" />
              <span className="sr-only">Search applications</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search applications"
                className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
            </label>
            <Select
              value={filters.workplace || "all"}
              onValueChange={(value) =>
                setFilters((current) => ({ ...current, workplace: workArrangements.find((item) => item === value) ?? "" }))
              }
            >
              <SelectTrigger size="sm" aria-label="Filter by workplace" className="h-7 w-full text-sm sm:w-[150px]">
                <MapPin aria-hidden="true" className="size-3.5 text-muted-foreground" />
                <SelectValue>{(value: string) => (value === "all" ? "Any workplace" : value)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">Any workplace</SelectItem>
                  {workArrangements.map((arrangement) => (
                    <SelectItem key={arrangement} value={arrangement}>{arrangement}</SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <div className="flex gap-2">
              <AddApplicationSheet onAdd={addApplication} />
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={<Button type="button" size="icon-sm" variant="outline" aria-label="More options" title="More options" />}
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
            </div>
            <ImportApplicationsDialog open={importOpen} onOpenChange={setImportOpen} />
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className={selectedApplication ? "grid grid-cols-1 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]" : ""}>
          <div className="min-w-0">
            <div>
              <table className="w-full table-fixed text-left text-sm">
                <caption className="sr-only">
                  Job applications with their company, role, applied date, stage, next step, and last activity.
                </caption>
                <thead className="bg-muted/50 text-xs text-muted-foreground">
                  <tr className="border-b border-border">
                    <th scope="col" className={cn("w-[26%] truncate px-2 py-2 font-medium sm:px-3", showDetailColumns && "xl:w-[17%]")}>Company</th>
                    <th scope="col" className={cn("w-[36%] truncate px-2 py-2 font-medium sm:px-3", showDetailColumns && "xl:w-[22%]")}>Role</th>
                    <SortableHeader
                      sortKey="appliedDate"
                      label="Applied date"
                      sort={sort}
                      onSort={toggleSort}
                      className={cn("w-[17%]", showDetailColumns && "xl:w-[13%]")}
                    />
                    <th scope="col" className={cn("w-[21%] truncate px-2 py-2 font-medium sm:px-3", showDetailColumns && "xl:w-[15%]")}>Stage</th>
                    {showDetailColumns && (
                      <>
                        <SortableHeader sortKey="nextStep" label="Next step" sort={sort} onSort={toggleSort} className="hidden xl:table-cell xl:w-[21%]" />
                        <SortableHeader sortKey="lastActivity" label="Last activity" sort={sort} onSort={toggleSort} className="hidden xl:table-cell xl:w-[12%]" />
                      </>
                    )}
                    <th scope="col" className="w-10 px-1 py-2"><span className="sr-only">Actions</span></th>
                  </tr>
                  <tr className="border-b border-border">
                    <th scope="col" className="px-2 py-2 align-middle sm:px-3">
                      <label className="sr-only" htmlFor="filter-company">Filter by company</label>
                      <input
                        id="filter-company"
                        type="search"
                        value={filters.company}
                        onChange={(event) => setFilters((current) => ({ ...current, company: event.target.value }))}
                        placeholder="Filter company"
                        className="h-7 w-full min-w-0 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </th>
                    <th scope="col" className="px-2 py-2 align-middle sm:px-3">
                      <label className="sr-only" htmlFor="filter-role">Filter by role</label>
                      <input
                        id="filter-role"
                        type="search"
                        value={filters.role}
                        onChange={(event) => setFilters((current) => ({ ...current, role: event.target.value }))}
                        placeholder="Filter role"
                        className="h-7 w-full min-w-0 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </th>
                    <th scope="col" className="px-2 py-2 align-middle sm:px-3">
                      <label className="sr-only" htmlFor="filter-applied-date">Filter by applied date</label>
                      <input
                        id="filter-applied-date"
                        type="search"
                        value={filters.appliedDate}
                        onChange={(event) => setFilters((current) => ({ ...current, appliedDate: event.target.value }))}
                        placeholder="Filter date"
                        className="h-7 w-full min-w-0 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </th>
                    <th scope="col" className="px-2 py-2 align-middle sm:px-3">
                      <Popover>
                        <PopoverTrigger
                          render={
                            <Button
                              variant="outline"
                              size="sm"
                              aria-label={`Filter by stage${filters.stage.length > 0 ? `: ${filters.stage.map((stage) => statusLabel(stage as ApplicationStatus)).join(", ")}` : ""}`}
                              className="w-full min-w-0 shrink justify-between overflow-hidden rounded-md px-2 text-xs font-normal"
                            />
                          }
                        >
                          <span className="truncate">
                            {filters.stage.length === 0
                              ? "All stages"
                              : filters.stage.length === 1
                                ? statusLabel(filters.stage[0] as ApplicationStatus)
                                : `${filters.stage.length} stages`}
                          </span>
                          <ChevronDown data-icon="inline-end" aria-hidden="true" />
                        </PopoverTrigger>
                        <PopoverContent align="start" className="w-56 gap-1 p-2">
                          <div className="flex items-center justify-between px-2 pb-1">
                            <span className="text-xs font-medium text-muted-foreground">Filter stages</span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              disabled={filters.stage.length === 0}
                              onClick={() => setFilters((current) => ({ ...current, stage: [] }))}
                            >
                              Clear
                            </Button>
                          </div>
                          <fieldset className="flex flex-col gap-0.5">
                            <legend className="sr-only">Filter applications by stage</legend>
                            {applicationStatuses.map((status) => (
                              <label
                                key={status}
                                className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-xs text-foreground hover:bg-muted/60"
                              >
                                <Checkbox
                                  checked={filters.stage.includes(status)}
                                  onCheckedChange={(checked) =>
                                    setFilters((current) => ({
                                      ...current,
                                      stage: checked === true
                                        ? [...current.stage, status]
                                        : current.stage.filter((stage) => stage !== status),
                                    }))
                                  }
                                />
                                <span>{statusLabel(status)}</span>
                              </label>
                            ))}
                          </fieldset>
                        </PopoverContent>
                      </Popover>
                    </th>
                    {showDetailColumns && (
                      <>
                        <th scope="col" className="hidden px-2 py-2 xl:table-cell"><span className="sr-only">No filter for next step</span></th>
                        <th scope="col" className="hidden px-2 py-2 xl:table-cell"><span className="sr-only">No filter for last activity</span></th>
                      </>
                    )}
                    <th scope="col" className="px-1 py-2"><span className="sr-only">No filter</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredApplications.length > 0 ? (
                    filteredApplications.map((application) => {
                      const isSelected = application.id === selectedApplication?.id
                      const nextStep = getNextStep(application)
                      const activity = lastActivity.get(application.id)
                      const location = locations.get(application.id)
                      const locationLabel = location ? formatLocation(location) : ""

                      return (
                        <tr
                          key={application.id}
                          className={`transition-colors ${isSelected ? "bg-primary/[0.06]" : "hover:bg-muted/30"}`}
                        >
                          <td className="overflow-hidden px-2 py-2 sm:px-3">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation()
                                setSelectedId(application.id)
                              }}
                              aria-label={`Preview ${application.role} at ${application.company}`}
                              className="flex w-full min-w-0 items-center gap-2 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            >
                              <Avatar className={`size-6 shrink-0 rounded-full border-0 after:hidden bg-background`}>
                                {application.logo && (
                                  <AvatarImage
                                    src={logoSrc(application.logo)}
                                    alt={`${application.company} logo`}
                                    className="rounded-full object-contain"
                                  />
                                )}
                                <AvatarFallback style={avatarTint(application.company)} className="rounded-full text-[10px] font-medium">
                                  {application.initials}
                                </AvatarFallback>
                              </Avatar>
                              <span className="flex min-w-0 flex-col">
                                <span title={application.company} className="block min-w-0 truncate text-xs font-medium text-foreground">
                                  {parseCompanyListing(application.company).name}
                                </span>
                                {locationLabel && (
                                  <span title={locationLabel} className="block min-w-0 truncate text-[11px] text-muted-foreground">
                                    {locationLabel}
                                  </span>
                                )}
                              </span>
                            </button>
                          </td>
                          <td className="overflow-hidden px-2 py-2 sm:px-3">
                            <Link
                              href={`/applications/${encodeURIComponent(application.id)}`}
                              aria-label={`Open ${application.role} at ${application.company}`}
                              className="group inline-flex max-w-full items-center gap-1 rounded-sm text-left text-xs font-medium text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            >
                              <span title={application.role} className="truncate underline-offset-4 group-hover:underline">{application.role}</span>
                              <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
                            </Link>
                            {application.postingClosed && application.status === "Interested" && (
                              <p className="truncate text-[11px] text-muted-foreground">No longer accepting applications</p>
                            )}
                          </td>
                          <td className="overflow-hidden px-1 py-2 sm:px-2">
                            <AppliedDatePicker
                              value={application.appliedDate}
                              company={application.company}
                              role={application.role}
                              onChange={(appliedDate) => updateApplicationAppliedDate(application.id, appliedDate)}
                            />
                          </td>
                          <td className="overflow-hidden px-2 py-2 sm:px-3">
                            <ApplicationStatusControl application={application} onStatusChange={handleStatusChange} />
                          </td>
                          {showDetailColumns && (
                            <>
                              <td className="hidden overflow-hidden px-2 py-2 xl:table-cell sm:px-3">
                                {nextStep ? (
                                  <>
                                    <p title={nextStep.text} className="truncate text-xs text-foreground">{nextStep.text}</p>
                                    {nextStep.dueLabel && (
                                      <p className={cn("mt-0.5 truncate text-[11px]", nextStep.isOverdue ? "text-destructive" : "text-muted-foreground")}>
                                        {nextStep.dueLabel}
                                      </p>
                                    )}
                                  </>
                                ) : (
                                  <span className="text-xs text-muted-foreground">—</span>
                                )}
                              </td>
                              <td className="hidden overflow-hidden px-2 py-2 xl:table-cell sm:px-3">
                                {activity ? (
                                  <time dateTime={activity} title={formatFullDate(activity)} className="block truncate text-xs text-muted-foreground">
                                    {formatDaysAgo(activity)}
                                  </time>
                                ) : (
                                  <span className="text-xs text-muted-foreground">—</span>
                                )}
                              </td>
                            </>
                          )}
                          <td className="px-1 py-1.5 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                render={
                                  <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    aria-label={`Actions for ${application.role} at ${application.company}`}
                                    className="text-muted-foreground"
                                  />
                                }
                              >
                                <Ellipsis aria-hidden="true" />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent className="min-w-36">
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
                          </td>
                        </tr>
                      )
                    })
                  ) : (
                    <tr>
                      <td colSpan={showDetailColumns ? 7 : 5} className="px-3 py-10 text-center text-xs text-muted-foreground">
                        <p role="status">
                          {hasActiveFilters ? "No applications match these filters." : "No roles in your tracker yet. Add an application to get started."}
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2 text-xs text-muted-foreground">
              <p>Showing {filteredApplications.length} of {applicationRows.length} applications</p>
              <LogoAttribution />
            </div>
          </div>
          {selectedApplication && (
            <ApplicationPreviewPanel
              key={selectedApplication.id}
              application={selectedApplication}
              onClose={() => setSelectedId(null)}
              onEdit={() => setEditingId(selectedApplication.id)}
              onDelete={() => setDeletingId(selectedApplication.id)}
            />
          )}
          <EditApplicationSheet application={editingApplication} onOpenChange={(open) => !open && setEditingId(null)} />
          <DeleteApplicationDialog
            application={deletingApplication}
            onOpenChange={(open) => !open && setDeletingId(null)}
            onDeleted={(id) => {
              if (id === selectedId) setSelectedId(null)
            }}
          />
        </div>
      </CardContent>
    </Card>
  )
}
