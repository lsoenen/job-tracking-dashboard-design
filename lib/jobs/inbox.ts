import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"

import { roleKey, type MatchExclusions } from "@/lib/jobs/matching"

/**
 * Matches works like an inbox: jobs already in the tracker, and jobs marked "Not interested",
 * don't come back. Reads only the signed-in user's rows (row-level security).
 */
export async function inboxExclusions(supabase: SupabaseClient): Promise<MatchExclusions> {
  const [events, applications] = await Promise.all([
    supabase.from("job_events").select("job_id").eq("action", "dismissed"),
    supabase.from("applications").select("company, role, canvas_job_id"),
  ])

  // Before the job_events migration has run, nothing has been dismissed yet
  if (events.error) console.warn("Couldn't load dismissed jobs:", events.error.message)
  if (applications.error) console.error("Couldn't load tracked jobs:", applications.error.message)

  const jobIds = new Set<string>()
  const roles = new Set<string>()
  for (const row of (events.data ?? []) as { job_id: string }[]) jobIds.add(row.job_id)
  for (const row of (applications.data ?? []) as { company: string; role: string; canvas_job_id: string | null }[]) {
    if (row.canvas_job_id) jobIds.add(row.canvas_job_id)
    roles.add(roleKey(row.company, row.role))
  }
  return { jobIds, roles }
}
