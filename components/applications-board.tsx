"use client"

import { useState } from "react"
import { CalendarClock, Clock } from "lucide-react"

import { CompanyAvatar } from "@/components/company-avatar"
import { StatusLabel } from "@/components/status-label"
import { formatDaysAgo, getNextStep } from "@/lib/application-activity"
import { isGoingStale } from "@/lib/application-table"
import { applicationStatusClassName } from "@/lib/application-helpers"
import type { Application, ApplicationStatus } from "@/lib/applications"
import { parseCompanyListing } from "@/lib/networking"
import { format, parseISO } from "date-fns"
import { cn } from "cn"

const cardsPerColumn = 8

/** Applications as columns by stage: drag a card to another column to change its stage */
export function ApplicationsBoard({
  applications,
  statuses,
  lastActivity,
  onStatusChange,
  onOpen,
}: {
  applications: readonly Application[]
  /** Columns to show, in pipeline order */
  statuses: readonly ApplicationStatus[]
  lastActivity: ReadonlyMap<string, string>
  onStatusChange: (applicationId: string, status: ApplicationStatus) => void
  onOpen: (applicationId: string) => void
}) {
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [overStatus, setOverStatus] = useState<ApplicationStatus | null>(null)
  const [expanded, setExpanded] = useState<ReadonlySet<ApplicationStatus>>(new Set())

  // Take-home only gets a column when something is in it
  const columns = statuses.filter(
    (status) => status !== "Take-home" || applications.some((application) => application.status === status),
  )

  return (
    <div className="overflow-x-auto p-3 sm:p-4">
      <div className="flex min-w-max gap-3">
        {columns.map((status) => {
          const items = applications.filter((application) => application.status === status)
          const shown = expanded.has(status) ? items : items.slice(0, cardsPerColumn)
          const isOver = overStatus === status && draggingId !== null
          const dimmed = status === "Not moving forward"

          return (
            <section
              key={status}
              aria-label={`${status}, ${items.length} ${items.length === 1 ? "application" : "applications"}`}
              onDragOver={(event) => {
                if (!draggingId) return
                event.preventDefault()
                event.dataTransfer.dropEffect = "move"
                if (overStatus !== status) setOverStatus(status)
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOverStatus(null)
              }}
              onDrop={(event) => {
                event.preventDefault()
                const id = event.dataTransfer.getData("text/plain") || draggingId
                const application = applications.find((item) => item.id === id)
                if (application && application.status !== status) onStatusChange(application.id, status)
                setDraggingId(null)
                setOverStatus(null)
              }}
              className={cn(
                "flex w-[272px] shrink-0 flex-col rounded-xl border border-transparent bg-muted/50 p-2 transition-colors",
                isOver && "border-primary/40 bg-primary/[0.06]",
                dimmed && !isOver && "opacity-75",
              )}
            >
              <header className="flex items-center justify-between gap-2 px-1.5 pt-1 pb-2.5">
                <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium", applicationStatusClassName(status))}>
                  <StatusLabel status={status} />
                </span>
                <span className="text-xs font-medium tabular-nums text-muted-foreground">{items.length}</span>
              </header>

              <ul className="flex min-h-24 flex-col gap-2">
                {shown.map((application) => (
                  <li key={application.id}>
                    <BoardCard
                      application={application}
                      activity={lastActivity.get(application.id)}
                      dragging={draggingId === application.id}
                      onOpen={() => onOpen(application.id)}
                      onDragStart={() => setDraggingId(application.id)}
                      onDragEnd={() => {
                        setDraggingId(null)
                        setOverStatus(null)
                      }}
                    />
                  </li>
                ))}
                {items.length === 0 && (
                  <li className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                    {draggingId ? "Drop here" : "Nothing here"}
                  </li>
                )}
              </ul>

              {items.length > cardsPerColumn && (
                <button
                  type="button"
                  onClick={() =>
                    setExpanded((current) => {
                      const next = new Set(current)
                      if (next.has(status)) next.delete(status)
                      else next.add(status)
                      return next
                    })
                  }
                  className="mt-2 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-background hover:text-foreground"
                >
                  {expanded.has(status) ? "Show fewer" : `Show ${items.length - cardsPerColumn} more`}
                </button>
              )}
            </section>
          )
        })}
      </div>
      <p className="mt-3 px-1 text-xs text-muted-foreground">Drag a card to another column to change its stage.</p>
    </div>
  )
}

function BoardCard({
  application,
  activity,
  dragging,
  onOpen,
  onDragStart,
  onDragEnd,
}: {
  application: Application
  activity?: string
  dragging: boolean
  onOpen: () => void
  onDragStart: () => void
  onDragEnd: () => void
}) {
  const nextStep = getNextStep(application)
  const stale = isGoingStale(application, activity)
  const company = parseCompanyListing(application.company).name || application.company
  const dated = application.appliedDate
    ? `${application.status === "Interested" ? "Saved" : "Applied"} ${format(parseISO(application.appliedDate), "MMM d")}`
    : null

  return (
    <button
      type="button"
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", application.id)
        event.dataTransfer.effectAllowed = "move"
        onDragStart()
      }}
      onDragEnd={onDragEnd}
      onClick={onOpen}
      aria-label={`Preview ${application.role} at ${company}`}
      className={cn(
        "flex w-full cursor-grab flex-col gap-2.5 rounded-lg border border-border bg-card p-3 text-left shadow-xs transition hover:border-foreground/20 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:cursor-grabbing",
        dragging && "opacity-40",
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <CompanyAvatar company={application.company} logo={application.logo} initials={application.initials} className="size-6" fallbackClassName="text-[10px]" />
        <span className="truncate text-[13px] font-medium text-foreground">{company}</span>
      </span>
      <span className="line-clamp-2 text-sm leading-snug font-medium text-foreground">{application.role}</span>

      {nextStep && (
        <span className="flex flex-col gap-0.5 rounded-md bg-muted/70 px-2 py-1.5">
          <span className="flex items-center gap-1.5 text-xs text-foreground">
            <CalendarClock aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{nextStep.text}</span>
          </span>
          {nextStep.dueLabel && (
            <span className={cn("pl-5 text-[11px]", nextStep.isOverdue ? "text-destructive" : "text-muted-foreground")}>
              {nextStep.dueLabel}
            </span>
          )}
        </span>
      )}

      {(dated || activity) && (
        <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          {dated}
          {dated && activity && <span aria-hidden="true">·</span>}
          {activity && (
            <span className={cn("inline-flex items-center gap-1", stale && "font-medium text-warning")}>
              {stale && <Clock aria-hidden="true" className="size-3" />}
              {formatDaysAgo(activity)}
            </span>
          )}
        </span>
      )}
    </button>
  )
}
