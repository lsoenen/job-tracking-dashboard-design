"use client"

import Link from "next/link"
import { differenceInCalendarDays, format } from "date-fns"
import { CalendarClock, MessageSquareText } from "lucide-react"

import { useApplications } from "@/components/applications-provider"
import { CompanyAvatar } from "@/components/company-avatar"
import { CalendarIllustration, IllustratedEmpty } from "@/components/empty-illustrations"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card"
import { interviewStages, type Application } from "@/lib/applications"
import { interviewRoundLabels } from "@/lib/dashboard-metrics"
import { cn } from "@/lib/utils"

const roundNames = ["Recruiter", "Hiring manager", "Team", "Final"]

function nextLabel(application: Application, now: Date) {
  if (application.status === "Take-home") return { text: "Take-home in progress", urgent: false }
  const round = application.interviewStage ? interviewRoundLabels[application.interviewStage] : "Interview"
  if (!application.interviewAt) return { text: `${round} · no date set`, urgent: false }
  const at = new Date(application.interviewAt)
  const days = differenceInCalendarDays(at, now)
  const when = days === 0 ? `Today, ${format(at, "h:mm a")}` : days === 1 ? `Tomorrow, ${format(at, "h:mm a")}` : format(at, "EEE, MMM d, h:mm a")
  return { text: `${round} · ${when}`, urgent: days === 0 }
}

/** Live interview processes: which rounds are done, which is next, and when */
export function InterviewsCard() {
  const { applications } = useApplications()
  const now = new Date()
  const live = applications
    .filter((application) => application.status === "Interviewing" || application.status === "Take-home")
    .sort((a, b) => (a.interviewAt ?? "9999").localeCompare(b.interviewAt ?? "9999"))

  return (
    <Card className="border-border shadow-none">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-medium tracking-tight">Interviews in progress</h2>
            <CardDescription className="mt-1">
              {live.length ? `${live.length} live ${live.length === 1 ? "process" : "processes"}, soonest first.` : "Your live interview processes."}
            </CardDescription>
          </div>
          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">Upcoming</span>
        </div>
      </CardHeader>
      <CardContent>
        {live.length === 0 ? (
          <IllustratedEmpty illustration={<CalendarIllustration />} title="No interviews yet">
            Move an application to Interviewing and its rounds, next date and a Prep shortcut appear here.
          </IllustratedEmpty>
        ) : (
          <>
            <ul className="flex flex-col divide-y divide-border">
              {live.map((application) => {
                const current = Math.max(0, interviewStages.indexOf(application.interviewStage ?? "recruiter"))
                const next = nextLabel(application, now)
                return (
                  <li key={application.id} className="flex items-center gap-3 py-3.5">
                    <CompanyAvatar company={application.company} logo={application.logo} initials={application.initials} className="size-9 border" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">
                        <Link href={`/applications/${application.id}`} className="font-medium hover:underline">{application.company}</Link>
                        <span className="text-muted-foreground"> · {application.role}</span>
                      </p>
                      <ol className="my-2 flex items-center" aria-label={`Round ${current + 1} of ${roundNames.length}: ${roundNames[current]}`}>
                        {roundNames.map((name, i) => (
                          <li key={name} className={cn("flex items-center", i < roundNames.length - 1 && "flex-1")} title={name}>
                            <span
                              className={cn(
                                "block size-2.5 shrink-0 rounded-full border-2",
                                i < current ? "border-primary bg-primary" : i === current ? "border-primary bg-card" : "border-border bg-card",
                              )}
                            />
                            {i < roundNames.length - 1 && <span className={cn("h-0.5 flex-1", i < current ? "bg-primary" : "bg-border")} />}
                          </li>
                        ))}
                      </ol>
                      <p className={cn("flex items-center gap-1.5 text-xs", next.urgent ? "font-medium text-destructive" : "text-muted-foreground")}>
                        <CalendarClock aria-hidden="true" className="size-3.5" />
                        {next.text}
                      </p>
                    </div>
                    <Link href={`/applications/${application.id}?tab=interview`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "shrink-0")}>
                      <MessageSquareText data-icon="inline-start" aria-hidden="true" />
                      Prep
                    </Link>
                  </li>
                )
              })}
            </ul>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-primary" />Done</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full border-2 border-primary" />Next</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full border-2 border-border" />To come</span>
              <span>Recruiter → Hiring manager → Team → Final</span>
            </p>
          </>
        )}
      </CardContent>
    </Card>
  )
}
