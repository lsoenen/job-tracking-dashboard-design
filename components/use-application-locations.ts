"use client"

import { useEffect, useMemo, useState } from "react"

import type { Application } from "@/lib/applications"
import { detailsFromPosting, workArrangements } from "@/lib/job-details"
import { parseCompanyListing } from "@/lib/networking"
import { createClient } from "@/lib/supabase/client"

export type WorkArrangement = (typeof workArrangements)[number]
export type ApplicationLocation = { location?: string; workArrangement?: WorkArrangement }

type SavedRow = { id: string; location: string | null; work_arrangement: string | null }
type JobRow = { id: string; location: string | null; is_remote: boolean | null }

function asArrangement(value: string | null | undefined): WorkArrangement | undefined {
  return workArrangements.find((item) => item === value)
}

/**
 * Where each application's job is, by application id. Uses what's saved on the Overview tab
 * first, then the Pursuit matches listing, then a "Company — City | Board" name, then the saved
 * posting text.
 */
export function useApplicationLocations(applications: readonly Application[]) {
  const [saved, setSaved] = useState<ReadonlyMap<string, ApplicationLocation>>(new Map())
  const [jobs, setJobs] = useState<ReadonlyMap<string, JobRow>>(new Map())
  const canvasJobIds = useMemo(
    () => [...new Set(applications.flatMap((application) => (application.canvasJobId ? [application.canvasJobId] : [])))].sort(),
    [applications],
  )
  const applicationKey = applications.length

  useEffect(() => {
    let cancelled = false
    // Only the two fields, not the whole details object (which can hold a full posting)
    createClient()
      .from("applications")
      .select("id, location:details->>location, work_arrangement:details->>workArrangement")
      .then(({ data, error }: { data: SavedRow[] | null; error: { message: string } | null }) => {
        if (cancelled) return
        if (error) {
          console.error("Loading job locations failed:", error.message)
          return
        }
        setSaved(
          new Map(
            (data ?? []).map((row) => [
              row.id,
              { location: row.location?.trim() || undefined, workArrangement: asArrangement(row.work_arrangement) },
            ]),
          ),
        )
      })
    return () => {
      cancelled = true
    }
    // Reload when applications are added or removed
  }, [applicationKey])

  const canvasKey = canvasJobIds.join("|")
  useEffect(() => {
    if (canvasJobIds.length === 0) return
    let cancelled = false
    createClient()
      .from("jobs")
      .select("id, location, is_remote")
      .in("id", canvasJobIds)
      .then(({ data, error }: { data: JobRow[] | null; error: { message: string } | null }) => {
        if (cancelled) return
        if (error) {
          console.error("Loading match locations failed:", error.message)
          return
        }
        setJobs(new Map((data ?? []).map((row) => [row.id, row])))
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvasKey])

  return useMemo(() => {
    const locations = new Map<string, ApplicationLocation>()
    for (const application of applications) {
      const fromSaved = saved.get(application.id)
      const job = application.canvasJobId ? jobs.get(application.canvasJobId) : undefined
      const fromJob = job
        ? detailsFromPosting({ company: application.company, title: application.role, location: job.location ?? undefined, isRemote: job.is_remote ?? false })
        : undefined
      const fromName = parseCompanyListing(application.company).location
      const fromText = application.description
        ? detailsFromPosting({ company: application.company, title: application.role, description: application.description })
        : undefined

      const location = fromSaved?.location || fromJob?.location || fromName || fromText?.location
      const workArrangement =
        fromSaved?.workArrangement ??
        fromJob?.workArrangement ??
        (fromName && /\bremote\b/i.test(fromName) ? "Remote" : undefined) ??
        fromText?.workArrangement
      if (location || workArrangement) locations.set(application.id, { location, workArrangement })
    }
    return locations
  }, [applications, saved, jobs])
}

/** "New York, NY · Hybrid", "Remote", or "Chicago, IL" */
export function formatLocation({ location, workArrangement }: ApplicationLocation) {
  // Don't repeat "Remote" when the location already says it
  const arrangement = workArrangement && !(location && location.toLowerCase().includes(workArrangement.toLowerCase())) ? workArrangement : undefined
  return [location, arrangement].filter(Boolean).join(" · ")
}
