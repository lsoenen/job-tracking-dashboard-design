"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { differenceInCalendarDays, format, parseISO } from "date-fns"
import { FileSpreadsheet, Hourglass } from "lucide-react"
import { toast } from "sonner"

import { AddApplicationSheet } from "@/components/add-application-sheet"
import { useApplications } from "@/components/applications-provider"
import { ImportApplicationsDialog } from "@/components/import-applications-dialog"
import { CompanyAvatar } from "@/components/company-avatar"
import { ApplicationsSheet, type SheetGroup } from "@/components/dashboard/applications-sheet"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card"
import { getNextStep } from "@/lib/application-activity"
import { staleApplicationsHref } from "@/lib/application-table"
import type { Application, ApplicationStatus } from "@/lib/applications"
import { getApplicationMetrics, interviewRoundLabels, minEligibleForChange, toDate } from "@/lib/dashboard-metrics"
import { cn } from "@/lib/utils"

type StageId = "interested" | "awaiting" | "interviewing" | "offer"
const stages: { id: StageId; label: string; title: string; statuses: ApplicationStatus[]; dot: string; column?: string; text?: string; description: string }[] = [
  { id: "interested", label: "Interested", title: "Interested", statuses: ["Interested"], dot: "bg-muted-foreground/40", description: "Roles you’ve saved but haven’t applied to yet." },
  { id: "awaiting", label: "Awaiting", title: "Awaiting response", statuses: ["Applied"], dot: "bg-foreground/60", description: "Applications you’ve sent and haven’t heard back on. Stalest first." },
  {
    id: "interviewing", label: "Interviewing", title: "Interviewing", statuses: ["Interviewing", "Take-home"], dot: "bg-status-interviewing",
    column: "border-status-interviewing/40 bg-status-interviewing/10", text: "text-status-interviewing-foreground",
    description: "Live interview processes, including take-homes. Soonest first.",
  },
  { id: "offer", label: "Offer", title: "Offers", statuses: ["Offer"], dot: "bg-status-offer", text: "text-status-offer-foreground", description: "Offers you’re holding." },
]

/** Days since an awaiting application was sent, or null without an applied date */
const daysWaiting = (application: Application, today: Date) =>
  application.appliedDate ? differenceInCalendarDays(today, toDate(application.appliedDate)) : null

const staleAfterDays = 21

const dropAdvice = [
  "Most applications get no reply. Referrals and tailored applications usually hear back more often.",
  "Replies are coming in, but few turn into interviews. Sharpen your targeting and resume before sending more.",
  "Interviews aren’t turning into offers yet. Practice in Interview prep and ask for feedback where you can.",
]

function LogoStack({ applications }: { applications: Application[] }) {
  const shown = applications.slice(0, applications.length > 3 ? 2 : 3)
  const more = applications.length - shown.length
  return (
    <div className="flex items-center -space-x-1.5">
      {shown.map((application) => (
        <CompanyAvatar key={application.id} company={application.company} logo={application.logo} initials={application.initials} className="size-7 border-2 border-card" />
      ))}
      {more > 0 && (
        <span className="relative grid size-7 place-items-center rounded-full border border-border bg-card text-[11px] font-medium text-muted-foreground">+{more}</span>
      )}
    </div>
  )
}

export function PipelineCard() {
  const { applications, statusEvents, updateApplicationStatus, addApplication } = useApplications()
  const [openStage, setOpenStage] = useState<StageId | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const isFirstRun = applications.length === 0
  const today = new Date()

  const byStage = useMemo(() => {
    const map = Object.fromEntries(stages.map((stage) => [stage.id, [] as Application[]])) as Record<StageId, Application[]>
    for (const application of applications) {
      const stage = stages.find((item) => item.statuses.includes(application.status))
      if (stage) map[stage.id].push(application)
    }
    return map
  }, [applications])
  const activeCount = byStage.awaiting.length + byStage.interviewing.length + byStage.offer.length

  // Waiting time for "Awaiting response"
  const buckets = useMemo(() => {
    const result = { fresh: [] as Application[], middle: [] as Application[], stale: [] as Application[], undated: [] as Application[] }
    for (const application of byStage.awaiting) {
      const days = daysWaiting(application, today)
      if (days === null) result.undated.push(application)
      else if (days >= staleAfterDays) result.stale.push(application)
      else if (days >= 7) result.middle.push(application)
      else result.fresh.push(application)
    }
    const oldestFirst = (a: Application, b: Application) => (a.appliedDate ?? "").localeCompare(b.appliedDate ?? "")
    Object.values(result).forEach((list) => list.sort(oldestFirst))
    return result
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [byStage.awaiting])
  const dated = buckets.fresh.length + buckets.middle.length + buckets.stale.length

  // All-time funnel, over applications old enough to have heard back
  const funnel = useMemo(() => {
    const all = getApplicationMetrics(applications, statusEvents, "all")
    const offers = all.lists.interviewed.filter((application) => application.status === "Offer").length
    const steps = [all.eligible, all.responded, all.interviewed, offers]
    const rates = [1, 2, 3].map((i) => (steps[i - 1] > 0 ? steps[i] / steps[i - 1] : null))
    let biggest: number | null = null
    if (all.eligible >= minEligibleForChange) {
      rates.forEach((rate, i) => {
        if (rate === null || steps[i] < 5) return
        if (biggest === null || rate < (rates[biggest] ?? 1)) biggest = i
      })
    }
    return { steps, rates, biggest: biggest as number | null, enough: all.eligible >= minEligibleForChange }
  }, [applications, statusEvents])

  function markApplied(application: Application) {
    updateApplicationStatus(application.id, "Applied")
    toast.success("Marked as applied", { description: application.company, action: { label: "Undo", onClick: () => updateApplicationStatus(application.id, "Interested") } })
  }
  function closeStale() {
    const ids = buckets.stale.map((application) => application.id)
    ids.forEach((id) => updateApplicationStatus(id, "Not moving forward"))
    toast.success(`Closed ${ids.length} ${ids.length === 1 ? "application" : "applications"}`, {
      description: "Marked as not moving forward.",
      action: { label: "Undo", onClick: () => ids.forEach((id) => updateApplicationStatus(id, "Applied")) },
    })
  }

  function groupsFor(stage: StageId): SheetGroup[] {
    if (stage === "interested") {
      const rows = [...byStage.interested].sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999")).map((application) => {
        const next = getNextStep(application)
        return {
          application,
          meta: next ? <span className={next.isOverdue ? "text-destructive" : undefined}>{next.text}{next.dueLabel ? ` · ${next.dueLabel}` : ""}</span> : "No next step yet",
          action: <Button type="button" size="sm" variant="outline" onClick={() => markApplied(application)}>Mark applied</Button>,
        }
      })
      return [{ key: "all", rows }]
    }
    if (stage === "awaiting") {
      const row = (application: Application, followUp: boolean) => {
        const days = daysWaiting(application, today)
        const applied = application.appliedDate ? format(parseISO(application.appliedDate), "MMM d") : null
        return {
          application,
          meta: applied ? `Applied ${applied} · ${days} ${days === 1 ? "day" : "days"}${followUp ? ", no reply" : " · too early to follow up"}` : "No applied date",
          action: followUp ? <Link href={`/applications/${application.id}?tab=networking`} className={buttonVariants({ variant: "outline", size: "sm" })}>Follow up</Link> : undefined,
        }
      }
      return [
        {
          key: "stale", label: "3+ weeks", tone: "warning", note: "Usually means no reply is coming. Follow up once, or close them to keep your pipeline honest.",
          headerAction: <Button type="button" size="sm" variant="outline" onClick={closeStale}>Close all {buckets.stale.length}</Button>,
          rows: buckets.stale.map((application) => row(application, true)),
        },
        { key: "middle", label: "1–3 weeks", rows: buckets.middle.map((application) => row(application, true)) },
        { key: "fresh", label: "Under 1 week", rows: buckets.fresh.map((application) => row(application, false)) },
        { key: "undated", label: "No applied date", rows: buckets.undated.map((application) => row(application, true)) },
      ]
    }
    if (stage === "interviewing") {
      const rows = [...byStage.interviewing].sort((a, b) => (a.interviewAt ?? "9999").localeCompare(b.interviewAt ?? "9999")).map((application) => ({
        application,
        meta: application.status === "Take-home"
          ? "Take-home"
          : `${application.interviewStage ? interviewRoundLabels[application.interviewStage] : "Interview"}${application.interviewAt ? ` · ${format(new Date(application.interviewAt), "EEE, MMM d · h:mm a")}` : " · no date set"}`,
        action: <Link href={`/applications/${application.id}?tab=interview`} className={buttonVariants({ variant: "outline", size: "sm" })}>Prep</Link>,
      }))
      return [{ key: "all", rows }]
    }
    return [{ key: "all", rows: byStage.offer.map((application) => ({ application, meta: "Offer" })) }]
  }

  const current = stages.find((stage) => stage.id === openStage)

  return (
    <Card id="insights" className="border-border shadow-none">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-medium tracking-tight">Application pipeline</h2>
            <CardDescription className="mt-1">
              {activeCount} active {activeCount === 1 ? "application" : "applications"}
              {byStage.interested.length ? `, plus ${byStage.interested.length} you’re interested in` : ""}.
            </CardDescription>
          </div>
          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">Right now</span>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-4 gap-2">
          {stages.map((stage) => {
            const list = byStage[stage.id]
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setOpenStage(stage.id)}
                aria-label={`${stage.title}: ${list.length}. Show applications`}
                className={cn(
                  "flex min-w-0 flex-col items-start gap-2 rounded-xl border border-border bg-card p-2.5 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-3",
                  stage.column,
                )}
              >
                <span className={cn("flex items-center gap-1.5 text-xs font-medium text-muted-foreground", list.length > 0 && stage.text)}>
                  <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", stage.dot)} />
                  <span className="truncate">{stage.label}</span>
                </span>
                <span className={cn("text-2xl font-semibold tabular-nums", list.length === 0 && "text-muted-foreground")}>{list.length}</span>
                {list.length > 0 ? <LogoStack applications={list} /> : <span className="text-xs text-muted-foreground">None yet</span>}
              </button>
            )
          })}
        </div>

        {buckets.stale.length > 0 && (
          <div className="flex items-center gap-3 rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-3">
            <Hourglass aria-hidden="true" className="size-4 shrink-0 text-warning" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-warning">
                {buckets.stale.length} of {byStage.awaiting.length} haven’t replied in 3+ weeks
              </p>
              <div aria-hidden="true" className="mt-2 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
                {buckets.fresh.length > 0 && <span className="rounded-full bg-muted-foreground/25" style={{ flexGrow: buckets.fresh.length }} />}
                {buckets.middle.length > 0 && <span className="rounded-full bg-muted-foreground/50" style={{ flexGrow: buckets.middle.length }} />}
                <span className="rounded-full bg-warning" style={{ flexGrow: buckets.stale.length }} />
              </div>
              <p className="mt-1.5 text-[11px] text-warning/90">
                Under 1 wk · {buckets.fresh.length} &nbsp; 1–3 wks · {buckets.middle.length} &nbsp; 3+ wks · {buckets.stale.length}
                {dated < byStage.awaiting.length ? ` · ${byStage.awaiting.length - dated} without a date` : ""}
              </p>
            </div>
            <Link href={staleApplicationsHref} className={cn(buttonVariants({ size: "sm", variant: "outline" }), "shrink-0 border-warning/40 bg-card")}>
              Review {buckets.stale.length}
            </Link>
          </div>
        )}

        {isFirstRun ? (
          <div className="rounded-xl border border-dashed border-border bg-muted/40 p-4">
            <p className="text-sm font-medium">Start with a role you’re interested in</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Save it as Interested, or add one you’ve already applied to. Stages, waiting time and your conversion funnel appear as you go.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <AddApplicationSheet onAdd={addApplication} triggerLabel="Add your first application" />
              <Button type="button" size="sm" variant="outline" onClick={() => setImportOpen(true)}>
                <FileSpreadsheet data-icon="inline-start" aria-hidden="true" />
                Import a spreadsheet
              </Button>
            </div>
            <ImportApplicationsDialog open={importOpen} onOpenChange={setImportOpen} />
          </div>
        ) : (
        <div className="border-t border-border pt-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium">How your search converts</p>
            <p className="text-xs text-muted-foreground">All time · {funnel.steps[0]} sent 2+ weeks ago</p>
          </div>
          {funnel.enough ? (
            <>
              <ol className="mt-2.5 flex items-center gap-1.5" aria-label="Conversion funnel">
                {["Applied", "Heard back", "Interviewed", "Offers"].map((label, i) => (
                  <li key={label} className="flex min-w-0 flex-1 items-center gap-1.5">
                    {i > 0 && (
                      <span className={cn("shrink-0 rounded-full px-1.5 py-0.5 text-[11px] tabular-nums", funnel.biggest === i - 1 ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground")}>
                        → {funnel.rates[i - 1] === null ? "—" : `${Math.round((funnel.rates[i - 1] ?? 0) * 100)}%`}
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="block text-base font-semibold tabular-nums">{funnel.steps[i]}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">{label}</span>
                    </span>
                  </li>
                ))}
              </ol>
              {funnel.biggest !== null && <p className="mt-2 text-xs text-muted-foreground">{dropAdvice[funnel.biggest]}</p>}
            </>
          ) : (
            <p className="mt-2 text-xs text-muted-foreground">
              Your funnel shows up once {minEligibleForChange} applications are at least 2 weeks old.
            </p>
          )}
        </div>
        )}
      </CardContent>

      {current && (
        <ApplicationsSheet
          open={openStage !== null}
          onOpenChange={(open) => !open && setOpenStage(null)}
          title={current.title}
          description={current.description}
          dot={current.dot}
          groups={groupsFor(current.id)}
        />
      )}
    </Card>
  )
}
