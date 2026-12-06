"use client"

import { useCallback } from "react"
import { toast } from "sonner"

import { useApplications } from "@/components/applications-provider"
import { notifyTasksChanged } from "@/components/next-steps/task-store"
import { getNextStep } from "@/lib/application-activity"
import type { Application } from "@/lib/applications"
import { createClient } from "@/lib/supabase/client"
import { taskToRow } from "@/lib/tasks"

/**
 * Checks off applications' main next steps, the same way the dashboard's Next steps widget does:
 * each is recorded as done (so it shows in the widget's Done list) and cleared from the
 * application, with one Undo for the lot. Returns how many were marked done.
 */
export function useCompleteNextSteps() {
  const { updateApplication } = useApplications()

  return useCallback(
    async (applications: readonly Application[]) => {
      const steps = applications.flatMap((application) => {
        const title = getNextStep(application)?.text
        return title ? [{ application, title }] : []
      })
      if (steps.length === 0) return 0

      const supabase = createClient()
      const completedAt = new Date().toISOString()
      const { data, error } = await supabase
        .from("application_tasks")
        .insert(
          steps.map(({ application, title }) =>
            taskToRow({ applicationId: application.id, title, source: "next-step", status: "done", completedAt }),
          ),
        )
        .select("id")
      if (error) {
        console.error("Marking next steps done failed:", error.message)
        toast.error(steps.length === 1 ? "Couldn't mark that step done. Please try again." : "Couldn't mark those steps done. Please try again.")
        return 0
      }
      const doneIds = ((data ?? []) as { id: string }[]).map((row) => row.id)

      const previous = steps.map(({ application }) => ({
        id: application.id,
        nextStep: application.nextStep,
        dueDate: application.dueDate ?? "",
      }))
      await Promise.all(steps.map(({ application }) => updateApplication(application.id, { nextStep: "—", dueDate: "" })))
      notifyTasksChanged()

      toast.success(steps.length === 1 ? "Marked done" : `Marked ${steps.length} next steps done`, {
        description: steps.length === 1 ? steps[0].title : undefined,
        action: {
          label: "Undo",
          onClick: async () => {
            await Promise.all(previous.map(({ id, nextStep, dueDate }) => updateApplication(id, { nextStep, dueDate })))
            if (doneIds.length) await supabase.from("application_tasks").delete().in("id", doneIds)
            notifyTasksChanged()
          },
        },
      })
      return steps.length
    },
    [updateApplication],
  )
}
