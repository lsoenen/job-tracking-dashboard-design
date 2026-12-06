"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowUpRight, ExternalLink, Pencil, Trash2, X } from "lucide-react"

import { useApplications } from "@/components/applications-provider"
import { ApplicationStatusControl } from "@/components/application-status-control"
import { CompanyAvatar } from "@/components/company-avatar"
import { Input } from "@/components/ui/input"
import { Button, buttonVariants } from "@/components/ui/button"
import { safeExternalUrl } from "@/lib/application-helpers"
import { furthestStageLabels, type Application, type ApplicationStatus } from "@/lib/applications"
import { parseCompanyListing } from "@/lib/networking"
import { cn } from "cn"

/** A small keyboard key, for hints like "Esc to close" */
export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-muted px-1 font-sans text-[11px] font-medium text-muted-foreground">
      {children}
    </kbd>
  )
}

export function ApplicationPreviewPanel({
  application,
  onClose,
  onEdit,
  onDelete,
  onStatusChange,
  focusNextStep = false,
  showKeyboardHints = false,
  className,
}: {
  application: Application
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
  /** Lets the stage be changed from the preview */
  onStatusChange: (applicationId: string, status: ApplicationStatus) => void
  /** Put the cursor in the next step field (from "Add a step") */
  focusNextStep?: boolean
  /** Show the ↑ ↓ / Esc hints (the list view supports them) */
  showKeyboardHints?: boolean
  className?: string
}) {
  const jobPostingUrl = safeExternalUrl(application.sourceUrl)
  const { updateApplication } = useApplications()
  const savedNextStep = application.nextStep === "—" ? "" : application.nextStep
  const [nextStep, setNextStep] = useState(savedNextStep)
  const nextStepInput = useRef<HTMLInputElement>(null)
  const fullPageHref = `/applications/${encodeURIComponent(application.id)}`
  const company = parseCompanyListing(application.company).name || application.company

  // Pick up changes saved elsewhere (e.g. the edit panel)
  useEffect(() => setNextStep(savedNextStep), [savedNextStep])
  useEffect(() => {
    if (focusNextStep) nextStepInput.current?.focus()
  }, [focusNextStep, application.id])

  function saveNextStep() {
    if (nextStep.trim() !== savedNextStep) updateApplication(application.id, { nextStep: nextStep.trim() })
  }

  return (
    <aside
      aria-labelledby="application-preview-title"
      className={cn("flex min-w-0 flex-col bg-background", className)}
    >
      <div className="flex flex-col gap-4 border-b border-border p-5">
        <div className="flex items-start gap-3">
          <CompanyAvatar company={application.company} logo={application.logo} initials={application.initials} className="size-11 border" />
          <div className="min-w-0 flex-1">
            <h2 id="application-preview-title" className="text-lg font-semibold leading-snug tracking-tight">
              {application.role}
            </h2>
            <p className="mt-0.5 truncate text-sm text-muted-foreground">{company}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {showKeyboardHints && (
              <span className="hidden items-center lg:inline-flex" aria-hidden="true">
                <Kbd>Esc</Kbd>
              </span>
            )}
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Close application preview" title="Close (Esc)" onClick={onClose}>
              <X aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href={fullPageHref} className={buttonVariants({ size: "sm" })}>
            <ArrowUpRight data-icon="inline-start" aria-hidden="true" />
            Open full page
          </Link>
          <Button type="button" variant="outline" size="sm" onClick={onEdit}>
            <Pencil data-icon="inline-start" aria-hidden="true" />
            Edit
          </Button>
          {jobPostingUrl && (
            <a href={jobPostingUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
              <ExternalLink data-icon="inline-start" aria-hidden="true" />
              Open posting
            </a>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <div>
            <ApplicationStatusControl application={application} onStatusChange={onStatusChange} size="md" />
          </div>
          {application.status === "Not moving forward" && (
            <p className="text-xs text-muted-foreground">
              Reached: {furthestStageLabels[application.interviewStage ?? "none"].toLowerCase()}
              {!application.interviewStage && (
                <>
                  {" · "}
                  <button type="button" onClick={onEdit} className="underline underline-offset-2 hover:text-foreground">
                    Got further?
                  </button>
                </>
              )}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-6 p-5">
        <section aria-labelledby="preview-next-step-title">
          <h3 id="preview-next-step-title" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <label htmlFor="preview-next-step">Next step</label>
          </h3>
          <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_10rem]">
            <Input
              ref={nextStepInput}
              id="preview-next-step"
              value={nextStep}
              maxLength={200}
              placeholder="e.g. Follow up with recruiter"
              onChange={(event) => setNextStep(event.currentTarget.value)}
              onBlur={saveNextStep}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur()
              }}
              className="border-primary/15 bg-primary/[0.04] text-sm font-medium"
            />
            <label className="sr-only" htmlFor="preview-follow-up">Due date</label>
            <Input
              id="preview-follow-up"
              type="date"
              value={application.dueDate ?? ""}
              onChange={(event) => updateApplication(application.id, { dueDate: event.currentTarget.value })}
              className="text-sm"
            />
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground">Saves when you click away. Shows on your dashboard.</p>
        </section>

        <section aria-labelledby="preview-role-details-title">
          <h3 id="preview-role-details-title" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Role details
          </h3>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
            {application.description?.trim() || "No additional role notes have been added yet."}
          </p>
          {!jobPostingUrl && <p className="mt-3 text-xs text-muted-foreground">No job posting link added.</p>}
        </section>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={onDelete}>
            <Trash2 data-icon="inline-start" aria-hidden="true" />
            Delete application
          </Button>
          {showKeyboardHints && (
            <p className="hidden items-center gap-1.5 text-xs text-muted-foreground lg:flex">
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd>
              switch application
            </p>
          )}
        </div>
      </div>
    </aside>
  )
}
