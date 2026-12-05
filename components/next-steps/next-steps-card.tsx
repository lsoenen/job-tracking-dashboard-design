"use client"

import { useState } from "react"
import { ArrowRight, CircleHelp } from "lucide-react"

import { ChecklistIllustration, IllustratedEmpty } from "@/components/empty-illustrations"
import { AllStepsSheet } from "@/components/next-steps/all-steps-sheet"
import { PastInterviewPrompt, StepList } from "@/components/next-steps/step-list"
import { useNextSteps } from "@/components/next-steps/use-next-steps"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

/** The dashboard's Next steps: what's on you, with everything else one click away in a drawer */
export function NextStepsCard() {
  const state = useNextSteps()
  const { onMe, waiting, done, pastInterviews, dueSoonCount, actions } = state
  const [sheetOpen, setSheetOpen] = useState(false)
  const openCount = onMe.length + waiting.length + pastInterviews.length
  // About four steps fit before the list scrolls
  const isScrollable = onMe.length > 4
  const summary = [
    waiting.length > 0 && `${waiting.length} waiting on them`,
    done.length > 0 && `${done.length} done this week`,
  ].filter(Boolean).join(" · ")

  return (
    <Card id="next-steps" className="border-border shadow-none">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="text-base font-medium tracking-tight">Next steps</h2>
              <Tooltip>
                <TooltipTrigger
                  aria-label="Why next steps matter"
                  className="-m-1 rounded-full p-1 text-muted-foreground/60 transition-colors hover:text-muted-foreground focus-visible:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <CircleHelp aria-hidden="true" className="size-3.5" />
                </TooltipTrigger>
                <TooltipContent side="top" align="start" className="max-w-72">
                  <p className="font-medium">Why next steps matter</p>
                  <p className="mt-1 text-muted-foreground">
                    Next steps keep the momentum going. Following up on time, prepping before each round, and checking in when it&apos;s quiet shows a hiring team you&apos;re genuinely invested.
                  </p>
                </TooltipContent>
              </Tooltip>
            </div>
            <CardDescription className="mt-1">Small actions. Real forward movement.</CardDescription>
          </div>
          {dueSoonCount > 0 && <Badge variant="outline" className="shrink-0">{dueSoonCount} due soon</Badge>}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {pastInterviews.slice(0, 1).map((past) => (
          <PastInterviewPrompt key={past.key} past={past} actions={actions} />
        ))}

        {onMe.length === 0 ? (
          <IllustratedEmpty illustration={<ChecklistIllustration />} title={waiting.length > 0 ? "Nothing on you right now" : "Nothing to do yet"}>
            {waiting.length > 0
              ? "You’re waiting to hear back on the rest. We’ll bring them back here on their check-in dates."
              : "Next steps show up when you add one to an application, plan a reach-out to a contact, or schedule an interview. Following up on time is what keeps a search moving."}
          </IllustratedEmpty>
        ) : (
          <div
            role={isScrollable ? "region" : undefined}
            aria-label={isScrollable ? `All ${onMe.length} steps on you, scrollable` : undefined}
            tabIndex={isScrollable ? 0 : undefined}
            className={isScrollable ? "-mx-2 max-h-[22rem] overflow-y-auto overscroll-contain rounded-md px-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" : undefined}
          >
            <StepList items={onMe} actions={actions} highlightFirst label="Next steps on you" />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <p className="text-xs text-muted-foreground">{summary || (openCount ? `${openCount} open` : "")}</p>
          <Button type="button" variant="link" size="sm" className="h-auto px-0 text-primary" onClick={() => setSheetOpen(true)}>
            View all{openCount ? ` ${openCount}` : ""}
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Button>
        </div>
      </CardContent>
      <AllStepsSheet open={sheetOpen} onOpenChange={setSheetOpen} state={state} />
    </Card>
  )
}
