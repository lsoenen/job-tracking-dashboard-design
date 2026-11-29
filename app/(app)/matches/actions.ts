"use server"

import { matchesLimit, preferencesFromProfile, preferencesSchema, preferencesToStored } from "@/lib/job-preferences"
import { inboxExclusions } from "@/lib/jobs/inbox"
import { getJobMatches, type MatchProfile } from "@/lib/jobs/matching"
import { findCompany, type JobMatchResult } from "@/lib/onboarding"
import { createClient } from "@/lib/supabase/server"

/** Saves edited preferences from Matches and returns the jobs that now match */
export async function saveMatchPreferences(
  input: unknown,
): Promise<{ preferences?: MatchProfile; result?: JobMatchResult; error?: string }> {
  const parsed = preferencesSchema.safeParse(input)
  if (!parsed.success) return { error: "Some preferences look incomplete. Check each section and try again." }
  const preferences = { ...parsed.data, companies: parsed.data.companies.filter((id) => findCompany(id)) }

  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const userId = claimsData?.claims?.sub
  if (!userId) return { error: "Your session expired. Log in again to save your preferences." }

  const { error } = await supabase
    .from("profiles")
    .update({
      headline: preferences.role.title,
      ...(preferences.role.yearsExperience !== null && { years_experience: preferences.role.yearsExperience }),
      job_preferences: preferencesToStored(preferences),
    })
    .eq("id", userId)
  if (error) {
    console.error("Saving match preferences failed:", error.message)
    return { error: "We couldn't save your preferences. Please try again." }
  }

  try {
    const { usage: _usage, ...result } = await getJobMatches(supabase, preferences, { useClaude: false, limit: matchesLimit, exclude: await inboxExclusions(supabase) })
    return { preferences, result }
  } catch (matchError) {
    console.error("Matching failed:", matchError instanceof Error ? matchError.message : matchError)
    return { preferences, error: "Your preferences were saved, but we couldn't load jobs right now. Refresh to try again." }
  }
}

/** How many jobs Matches shows for the signed-in user's saved preferences (for the sidebar badge) */
export async function countInboxMatches(): Promise<number | null> {
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const userId = claimsData?.claims?.sub
  if (!userId) return null

  const { data: profile } = await supabase
    .from("profiles")
    .select("headline, years_experience, job_preferences")
    .eq("id", userId)
    .maybeSingle()
  const preferences = profile ? preferencesFromProfile(profile) : null
  if (!preferences) return null

  try {
    const { matches } = await getJobMatches(supabase, preferences, { useClaude: false, limit: matchesLimit, exclude: await inboxExclusions(supabase) })
    return matches.length
  } catch (error) {
    console.error("Counting matches failed:", error instanceof Error ? error.message : error)
    return null
  }
}
