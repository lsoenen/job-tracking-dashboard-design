"use client"

import { useState, type ReactNode } from "react"
import { format, parseISO } from "date-fns"
import { ArrowDownRight, ArrowUpRight, CircleHelp } from "lucide-react"

import { ApplicationsSheet, type SheetRow } from "@/components/dashboard/applications-sheet"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { statusLabel, type Application } from "@/lib/applications"
import { applicationStatusClassName } from "@/lib/application-helpers"
import { dashboardRanges, rateChange, responseWindowDays, type ApplicationMetrics, type DashboardRange } from "@/lib/dashboard-metrics"
import { cn } from "@/lib/utils"

type StatId = "total" | "response" | "interview" | "offers"

function ChangePill({ children, up, label }: { children: ReactNode; up: boolean; label: string }) {
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <span
      title={label}
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
        up ? "bg-success/12 text-success" : "bg-muted text-muted-foreground",
      )}
    >
      <Icon aria-hidden="true" className="size-3" />
      {children}
      <span className="sr-only">{label}</span>
    </span>
  )
}

function Help({ label, title, lines }: { label: string; title: string; lines: string[] }) {
  return (
    <Tooltip>
      <TooltipTrigger
        aria-label={`About ${label.toLowerCase()}`}
        onClick={(event) => event.stopPropagation()}
        className="-m-1 rounded-full p-1 text-muted-foreground/60 transition-colors hover:text-muted-foreground focus-visible:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <CircleHelp aria-hidden="true" className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent side="top" align="start" className="max-w-72">
        <p className="font-medium">{title}</p>
        <ul className="mt-1.5 flex flex-col gap-1 opacity-80">{lines.map((line) => <li key={line}>{line}</li>)}</ul>
      </TooltipContent>
    </Tooltip>
  )
}

const formatRate = (rate: number | null) => (rate === null ? "—" : `${rate.toFixed(rate >= 10 || rate === 0 ? 0 : 1)}%`)
const pts = (value: number) => `${Math.abs(value).toFixed(1).replace(/\.0$/, "")} ${Math.abs(value) === 1 ? "pt" : "pts"}`

/** The four headline numbers in one compact strip; fine print lives in tooltips, and each opens its list */
export function KpiStrip({
  stats,
  previous,
  range,
  appliedThisWeek,
  savedCount,
}: {
  stats: ApplicationMetrics
  previous: ApplicationMetrics | null
  range: DashboardRange
  appliedThisWeek: number
  savedCount: number
}) {
  const [open, setOpen] = useState<StatId | null>(null)
  const rangeLabel = dashboardRanges.find((item) => item.id === range)?.label ?? "All time"
  const vs = range === "all" ? "" : ` · vs prior ${rangeLabel.replace("Last ", "")}`
  const responseChange = rateChange(stats, previous, "responseRate")
  const interviewChange = rateChange(stats, previous, "interviewRate")
  const tooRecent = stats.tooRecent > 0 ? `${stats.tooRecent} sent in the last ${responseWindowDays} days are too recent to count.` : null
  const interviewRate = stats.interviewRate
  const rating = interviewRate === null ? null : interviewRate > 5 ? "Excellent" : interviewRate >= 3 ? "Good" : interviewRate >= 2 ? "Typical" : "Low"
  const notYet = `Shows once applications are ${responseWindowDays}+ days old`

  const cells: { id: StatId; label: string; value: string; sub: string; change?: ReactNode; badge?: ReactNode; help?: { title: string; lines: string[] } }[] = [
    {
      id: "total",
      label: "Total applications",
      value: String(stats.sent),
      sub: stats.sent === 0 && range === "all" ? "Add your first application" : `${stats.active} still open${range === "all" && savedCount ? ` · ${savedCount} saved` : ""}`,
      change: appliedThisWeek > 0 ? <ChangePill up label={`${appliedThisWeek} sent this week`}>{appliedThisWeek} this week</ChangePill> : undefined,
      help: { title: "Applications you’ve sent", lines: [`${stats.active} still open · ${stats.rejected} closed (not moving forward).`, "Interested roles you haven’t applied to aren’t counted."] },
    },
    {
      id: "response",
      label: "Response rate",
      value: formatRate(stats.responseRate),
      sub: stats.responseRate === null ? notYet : `${stats.responded} of ${stats.eligible} heard back${responseChange !== null ? vs : ""}`,
      change: responseChange !== null ? <ChangePill up={responseChange > 0} label={`${responseChange > 0 ? "Up" : "Down"} ${pts(responseChange)}${vs}`}>{pts(responseChange)}</ChangePill> : undefined,
      help: { title: "Responses ÷ applications old enough to count", lines: ["Any reply counts, including rejections.", ...(tooRecent ? [tooRecent] : [])] },
    },
    {
      id: "interview",
      label: "Interview rate",
      value: formatRate(interviewRate),
      sub: interviewRate === null ? notYet : `${stats.interviewed} of ${stats.eligible} interviewed${interviewChange !== null ? vs : ""}`,
      change: interviewChange !== null ? <ChangePill up={interviewChange > 0} label={`${interviewChange > 0 ? "Up" : "Down"} ${pts(interviewChange)}${vs}`}>{pts(interviewChange)}</ChangePill> : undefined,
      badge: rating ? (
        <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", interviewRate !== null && interviewRate >= 3 ? "border-success/25 bg-success/10 text-success" : "border-border bg-muted text-muted-foreground")}>{rating}</span>
      ) : undefined,
      help: {
        title: "Reached an interview ÷ applications old enough to count",
        lines: [
          `${stats.interviewed} reached an interview${stats.rejectedAfterInterview ? ` (including ${stats.rejectedAfterInterview} rejected after)` : ""} · ${stats.interviewingNow} interviewing now.`,
          "Good is typically 3–5% for cold applications; referrals usually convert higher.",
        ],
      },
    },
    { id: "offers", label: "Offers", value: String(stats.offers), sub: stats.offers ? "Congratulations" : "None yet" },
  ]

  const listFor = (id: StatId): Application[] =>
    id === "total" ? stats.lists.sent : id === "response" ? stats.lists.responded : id === "interview" ? stats.lists.interviewed : stats.lists.sent.filter((a) => a.status === "Offer")
  const row = (application: Application): SheetRow => ({
    application,
    meta: application.appliedDate ? `Applied ${format(parseISO(application.appliedDate), "MMM d, yyyy")}` : undefined,
    action: <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium", applicationStatusClassName(application.status))}>{statusLabel(application.status)}</span>,
  })
  const current = cells.find((cell) => cell.id === open)

  return (
    <section aria-label="Key numbers" className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4">
      {cells.map((cell, index) => (
        <div
          key={cell.id}
          className={cn(
            "flex min-w-0 flex-col gap-1 p-4 sm:px-5",
            index % 2 === 1 && "border-l border-border",
            index >= 2 && "border-t border-border lg:border-t-0",
            index === 2 && "lg:border-l",
          )}
        >
          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <button type="button" onClick={() => setOpen(cell.id)} className="truncate text-left hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {cell.label}
            </button>
            {cell.help && <Help label={cell.label} title={cell.help.title} lines={cell.help.lines} />}
            {cell.badge}
          </div>
          <button type="button" onClick={() => setOpen(cell.id)} aria-label={`${cell.label}: ${cell.value}. Show applications`} className="flex flex-wrap items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="text-[26px] font-medium leading-tight tracking-tight tabular-nums">{cell.value}</span>
            {cell.change}
          </button>
          <p className="truncate text-xs text-muted-foreground">{cell.sub}</p>
        </div>
      ))}
      {current && (
        <ApplicationsSheet
          open={open !== null}
          onOpenChange={(value) => !value && setOpen(null)}
          title={current.label}
          description={current.help ? current.help.title : undefined}
          headerExtra={<p className="text-2xl font-medium tabular-nums">{current.value}</p>}
          groups={[{ key: "all", rows: listFor(current.id).map(row) }]}
          emptyText="No applications behind this number yet."
        />
      )}
    </section>
  )
}
