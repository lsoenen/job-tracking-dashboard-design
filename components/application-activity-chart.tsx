"use client"

import { useMemo } from "react"
import { Bar, BarChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts"

import { useApplications } from "@/components/applications-provider"
import { getWeeklyActivity } from "@/lib/dashboard-metrics"

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

// Neutral for what you sent, blue for replies: purple stays reserved for actions
const chartConfig = {
  applications: { label: "Applications sent", color: "color-mix(in oklab, var(--foreground) 72%, transparent)" },
  responses: { label: "Replies", color: "var(--status-interviewing)" },
} satisfies ChartConfig

/** Applications sent and replies received per week, against the weekly goal */
export function ApplicationActivityChart({ weeks = 4, goal = 0 }: { weeks?: number; goal?: number }) {
  const { applications, statusEvents } = useApplications()
  const activity = useMemo(() => getWeeklyActivity(applications, statusEvents, weeks), [applications, statusEvents, weeks])
  const isEmpty = activity.every((week) => week.applications === 0 && week.responses === 0)
  const metGoal = goal > 0 ? activity.filter((week) => week.applications >= goal).length : 0
  const peak = activity.reduce((best, week) => (week.responses > best.responses ? week : best), activity[0])
  const yMax = Math.max(goal, ...activity.map((week) => Math.max(week.applications, week.responses)), 4)

  const summary = isEmpty
    ? `Bars appear as you apply.${goal > 0 ? ` The dashed line is your weekly goal of ${goal}; change it in Account.` : ""}`
    : [
        goal > 0 ? `${metGoal} of the last ${activity.length} weeks met your goal of ${goal}.` : null,
        peak && peak.responses > 0 ? `Replies peaked the week of ${peak.week}.` : null,
      ].filter(Boolean).join(" ")

  return (
    <div>
      <ChartContainer config={chartConfig} className="aspect-auto h-[220px] w-full" aria-label={summary}>
        <BarChart accessibilityLayer data={activity} margin={{ top: 12, right: 4, left: -18, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.7} />
          <XAxis dataKey="week" axisLine={false} tickLine={false} tickMargin={10} tick={{ fontSize: 11 }} interval="preserveStartEnd" />
          <YAxis axisLine={false} tickLine={false} tickMargin={8} tick={{ fontSize: 11 }} allowDecimals={false} domain={[0, Math.ceil(yMax * 1.15)]} />
          <ChartTooltip content={<ChartTooltipContent />} cursor={false} />
          {goal > 0 && (
            <ReferenceLine
              y={goal}
              stroke="var(--foreground)"
              strokeOpacity={0.55}
              strokeDasharray="5 4"
              ifOverflow="extendDomain"
              label={{ value: `Goal ${goal}`, position: "insideTopLeft", fontSize: 11, fill: "var(--muted-foreground)" }}
            />
          )}
          <Bar dataKey="applications" fill="var(--color-applications)" radius={[4, 4, 0, 0]} maxBarSize={26} />
          <Bar dataKey="responses" fill="var(--color-responses)" radius={[4, 4, 0, 0]} maxBarSize={26} />
        </BarChart>
      </ChartContainer>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground" aria-hidden="true">
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-sm" style={{ background: chartConfig.applications.color }} />
          Applications sent
        </span>
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-sm bg-status-interviewing" />
          Replies
        </span>
        {goal > 0 && (
          <span className="flex items-center gap-2">
            <span className="w-3.5 border-t-[1.5px] border-dashed border-foreground/55" />
            Weekly goal
          </span>
        )}
      </div>
      {summary && <p className="mt-2 text-xs text-muted-foreground">{summary}</p>}
    </div>
  )
}
