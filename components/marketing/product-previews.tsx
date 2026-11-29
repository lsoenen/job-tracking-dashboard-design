// Static, made-up product screens for the landing page. They use the app's own UI
// components so they look like the real thing, but hold no user data.

import { ArrowRight, BriefcaseBusiness, LayoutGrid, MessagesSquare, Search, Sparkles } from "lucide-react"

import { CompanyLogo } from "@/components/onboarding/company-logo"
import { JobMatchCard } from "@/components/onboarding/job-match-card"
import { PursuitLogo } from "@/components/pursuit-logo"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { findCompany, findJob, type JobMatch } from "@/lib/onboarding"
import { cn } from "@/lib/utils"

const pipeline = [
  { label: "Saved", count: 3, share: 17, color: "oklch(0.5 0 0)" },
  { label: "Awaiting response", count: 14, share: 78, color: "var(--muted)" },
  { label: "Interviewing", count: 1, share: 6, color: "var(--primary)" },
  { label: "Take-home", count: 0, share: 0, color: "var(--muted)" },
  { label: "Offer received", count: 0, share: 0, color: "var(--muted)" },
]

export function PipelineDonut({ className }: { className?: string }) {
  // Interviewing first so the purple slice sits at the top, like the dashboard chart
  const gradient = "conic-gradient(var(--primary) 0 6%, oklch(0.5 0 0) 6% 23%, oklch(0.9 0 0) 23% 100%)"
  return (
    <div className={cn("relative size-36 shrink-0 rounded-full", className)} style={{ background: gradient }}>
      <div className="absolute inset-6 flex flex-col items-center justify-center rounded-full bg-card">
        <span className="text-2xl font-semibold">18</span>
        <span className="text-xs text-muted-foreground">active</span>
      </div>
    </div>
  )
}

export function PipelinePreview({ className }: { className?: string }) {
  return (
    <Card className={cn("gap-6 px-6 py-6", className)}>
      <div>
        <p className="font-medium">Application pipeline</p>
        <p className="text-muted-foreground">Where your 18 active applications stand right now.</p>
      </div>
      <div className="flex flex-col items-center gap-6 sm:flex-row">
        <PipelineDonut />
        <ul className="flex w-full flex-col gap-3">
          {pipeline.map((stage) => (
            <li key={stage.label} className="flex items-center gap-3">
              <span className="size-2 rounded-full" style={{ background: stage.color === "var(--muted)" ? "oklch(0.9 0 0)" : stage.color }} />
              <span className="flex-1 font-medium">{stage.label}</span>
              <span className="text-muted-foreground tabular-nums">
                {stage.count} · {stage.share}%
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}

export function InterviewRateCard({ className }: { className?: string }) {
  return (
    <Card className={cn("gap-2 px-5 py-5", className)}>
      <div className="flex items-center justify-between gap-4">
        <p className="text-muted-foreground">Interview rate</p>
        <Badge variant="outline" className="border-success/30 bg-success/10 text-success">
          Excellent
        </Badge>
      </div>
      <p className="text-3xl font-semibold">7.9%</p>
      <p className="text-success">5 of 63 reached an interview · 1 interviewing now</p>
      <p className="text-xs text-muted-foreground">Good is typically 3–5% for cold applications</p>
    </Card>
  )
}

const kpis = [
  { label: "Total applications", value: "74", detail: "15 active · 59 in graveyard" },
  { label: "Response rate", value: "92%", detail: "58 of 63 heard back" },
  { label: "Interview rate", value: "7.9%", detail: "5 of 63 reached an interview", good: true },
  { label: "Offers received", value: "0", detail: "Your Manifest OS screen is Tuesday" },
]

const activity = [
  { week: "Nov 2", sent: 2, replies: 1 },
  { week: "Nov 9", sent: 4, replies: 3 },
  { week: "Nov 16", sent: 3, replies: 0 },
  { week: "Nov 23", sent: 12, replies: 48 },
]

/** The hero's dashboard screenshot, built from real components */
export function DashboardPreview() {
  return (
    <div className="overflow-hidden rounded-2xl bg-card text-left shadow-2xl shadow-primary/10 ring-1 ring-foreground/10">
      <div className="flex gap-1.5 border-b border-border px-4 py-3" aria-hidden="true">
        <span className="size-2.5 rounded-full bg-muted-foreground/25" />
        <span className="size-2.5 rounded-full bg-muted-foreground/25" />
        <span className="size-2.5 rounded-full bg-muted-foreground/25" />
      </div>
      <div className="flex">
        <div className="hidden w-52 shrink-0 flex-col gap-1 border-r border-border p-5 text-sm md:flex">
          <PursuitLogo className="mb-8" />
          <p className="mb-2 text-xs text-muted-foreground uppercase">Workspace</p>
          {[
            { icon: LayoutGrid, label: "Overview", active: true },
            { icon: BriefcaseBusiness, label: "Applications", count: "131" },
            { icon: MessagesSquare, label: "Interview", count: "1" },
            { icon: LayoutGrid, label: "Canvas", count: "Soon" },
          ].map(({ icon: Icon, label, active, count }) => (
            <div key={label} className={cn("flex h-8 items-center gap-2 rounded-lg px-2", active && "bg-accent")}>
              <Icon aria-hidden="true" className="size-4" />
              <span className="flex-1">{label}</span>
              {count && <span className="text-xs text-muted-foreground">{count}</span>}
            </div>
          ))}
        </div>

        <div className="min-w-0 flex-1 bg-background p-5 text-sm sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-2xl font-semibold tracking-tight">Welcome, Sarah.</p>
              <p className="mt-1 text-muted-foreground">See what&apos;s moving. Know what&apos;s next.</p>
            </div>
            <span className={buttonVariants({ size: "sm" })}>
              Review next steps <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </span>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border ring-1 ring-border lg:grid-cols-4">
            {kpis.map((kpi) => (
              <div key={kpi.label} className="bg-card p-4">
                <p className="text-xs text-muted-foreground">{kpi.label}</p>
                <p className="mt-2 text-2xl font-semibold">{kpi.value}</p>
                <p className={cn("mt-2 text-xs", kpi.good ? "text-success" : "text-muted-foreground")}>{kpi.detail}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <PipelinePreview className="rounded-xl shadow-none" />
            <Card className="gap-4 px-6 py-6">
              <div>
                <p className="font-medium">Application activity</p>
                <p className="text-muted-foreground">Applications sent and replies received · last 4 weeks</p>
              </div>
              <div className="flex h-36 items-end justify-around gap-4 border-b border-border" aria-hidden="true">
                {activity.map((week) => (
                  <div key={week.week} className="flex h-full items-end gap-1">
                    <span className="w-4 rounded-t-sm bg-muted-foreground/25" style={{ height: `${(week.sent / 50) * 100}%` }} />
                    <span className="w-4 rounded-t-sm bg-primary" style={{ height: `${Math.max(2, (week.replies / 50) * 100)}%` }} />
                  </div>
                ))}
              </div>
              <div className="flex justify-around text-xs text-muted-foreground" aria-hidden="true">
                {activity.map((week) => (
                  <span key={week.week}>{week.week}</span>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}

const trackerRows = [
  { company: "Manifest OS", domain: "", role: "Product Designer", stage: "Interviewing", next: "Recruiter screen", when: "Tue, Dec 1 · 9:30 AM" },
  { company: "Stripe", domain: "stripe.com", role: "Product Designer, Payments", stage: "Interested", next: "Apply", when: "Today" },
  { company: "JPMorgan Chase", domain: "jpmorganchase.com", role: "Senior UX Designer", stage: "Interested", next: "Tailor resume, then apply", when: "Wed, Dec 2" },
  { company: "Oscar Health", domain: "hioscar.com", role: "Product Designer, Member Exp.", stage: "Interested", next: "Apply", when: "Thu, Dec 3" },
  { company: "Databento", domain: "", role: "Senior Product Designer", stage: "Awaiting response", next: "Follow up", when: "Fri, Dec 4 · 2 weeks since applied" },
]

export function ApplicationsPreview() {
  return (
    <Card className="gap-4 px-6 py-6 shadow-xl shadow-foreground/5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-medium">Active applications</p>
          <p className="text-xs text-muted-foreground">Your next moves, ordered by date.</p>
        </div>
        <span className="flex items-center gap-1 text-xs font-medium">
          View all 18 <ArrowRight aria-hidden="true" className="size-3.5" />
        </span>
      </div>
      <div className="flex h-9 items-center gap-2 rounded-lg border border-input px-3 text-xs text-muted-foreground">
        <Search aria-hidden="true" className="size-3.5" /> Filter by company, role, or next step
      </div>
      <table className="w-full text-left text-xs">
        <thead className="bg-muted/60">
          <tr>
            <th className="rounded-l-md px-3 py-2 font-medium">Company &amp; role</th>
            <th className="px-3 py-2 font-medium">Stage</th>
            <th className="hidden rounded-r-md px-3 py-2 font-medium sm:table-cell">Next step</th>
          </tr>
        </thead>
        <tbody>
          {trackerRows.map((row) => (
            <tr key={row.company} className="border-b border-border last:border-0">
              <td className="px-3 py-3">
                <div className="flex items-center gap-3">
                  <CompanyLogo company={{ name: row.company, domain: row.domain }} className="size-8 rounded-full after:rounded-full" />
                  <div>
                    <p className="font-medium">{row.company}</p>
                    <p className="text-muted-foreground">{row.role}</p>
                  </div>
                </div>
              </td>
              <td className="px-3 py-3">
                <Badge
                  variant="outline"
                  className={cn(row.stage === "Interviewing" && "border-status-interviewing/40 bg-status-interviewing/10 text-status-interviewing-foreground")}
                >
                  {row.stage}
                </Badge>
              </td>
              <td className="hidden px-3 py-3 sm:table-cell">
                <p className="font-medium">{row.next}</p>
                <p className="text-muted-foreground">{row.when}</p>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-muted-foreground">Showing 5 of 18 in-progress applications</p>
    </Card>
  )
}

const planItems = [
  {
    title: "Prep for your Manifest OS recruiter screen",
    detail: "Rehearse your 2-minute intro and write 3 questions about the team.",
    tag: "Interview",
    when: "Tue · 9:30 AM",
    action: "Start prep",
  },
  {
    title: "Apply to Stripe, Product Designer, Payments",
    detail: "Saved from your matches. It was posted 2 days ago, so applying now gives you the best odds.",
    tag: "Apply",
    when: "Today",
    action: "Apply",
  },
  {
    title: "Reach out to a designer at Rho",
    detail: "A warm intro before you apply tends to get more replies than a cold application. We drafted a note.",
    tag: "Network",
    when: "Today",
    action: "Draft message",
  },
  {
    title: "Send 10 applications this week",
    detail: "11 of 10 sent. Goal met, so next week's target stays at 10.",
    tag: "Goal",
    when: "Done",
    done: true,
  },
]

export function PlanPreview() {
  return (
    <Card className="gap-5 px-6 py-7 shadow-xl shadow-foreground/5 sm:px-9">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-medium">Your plan this week</p>
          <p className="text-muted-foreground">Built from your goals and your numbers. Refreshes every Monday.</p>
        </div>
        <Badge variant="outline">1 of 4 done</Badge>
      </div>
      <div className="flex gap-3 rounded-lg bg-muted/70 p-4">
        <Sparkles aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
        <div>
          <p className="font-medium">Your portfolio is landing. Focus on follow-through.</p>
          <p className="mt-1 text-muted-foreground">
            Your 7.9% interview rate beats the 3–5% norm. 14 applications are waiting on replies, so this week leans on
            interviews and warm intros.
          </p>
        </div>
      </div>
      <ul className="flex flex-col">
        {planItems.map((item) => (
          <li key={item.title} className="flex gap-3 border-b border-border py-4 last:border-0">
            <Checkbox checked={Boolean(item.done)} disabled aria-label={item.title} className="mt-0.5 disabled:opacity-100" />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{item.title}</p>
              <p className="mt-1 text-muted-foreground">{item.detail}</p>
              <div className="mt-3 flex items-center gap-3">
                <Badge variant="secondary">{item.tag}</Badge>
                <span className="text-xs text-muted-foreground">{item.when}</span>
                {item.action && (
                  <span className={buttonVariants({ variant: "outline", size: "sm", className: "ml-auto" })}>{item.action}</span>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function previewMatch(id: string, isTargetCompany: boolean): JobMatch | null {
  const job = findJob(id)
  const company = job && findCompany(job.companyId)
  return job && company ? { ...job, company, isTargetCompany } : null
}

const matchPreviews = [
  { id: "stripe-payments", target: true, saved: false },
  { id: "jpmorgan-ux", target: true, saved: true },
  { id: "oscar-member", target: true, saved: true },
]

export function MatchesPreview() {
  return (
    <div className="grid gap-3">
      {matchPreviews.flatMap(({ id, target, saved }) => {
        const job = previewMatch(id, target)
        return job ? [<JobMatchCard key={id} job={job} saved={saved} className="shadow-sm" />] : []
      })}
    </div>
  )
}
