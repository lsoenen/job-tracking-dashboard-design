"use client"

import { format, parseISO } from "date-fns"
import { Hourglass, Plus, X } from "lucide-react"

import { newStepDraft, type StepDraft } from "@/components/next-steps/task-store"
import { Button } from "@/components/ui/button"
import { FieldDescription } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import type { Task } from "@/lib/tasks"

/**
 * "More next steps" in the add/edit application panels. Lists the application's saved extra
 * steps (with remove) and lets the person type new ones; the panel saves them with the form.
 */
export function MoreStepsField({
  idPrefix,
  existing = [],
  removedIds = [],
  onRemoveExisting,
  drafts,
  onDraftsChange,
}: {
  idPrefix: string
  existing?: Task[]
  removedIds?: string[]
  onRemoveExisting?: (id: string) => void
  drafts: StepDraft[]
  onDraftsChange: (drafts: StepDraft[]) => void
}) {
  const kept = existing.filter((task) => !removedIds.includes(task.id))
  const update = (key: string, patch: Partial<StepDraft>) => onDraftsChange(drafts.map((draft) => (draft.key === key ? { ...draft, ...patch } : draft)))

  return (
    <div className="flex flex-col gap-2">
      {(kept.length > 0 || drafts.length > 0) && <p className="text-sm font-medium">More next steps</p>}

      {kept.length > 0 && (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
          {kept.map((task) => (
            <li key={task.id} className="flex items-center gap-2 py-2 pr-1.5 pl-3">
              {task.waiting && <Hourglass aria-label="Waiting on them" className="size-3.5 shrink-0 text-muted-foreground" />}
              <span className="min-w-0 flex-1 truncate text-sm">{task.title}</span>
              {task.dueDate && <span className="shrink-0 text-xs text-muted-foreground">{format(parseISO(task.dueDate), "MMM d")}</span>}
              {onRemoveExisting && (
                <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove ${task.title}`} onClick={() => onRemoveExisting(task.id)}>
                  <X aria-hidden="true" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {drafts.map((draft, index) => (
        <div key={draft.key} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2">
          <label className="sr-only" htmlFor={`${idPrefix}-step-${draft.key}`}>Next step {index + 2}</label>
          <Input
            id={`${idPrefix}-step-${draft.key}`}
            value={draft.title}
            onChange={(event) => update(draft.key, { title: event.target.value })}
            placeholder="e.g. Send a thank-you note"
            maxLength={300}
            autoFocus={index === drafts.length - 1 && !draft.title}
          />
          <label className="sr-only" htmlFor={`${idPrefix}-due-${draft.key}`}>Due date for next step {index + 2}</label>
          <Input
            id={`${idPrefix}-due-${draft.key}`}
            type="date"
            value={draft.dueDate}
            onChange={(event) => update(draft.key, { dueDate: event.target.value })}
            className="w-40"
          />
          <Button type="button" size="icon-sm" variant="ghost" aria-label="Remove this step" onClick={() => onDraftsChange(drafts.filter((item) => item.key !== draft.key))}>
            <X aria-hidden="true" />
          </Button>
        </div>
      ))}

      <div>
        <Button type="button" size="sm" variant="ghost" className="-ml-2" onClick={() => onDraftsChange([...drafts, newStepDraft()])}>
          <Plus data-icon="inline-start" aria-hidden="true" />
          Add another next step
        </Button>
        <FieldDescription>Every next step shows up in Next steps on your home page.</FieldDescription>
      </div>
    </div>
  )
}
