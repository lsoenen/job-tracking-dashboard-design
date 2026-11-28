"use client"

import { useState } from "react"
import { ChevronDown } from "lucide-react"

import { useApplications } from "@/components/applications-provider"
import { StatusLabel } from "@/components/status-label"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { applicationStatusClassName } from "@/lib/application-helpers"
import {
  applicationStatuses,
  interviewAtFromInput,
  interviewInputValue,
  statusLabel,
  type Application,
  type ApplicationStatus,
} from "@/lib/applications"

/**
 * The stage pill: shows the current stage and opens a menu to change it. Moving an
 * application to Interviewing asks for the interview date, which then shows in Next steps.
 */
export function ApplicationStatusControl({
  application,
  onStatusChange,
  size = "sm",
}: {
  application: Application
  onStatusChange: (applicationId: string, status: ApplicationStatus) => void
  size?: "sm" | "md"
}) {
  const { updateApplication } = useApplications()
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<"stages" | "interview">("stages")
  const [interviewValue, setInterviewValue] = useState("")
  const sizeClassName = size === "md" ? "gap-1.5 px-3 py-1 text-sm" : "gap-1 px-2 py-0.5 text-[11px]"
  const inputId = `interview-at-${application.id}`

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (!next) setStep("stages")
  }

  function saveInterviewDate() {
    const interviewAt = interviewAtFromInput(interviewValue)
    if (interviewAt) void updateApplication(application.id, { interviewAt })
    handleOpenChange(false)
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={`Change stage for ${application.role} at ${application.company}. Current stage: ${statusLabel(application.status)}`}
            className={`inline-flex max-w-full min-w-0 items-center rounded-full border font-medium whitespace-nowrap transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${sizeClassName} ${applicationStatusClassName(application.status)}`}
          />
        }
      >
        <StatusLabel status={application.status} />
        <ChevronDown aria-hidden="true" className={`${size === "md" ? "size-3.5" : "size-3"} shrink-0`} />
      </PopoverTrigger>
      <PopoverContent align="start" className={step === "interview" ? "w-72 gap-3 p-3" : "w-48 gap-1 p-1"}>
        {step === "interview" ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              saveInterviewDate()
            }}
          >
            <div>
              <label htmlFor={inputId} className="text-sm font-medium">When&apos;s the interview?</label>
              <p className="mt-0.5 text-xs text-muted-foreground">It shows up in Next steps on your home page.</p>
            </div>
            <Input
              id={inputId}
              type="datetime-local"
              value={interviewValue}
              onChange={(event) => setInterviewValue(event.target.value)}
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => handleOpenChange(false)}>
                Add later
              </Button>
              <Button type="submit" size="sm" disabled={!interviewValue}>
                Save date
              </Button>
            </div>
          </form>
        ) : (
          <>
            <p className="px-2 py-1 text-xs font-medium text-muted-foreground">Change stage</p>
            <div role="group" aria-label={`Stages for ${application.role} at ${application.company}`} className="flex flex-col">
              {applicationStatuses.map((status) => (
                <Button
                  key={status}
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-pressed={application.status === status}
                  className={`w-full justify-start ${application.status === status ? "bg-muted" : ""}`}
                  onClick={() => {
                    const startsInterviewing = status === "Interviewing" && application.status !== "Interviewing"
                    onStatusChange(application.id, status)
                    if (startsInterviewing) {
                      setInterviewValue(interviewInputValue(application.interviewAt))
                      setStep("interview")
                    } else {
                      handleOpenChange(false)
                    }
                  }}
                >
                  {statusLabel(status)}
                </Button>
              ))}
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}
