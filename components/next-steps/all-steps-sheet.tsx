"use client"

import { useId, useMemo, useState } from "react"
import { ChevronDown, ChevronRight, Plus } from "lucide-react"

import { DoneList, PastInterviewPrompt, StepEditor, StepList } from "@/components/next-steps/step-list"
import type { NextStepsState } from "@/components/next-steps/use-next-steps"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"

const filters = [
  { id: "all", label: "All" },
  { id: "on-me", label: "On me" },
  { id: "waiting", label: "Waiting" },
  { id: "done", label: "Done" },
] as const
type Filter = (typeof filters)[number]["id"]

const selectClass =
  "h-8 rounded-lg border border-input bg-card px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"

function Group({ title, count, children, collapsible }: { title: string; count: number; children: React.ReactNode; collapsible?: boolean }) {
  const [open, setOpen] = useState(true)
  const heading = (
    <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
      {collapsible && (open ? <ChevronDown aria-hidden="true" className="size-3.5" /> : <ChevronRight aria-hidden="true" className="size-3.5" />)}
      {title}
      <span className="font-normal">{count}</span>
    </span>
  )
  return (
    <section className="flex flex-col">
      {collapsible ? (
        <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} className="w-fit pt-4 pb-1">
          {heading}
        </button>
      ) : (
        <h3 className="pt-4 pb-1">{heading}</h3>
      )}
      {open && children}
    </section>
  )
}

/** Every next step, grouped and filterable, in a drawer from the dashboard */
export function AllStepsSheet({ open, onOpenChange, state }: { open: boolean; onOpenChange: (open: boolean) => void; state: NextStepsState }) {
  const { onMe, waiting, done, pastInterviews, applications, actions } = state
  const [filter, setFilter] = useState<Filter>("all")
  const [company, setCompany] = useState("")
  const [adding, setAdding] = useState(false)
  const [addFor, setAddFor] = useState("")
  const id = useId()

  const matches = (application: { id: string }) => !company || application.id === company
  const shownOnMe = onMe.filter((item) => matches(item.application))
  const shownWaiting = waiting.filter((item) => matches(item.application))
  const shownDone = done.filter((item) => matches(item.application))
  const shownPast = pastInterviews.filter((item) => matches(item.application))

  // Companies with any step, for the filter; any open application, for adding a step
  const companies = useMemo(() => {
    const seen = new Map<string, string>()
    for (const item of [...onMe, ...waiting, ...done, ...pastInterviews]) seen.set(item.application.id, item.application.company)
    return [...seen].sort((left, right) => left[1].localeCompare(right[1]))
  }, [onMe, waiting, done, pastInterviews])
  const openApplications = applications
    .filter((application) => application.status !== "Not moving forward")
    .sort((left, right) => left.company.localeCompare(right.company))

  const openTotal = onMe.length + waiting.length
  const applicationCount = new Set([...onMe, ...waiting].map((item) => item.application.id)).size
  const nothing = !shownOnMe.length && !shownWaiting.length && !shownDone.length && !shownPast.length

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-xl">
        <SheetHeader className="gap-3 border-b border-border p-6 pr-14">
          <div>
            <SheetTitle className="text-lg">All next steps</SheetTitle>
            <SheetDescription>
              {openTotal} open across {applicationCount} {applicationCount === 1 ? "application" : "applications"}
              {done.length ? ` · ${done.length} done this week` : ""}
            </SheetDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Show" className="flex rounded-lg bg-muted p-0.5">
              {filters.map((option) => (
                <Button
                  key={option.id}
                  type="button"
                  size="xs"
                  variant="ghost"
                  aria-pressed={filter === option.id}
                  onClick={() => setFilter(option.id)}
                  className={filter === option.id ? "bg-card shadow-xs hover:bg-card" : "text-muted-foreground"}
                >
                  {option.label}
                </Button>
              ))}
            </div>
            <span className="flex-1" />
            <label className="sr-only" htmlFor={`${id}-company`}>Company</label>
            <select id={`${id}-company`} value={company} onChange={(event) => setCompany(event.target.value)} className={selectClass}>
              <option value="">All companies</option>
              {companies.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </div>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pb-6">
          {adding && (
            <div className="pt-4">
              <StepEditor
                heading="Add a step"
                submitLabel="Add step"
                initial={{ title: "", dueDate: "", dueTime: "", waiting: false }}
                onSave={(values) => (addFor ? actions.addStep(addFor, values) : Promise.resolve(false))}
                onCancel={() => setAdding(false)}
              >
                <Field>
                  <FieldLabel htmlFor={`${id}-application`}>Application</FieldLabel>
                  <select id={`${id}-application`} value={addFor} onChange={(event) => setAddFor(event.target.value)} className={`${selectClass} h-9 w-full`} required>
                    <option value="" disabled>Choose an application</option>
                    {openApplications.map((application) => (
                      <option key={application.id} value={application.id}>{application.company} · {application.role}</option>
                    ))}
                  </select>
                </Field>
              </StepEditor>
            </div>
          )}

          {(filter === "all" || filter === "on-me") && shownPast.length > 0 && (
            <div className="flex flex-col gap-2 pt-4">
              {shownPast.map((past) => <PastInterviewPrompt key={past.key} past={past} actions={actions} />)}
            </div>
          )}
          {(filter === "all" || filter === "on-me") && shownOnMe.length > 0 && (
            <Group title="On me" count={shownOnMe.length}>
              <StepList items={shownOnMe} actions={actions} label="Steps on you" />
            </Group>
          )}
          {(filter === "all" || filter === "waiting") && shownWaiting.length > 0 && (
            <Group title="Waiting on them" count={shownWaiting.length}>
              <StepList items={shownWaiting} actions={actions} label="Steps you're waiting on" />
            </Group>
          )}
          {(filter === "all" || filter === "done") && shownDone.length > 0 && (
            <Group title="Done this week" count={shownDone.length} collapsible>
              <DoneList items={shownDone} actions={actions} />
            </Group>
          )}
          {nothing && <p className="pt-6 text-sm text-muted-foreground">Nothing here yet.</p>}
        </div>

        <SheetFooter className="flex-row items-center justify-between border-t border-border px-6 py-4">
          <p className="text-xs text-muted-foreground">Click a step to edit it, or check it off.</p>
          <Button type="button" size="sm" variant="outline" onClick={() => setAdding(true)} disabled={adding}>
            <Plus data-icon="inline-start" aria-hidden="true" />
            Add a step
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
