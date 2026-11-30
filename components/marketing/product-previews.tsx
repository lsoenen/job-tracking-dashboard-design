// Static, made-up product screens for the landing page. They use the app's own UI
// components so they look like the real thing, but hold no user data.

import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Inbox,
  LayoutGrid,
  MailCheck,
  MessageSquareText,
  MessagesSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  WandSparkles,
  X,
} from "lucide-react"

import { LinkedInIcon } from "@/components/networking/linkedin-icon"
import { CompanyLogo } from "@/components/onboarding/company-logo"
import { JobMatchCard } from "@/components/onboarding/job-match-card"
import { PursuitLogo } from "@/components/pursuit-logo"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { exampleMatches } from "@/lib/onboarding"
import { avatarTint } from "@/lib/avatar-tint"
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
            { icon: Inbox, label: "Matches", count: "12" },
            { icon: BriefcaseBusiness, label: "Applications", count: "131" },
            { icon: MessagesSquare, label: "Interview", count: "1" },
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
        <span className="flex shrink-0 items-center gap-1 text-xs font-medium whitespace-nowrap">
          View all 18 <ArrowRight aria-hidden="true" className="size-3.5" />
        </span>
      </div>
      <div className="flex h-9 items-center gap-2 rounded-lg border border-input px-3 text-xs text-muted-foreground">
        <Search aria-hidden="true" className="size-3.5" /> Filter by company, role, or next step
      </div>
      <table className="w-full text-left text-xs">
        <thead className="bg-muted/60">
          <tr>
            <th className="rounded-l-md px-2 py-2 font-medium sm:px-3">Company &amp; role</th>
            <th className="rounded-r-md px-2 py-2 font-medium sm:rounded-r-none sm:px-3">Stage</th>
            <th className="hidden rounded-r-md px-3 py-2 font-medium sm:table-cell">Next step</th>
          </tr>
        </thead>
        <tbody>
          {trackerRows.map((row) => (
            <tr key={row.company} className="border-b border-border last:border-0">
              <td className="px-2 py-3 sm:px-3">
                <div className="flex items-center gap-3">
                  <CompanyLogo company={{ name: row.company, domain: row.domain }} className="hidden size-8 rounded-full after:rounded-full sm:flex" />
                  <div>
                    <p className="font-medium">{row.company}</p>
                    <p className="text-muted-foreground">{row.role}</p>
                  </div>
                </div>
              </td>
              <td className="px-2 py-3 sm:px-3">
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

// ---------------------------------------------------------------------------
// Feature previews: a made-up user (Sarah Mitchell) applying to Google
// ---------------------------------------------------------------------------

const nextSteps = [
  { initials: "G", title: "Recruiter screen", meta: "Google · Tomorrow · 10:00 AM", action: "Practice", icon: MessageSquareText },
  { initials: "G", title: "Reach out to Daniel Kim", meta: "Google · Today", action: "Draft outreach", icon: Send },
  { initials: "FI", title: "Follow up with the recruiter", meta: "Figma · No reply in 9 days", action: "Follow up", icon: MailCheck },
  { initials: "LI", title: "Follow up with Maya Chen", meta: "Linear · Fri, Dec 4", action: "Draft follow-up", icon: Send },
]

/** The job page's Next step card, the dashboard's reminders, and the follow-up it schedules */
export function NextStepsPreview() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 rounded-[14px] bg-card p-5 shadow-xl shadow-primary/10 ring-[1.5px] ring-primary/35 sm:flex-row sm:items-center">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-primary/10 text-primary">
          <Send className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium tracking-wide text-primary uppercase">Next step</p>
          <p className="mt-1 text-base font-semibold">Message Daniel Kim today</p>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Daniel is likely the hiring manager. A short note puts a face to your application.
          </p>
        </div>
        <div className="flex shrink-0 gap-2 sm:flex-col sm:items-end">
          <span className={buttonVariants()}>Draft message</span>
          <span className={buttonVariants({ variant: "outline" })}>Mark as sent</span>
        </div>
      </div>

      <Card className="gap-1 px-5 py-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <p className="text-base font-semibold">Next steps</p>
          <Badge variant="outline">3 due soon</Badge>
        </div>
        <p className="mb-2 text-[13px] text-muted-foreground">Small actions. Real forward movement.</p>
        <ul className="flex flex-col">
          {nextSteps.map((step, index) => (
            <li key={step.title} className={cn("flex items-center gap-3 rounded-lg px-2 py-3", index === 0 && "bg-primary/5")}>
              <span aria-hidden="true" style={avatarTint(step.meta.split(" · ")[0])} className="grid size-7 shrink-0 place-items-center rounded-full border text-[11px] font-medium">
                {step.initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{step.title}</p>
                <p className="truncate text-xs text-muted-foreground">{step.meta}</p>
              </div>
              <span className={buttonVariants({ variant: "outline", size: "sm", className: "shrink-0 shadow-xs" })}>
                <step.icon data-icon="inline-start" aria-hidden="true" />
                {step.action}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <div className="flex items-center gap-2.5 self-center rounded-[10px] bg-foreground px-4 py-3 text-[13px] text-background shadow-lg">
        <Check aria-hidden="true" className="size-4 shrink-0" />
        <span>Daniel marked as contacted. We’ll remind you to follow up Dec 4.</span>
        <span className="font-semibold">Undo</span>
      </div>
    </div>
  )
}

function AiBadge() {
  return (
    <Badge variant="outline" className="gap-1 bg-card">
      <Sparkles aria-hidden="true" className="size-3" />
      AI-assisted
    </Badge>
  )
}

/** The cover letter and tailored resume cards from an application's Resources tab */
export function MaterialsPreview() {
  return (
    <div className="grid items-start gap-4 sm:grid-cols-2">
      <Card className="gap-4 px-5 py-5 shadow-lg shadow-foreground/5">
        <div className="flex items-center justify-between">
          <span aria-hidden="true" className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
            <WandSparkles className="size-4" />
          </span>
          <AiBadge />
        </div>
        <div>
          <p className="font-semibold">Cover letter</p>
          <p className="mt-1.5 text-xs text-muted-foreground">Written in the voice and layout of your sample letter, drawing on your resume and this posting.</p>
        </div>
        <div className="rounded-lg border border-border p-3 text-xs leading-relaxed">
          <p>Dear Google Recruiting Team,</p>
          <p className="mt-2 line-clamp-6">
            I am a product designer with 6+ years of experience building collaboration tools, writing to apply for the
            Senior Product Designer position at Google. Reading through the posting, I noticed that the team is looking for
            someone who can own complex design problems with minimal oversight, from early exploration…
          </p>
        </div>
        <div className="flex gap-2">
          <span className={buttonVariants({ size: "sm", className: "flex-1" })}>
            <Download data-icon="inline-start" aria-hidden="true" />
            Download .docx
          </span>
          <span className={buttonVariants({ variant: "outline", size: "sm" })}>
            <Copy data-icon="inline-start" aria-hidden="true" />
            Copy
          </span>
        </div>
      </Card>

      <Card className="gap-4 px-5 py-5 shadow-lg shadow-foreground/5">
        <div className="flex items-center justify-between">
          <span aria-hidden="true" className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
            <FileText className="size-4" />
          </span>
          <AiBadge />
        </div>
        <div>
          <p className="font-semibold">Tailored resume</p>
          <p className="mt-1.5 text-xs text-muted-foreground">Your own Word resume, reworded and reordered toward this posting. Same design.</p>
        </div>
        <div className="flex gap-2 rounded-lg border border-border p-3">
          <FileText aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="truncate text-xs font-medium">Sarah_Mitchell_Resume_Google_Senior_Product_Designer.docx</p>
            <p className="mt-1 text-[11px] text-muted-foreground">8 lines reworded · 1 bullet group reordered</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Emphasized end-to-end ownership, cross-functional collaboration, prototyping, and design system contributions to
          match Google’s Senior Product Designer role.
        </p>
        <span className={buttonVariants({ size: "sm" })}>
          <Download data-icon="inline-start" aria-hidden="true" />
          Download .docx
        </span>
      </Card>
    </div>
  )
}

const lookFor = [
  { group: "Start here", role: "Design Manager", why: "Likely your hiring manager", added: "Daniel" },
  { group: "Start here", role: "Product Designer", why: "Teammates know the real work and often refer" },
  { group: "Start here", role: "Design Recruiter", why: "Can tell you where your application stands" },
  { group: "Also worth knowing", role: "Product Manager", why: "Often sits on the interview panel" },
  { group: "Also worth knowing", role: "Engineering Manager", why: "The posting stresses working with engineering" },
  { group: "Also worth knowing", role: "UX Researcher", why: "The posting mentions research" },
]

/** "Who to look for" from an application's Networking tab */
export function WhoToLookForPreview() {
  return (
    <Card className="mx-auto w-full max-w-[420px] gap-4 px-5 py-5 shadow-lg shadow-foreground/5">
      <div>
        <p className="text-base font-semibold">Who to look for</p>
        <p className="mt-1 text-sm text-muted-foreground">Picked from this posting. Start with the top three.</p>
      </div>
      {["Start here", "Also worth knowing"].map((group) => (
        <div key={group}>
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{group}</p>
          <ul className="mt-1 flex flex-col divide-y divide-border">
            {lookFor
              .filter((item) => item.group === group)
              .map((item) => (
                <li key={item.role} className="flex items-center gap-2 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{item.role}</p>
                    <p className="truncate text-[13px] text-muted-foreground">{item.why}</p>
                  </div>
                  {item.added ? (
                    <span className="flex items-center gap-1 text-xs font-medium">
                      <Check aria-hidden="true" className="size-3.5 text-primary" />
                      {item.added} added
                    </span>
                  ) : (
                    <span className="flex gap-2" aria-hidden="true">
                      <span className={buttonVariants({ variant: "outline", size: "icon", className: "size-8" })}>
                        <LinkedInIcon />
                      </span>
                      <span className={buttonVariants({ variant: "outline", size: "icon", className: "size-8" })}>
                        <Plus />
                      </span>
                    </span>
                  )}
                </li>
              ))}
          </ul>
        </div>
      ))}
      <p className="text-xs text-muted-foreground">Searches open LinkedIn in your browser. Nothing is collected automatically.</p>
    </Card>
  )
}

function Chip({ label, selected = false }: { label: string; selected?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border bg-card px-3 text-[13px] font-medium",
        selected ? "border-[1.5px] border-primary" : "border-border",
      )}
    >
      {selected && <Check aria-hidden="true" className="size-3.5 text-primary" />}
      {label}
    </span>
  )
}

const draftedMessage = [
  "Hi Daniel, I just applied for the Senior Product Designer role at Google. I’ve spent 6 years designing tools that help teams work together, and that’s exactly what draws me to Google Workspace.",
  "Would you be open to a quick 20-minute chat about the team?",
  "Thanks,\nSarah",
]

/** The Draft message panel */
export function DraftMessagePreview() {
  const length = draftedMessage.join("\n\n").length
  return (
    <div className="mx-auto w-full max-w-[460px] overflow-hidden rounded-[14px] bg-card shadow-xl shadow-foreground/10 ring-1 ring-foreground/10">
      <div className="flex items-start gap-3 border-b border-border px-5 py-4">
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-muted text-[11px] font-medium text-muted-foreground">
          DK
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Message Daniel Kim</p>
          <p className="text-[13px] text-muted-foreground">Design Manager at Google · Likely hiring manager</p>
        </div>
        <X aria-hidden="true" className="size-4 text-muted-foreground" />
      </div>
      <div className="flex flex-col gap-4 px-5 py-4">
        <div>
          <p className="mb-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Send as</p>
          <div className="flex flex-wrap gap-2">
            <Chip label="Connection note" selected />
            <Chip label="LinkedIn message" />
            <Chip label="Email" />
          </div>
        </div>
        <div>
          <p className="mb-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Tone</p>
          <div className="flex flex-wrap gap-2">
            <Chip label="Warm" selected />
            <Chip label="Direct" />
            <Chip label="Brief" />
          </div>
        </div>
        <div className="rounded-[10px] border-[1.5px] border-primary px-3.5 pt-3.5 pb-3">
          <div className="flex flex-col gap-3 text-sm leading-[22px] whitespace-pre-line">
            {draftedMessage.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Sparkles aria-hidden="true" className="size-3.5" />
            <span className="flex-1">Drafted from your profile and this posting</span>
            <span className="font-medium tabular-nums">{length} / 300</span>
          </p>
        </div>
        <div className="flex flex-col gap-2 rounded-[10px] bg-muted/50 px-3.5 py-3 text-[13px]">
          <p className="font-semibold">Why this works</p>
          {["Names the exact role, so they know why you’re writing", "Connects your experience to what Google builds", "Ends with one small, easy ask"].map((reason) => (
            <p key={reason} className="flex items-start gap-2 text-muted-foreground">
              <Check aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-foreground" />
              {reason}
            </p>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-3 border-t border-border px-5 py-4">
        <p className="flex items-center gap-2 text-[13px]">
          <Checkbox checked disabled aria-label="Mark Daniel as contacted when I copy this" className="disabled:opacity-100" />
          Mark Daniel as contacted when I copy this
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <span className={buttonVariants({ variant: "ghost", size: "sm" })}>
            <RefreshCw data-icon="inline-start" aria-hidden="true" />
            Rewrite
          </span>
          <span className="flex-1" />
          <span className={buttonVariants({ variant: "outline", size: "sm" })}>Copy</span>
          <span className={buttonVariants({ size: "sm" })}>
            <ExternalLink data-icon="inline-start" aria-hidden="true" />
            Copy &amp; open LinkedIn
          </span>
        </div>
      </div>
    </div>
  )
}

const prepQuestions = [
  "Walk me through your background and what draws you to Google.",
  "Why are you looking for a new role right now?",
  "What are you hoping to find in your next team?",
]

/** Interview prep: questions for the interviewer you pick */
export function InterviewPrepPreview() {
  return (
    <div className="mx-auto flex w-full max-w-[520px] flex-col gap-4">
      <div>
        <p className="text-xs font-medium text-muted-foreground">Practice with a different interviewer</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <span className={buttonVariants({ variant: "secondary", size: "sm" })}>Recruiter</span>
          {["Hiring manager", "Team member", "Executive"].map((label) => (
            <span key={label} className={buttonVariants({ variant: "outline", size: "sm" })}>{label}</span>
          ))}
        </div>
      </div>
      <Card className="gap-3 px-5 py-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <p className="text-base font-semibold">Recruiter questions</p>
          <Badge variant="outline">6 prompts</Badge>
        </div>
        <p className="text-[13px] text-muted-foreground">Select a question to prepare an answer.</p>
        <ol className="flex flex-col">
          {prepQuestions.map((question, index) => (
            <li key={question} className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5", index === 0 && "bg-muted")}>
              <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-md bg-background text-[11px] font-medium text-muted-foreground">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="text-[13px]">{question}</span>
            </li>
          ))}
        </ol>
      </Card>
      <Card className="gap-2.5 px-5 py-5 shadow-sm">
        <Badge variant="outline">Question 1 of 6</Badge>
        <p className="text-lg leading-[26px] font-semibold">{prepQuestions[0]}</p>
        <p className="text-[13px] text-muted-foreground">They want a concise story that connects your experience to this opening.</p>
        <div className="mt-1 rounded-[10px] border border-border bg-muted/30 p-3.5">
          <p className="text-[13px] font-semibold">Points worth bringing into your answer</p>
          <ul className="mt-2 flex flex-col gap-2">
            {["Start with your current focus in product design", "One turning point that shaped how you design", "Why this role is the natural next step"].map((point) => (
              <li key={point} className="flex items-center gap-2 text-xs text-muted-foreground">
                <span aria-hidden="true" className="size-1 shrink-0 rounded-full bg-primary" />
                {point}
              </li>
            ))}
          </ul>
        </div>
      </Card>
    </div>
  )
}

export function MatchesPreview() {
  return (
    <div className="grid grid-cols-1 gap-3">
      {exampleMatches.map((job, index) => (
        <JobMatchCard key={job.id} job={job} saved={index > 0} className="shadow-sm" />
      ))}
    </div>
  )
}
