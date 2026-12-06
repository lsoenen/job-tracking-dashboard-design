"use client"

import { useState } from "react"
import { CheckCheck, ChevronDown, ListPlus, Trash2, X } from "lucide-react"
import { toast } from "sonner"

import { useApplications } from "@/components/applications-provider"
import { useCompleteNextSteps } from "@/components/next-steps/use-complete-next-steps"
import { StatusLabel } from "@/components/status-label"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { getNextStep } from "@/lib/application-activity"
import { applicationStatuses, statusLabel, type Application, type ApplicationStatus } from "@/lib/applications"

const barButton = "h-8 rounded-lg px-2.5 text-[13px] font-medium text-background hover:bg-background/10 hover:text-background"

/** Floats under the table while rows are selected: change stage, add a step, or delete them together */
export function ApplicationsBulkBar({ selected, onClear }: { selected: Application[]; onClear: () => void }) {
  const { updateApplicationStatus, updateApplication, deleteApplication } = useApplications()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [stepOpen, setStepOpen] = useState(false)
  const [stepText, setStepText] = useState("")
  const [stepDue, setStepDue] = useState("")
  const completeNextSteps = useCompleteNextSteps()
  const count = selected.length
  const withSteps = selected.filter((application) => getNextStep(application)).length
  const noun = count === 1 ? "application" : "applications"

  function moveTo(status: ApplicationStatus) {
    const previous = selected.map((application) => [application.id, application.status] as const)
    const moving = previous.filter(([, current]) => current !== status)
    if (moving.length === 0) return
    for (const [id] of moving) updateApplicationStatus(id, status)
    toast.success(`Moved ${moving.length} to ${statusLabel(status)}`, {
      action: { label: "Undo", onClick: () => moving.forEach(([id, from]) => updateApplicationStatus(id, from)) },
    })
    onClear()
  }

  async function addStep() {
    const text = stepText.trim()
    if (!text) return
    const results = await Promise.all(
      selected.map((application) => updateApplication(application.id, { nextStep: text, ...(stepDue ? { dueDate: stepDue } : {}) })),
    )
    const saved = results.filter(Boolean).length
    if (saved > 0) toast.success(`Added “${text}” to ${saved} ${saved === 1 ? "application" : "applications"}`)
    setStepOpen(false)
    setStepText("")
    setStepDue("")
    onClear()
  }

  async function deleteAll() {
    const results = await Promise.all(selected.map((application) => deleteApplication(application.id)))
    const deleted = results.filter(Boolean).length
    if (deleted > 0) toast.success(`Deleted ${deleted} ${deleted === 1 ? "application" : "applications"}`)
    setConfirmDelete(false)
    onClear()
  }

  if (count === 0) return null

  return (
    <>
      <div
        role="toolbar"
        aria-label={`Actions for ${count} selected ${noun}`}
        className="fixed bottom-6 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-xl bg-foreground py-1.5 pr-1.5 pl-4 text-background shadow-2xl"
      >
        <p className="shrink-0 pr-2 text-[13px] font-semibold tabular-nums" aria-live="polite">{count} selected</p>
        <span aria-hidden="true" className="h-5 w-px shrink-0 bg-background/20" />

        <DropdownMenu>
          <DropdownMenuTrigger render={<Button type="button" variant="ghost" className={barButton} />}>
            Move to stage
            <ChevronDown data-icon="inline-end" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" className="min-w-48">
            {applicationStatuses.map((status) => (
              <DropdownMenuItem key={status} onClick={() => moveTo(status)}>
                <StatusLabel status={status} />
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <Button type="button" variant="ghost" className={barButton} onClick={() => moveTo("Not moving forward")}>
          Mark not moving forward
        </Button>

        {withSteps > 0 && (
          <Button
            type="button"
            variant="ghost"
            className={barButton}
            onClick={async () => {
              if (await completeNextSteps(selected)) onClear()
            }}
          >
            <CheckCheck data-icon="inline-start" aria-hidden="true" />
            Mark {withSteps === 1 ? "next step" : `${withSteps} next steps`} done
          </Button>
        )}

        <Popover open={stepOpen} onOpenChange={setStepOpen}>
          <PopoverTrigger render={<Button type="button" variant="ghost" className={barButton} />}>
            <ListPlus data-icon="inline-start" aria-hidden="true" />
            Add next step
          </PopoverTrigger>
          <PopoverContent side="top" className="w-80">
            <form
              className="flex flex-col gap-3"
              onSubmit={(event) => {
                event.preventDefault()
                void addStep()
              }}
            >
              <p className="text-sm font-medium">Next step for {count} {noun}</p>
              <label className="sr-only" htmlFor="bulk-next-step">Next step</label>
              <Input
                id="bulk-next-step"
                autoFocus
                value={stepText}
                maxLength={200}
                placeholder="e.g. Send a follow-up email"
                onChange={(event) => setStepText(event.currentTarget.value)}
              />
              <label className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                Due date (optional)
                <Input type="date" value={stepDue} onChange={(event) => setStepDue(event.currentTarget.value)} className="h-8 w-40 text-sm" />
              </label>
              <p className="text-[11px] text-muted-foreground">Replaces each application’s current next step.</p>
              <Button type="submit" size="sm" disabled={!stepText.trim()}>Add to {count}</Button>
            </form>
          </PopoverContent>
        </Popover>

        <Button type="button" variant="ghost" className={`${barButton} text-red-300 hover:text-red-200`} onClick={() => setConfirmDelete(true)}>
          <Trash2 data-icon="inline-start" aria-hidden="true" />
          Delete
        </Button>

        <span aria-hidden="true" className="h-5 w-px shrink-0 bg-background/20" />
        <Button type="button" variant="ghost" size="icon-sm" className="text-background hover:bg-background/10 hover:text-background" aria-label="Clear selection" title="Clear selection" onClick={onClear}>
          <X aria-hidden="true" />
        </Button>
      </div>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {count} {noun}?</DialogTitle>
            <DialogDescription>
              This removes them and their notes, contacts and next steps. It can’t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button type="button" variant="destructive" onClick={() => void deleteAll()}>Delete {count}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
