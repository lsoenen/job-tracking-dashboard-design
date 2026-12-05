"use client"

import { useEffect, useState } from "react"
import { CalendarDays } from "lucide-react"

import { AddApplicationSheet } from "@/components/add-application-sheet"
import { ApplicationActivityChart } from "@/components/application-activity-chart"
import { useApplications } from "@/components/applications-provider"
import { LogoAttribution } from "@/components/company-avatar"
import { InterviewsCard } from "@/components/dashboard/interviews-card"
import { KpiStrip } from "@/components/dashboard/kpi-strip"
import { PipelineCard } from "@/components/dashboard/pipeline-card"
import { DashboardSidebar } from "@/components/dashboard-sidebar"
import { useJobProfile } from "@/components/job-profile-provider"
import { NextStepsCard } from "@/components/next-steps/next-steps-card"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card"
import {
  dashboardRanges,
  getApplicationMetrics,
  getAppliedThisWeek,
  getPreviousPeriodMetrics,
  weeksForRange,
  type DashboardRange,
} from "@/lib/dashboard-metrics"

/**
 * The home page, ordered by the questions a job seeker asks: what to do now (Next steps),
 * where things stand (pipeline, interviews), and whether it's working (stats, activity).
 */
export function JobSearchDashboard() {
  const { applications, statusEvents, addApplication } = useApplications()
  const { profile } = useJobProfile()
  const [range, setRange] = useState<DashboardRange>("all")
  const appliedThisWeek = getAppliedThisWeek(applications)
  const goal = profile.weeklyApplicationGoal
  const firstName = profile.fullName.trim().split(/\s+/)[0]
  const stats = getApplicationMetrics(applications, statusEvents, range)
  const previous = getPreviousPeriodMetrics(applications, statusEvents, range)
  const savedCount = applications.filter((application) => application.status === "Interested").length
  const rangeLabel = dashboardRanges.find((item) => item.id === range)?.label ?? "All time"
  const weeks = weeksForRange(range)

  // Remember the chosen range on this device
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("dashboard-range")
      if (dashboardRanges.some((item) => item.id === saved)) setRange(saved as DashboardRange)
    } catch {}
  }, [])

  function chooseRange(next: DashboardRange) {
    setRange(next)
    try {
      window.localStorage.setItem("dashboard-range", next)
    } catch {}
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <DashboardSidebar activePage="overview" />
      <div className="flex min-w-0 flex-1 flex-col">
        <main id="top" className="mx-auto flex w-full max-w-[1480px] flex-col gap-4 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-9">
          <section aria-labelledby="page-title" className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h1 id="page-title" className="text-[28px] font-semibold tracking-tight sm:text-[32px]">
                Welcome{firstName ? `, ${firstName}` : ""}.
              </h1>
              <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span className="tabular-nums">
                  {goal > 0 ? `${appliedThisWeek} of ${goal}` : appliedThisWeek} {appliedThisWeek === 1 && goal === 0 ? "application" : "applications"} this week
                </span>
                {goal > 0 && appliedThisWeek >= goal && (
                  <span className="rounded-full bg-success/12 px-2 py-0.5 text-xs font-medium text-success">Goal met</span>
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label="Time range for key numbers and activity" className="flex h-9 items-center gap-0.5 rounded-md border border-border bg-card p-0.5">
                <CalendarDays aria-hidden="true" className="ml-2 mr-1 size-4 text-muted-foreground" />
                {dashboardRanges.map((item) => (
                  <Button
                    key={item.id}
                    type="button"
                    size="sm"
                    variant={range === item.id ? "secondary" : "ghost"}
                    aria-pressed={range === item.id}
                    className="h-7 px-2.5 font-normal"
                    onClick={() => chooseRange(item.id)}
                  >
                    {item.id === "all" ? item.label : item.label.replace("Last ", "")}
                  </Button>
                ))}
              </div>
              <AddApplicationSheet onAdd={addApplication} triggerLabel="Add application" triggerClassName="h-9 px-3.5" />
            </div>
          </section>

          <KpiStrip stats={stats} previous={previous} range={range} appliedThisWeek={appliedThisWeek} savedCount={savedCount} />

          {/* What to do sits beside where things stand, both visible without scrolling */}
          <section aria-label="Pipeline and next steps" className="grid items-start gap-4 xl:grid-cols-2">
            <div className="order-2 xl:order-1"><PipelineCard /></div>
            <div className="order-1 xl:order-2"><NextStepsCard /></div>
          </section>

          <section aria-label="Interviews and activity" className="grid items-start gap-4 xl:grid-cols-2">
            <InterviewsCard />
            <Card className="border-border shadow-none">
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-medium tracking-tight">Applications per week</h2>
                    <CardDescription className="mt-1">
                      Sent vs replies{goal > 0 ? ", against your weekly goal" : ""}.
                    </CardDescription>
                  </div>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {range === "all" ? `Last ${weeks} weeks` : rangeLabel}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                <ApplicationActivityChart weeks={weeks} goal={goal} />
              </CardContent>
            </Card>
          </section>

          <div className="flex justify-end pt-2">
            <LogoAttribution />
          </div>
        </main>
      </div>
    </div>
  )
}
