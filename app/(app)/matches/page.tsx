import type { Metadata } from "next"

import { MatchesInbox } from "@/components/matches-inbox"
import { matchesLimit, preferencesFromProfile } from "@/lib/job-preferences"
import { inboxExclusions } from "@/lib/jobs/inbox"
import { getJobMatches } from "@/lib/jobs/matching"
import type { JobMatchResult } from "@/lib/onboarding"
import { createClient } from "@/lib/supabase/server"

export const metadata: Metadata = {
  title: "Matches | Pursuit",
  description: "Open roles from company career pages that fit what you're looking for.",
}

export default async function MatchesRoute() {
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("headline, years_experience, job_preferences")
    .eq("id", claimsData?.claims?.sub ?? "")
    .maybeSingle()
  if (profileError) console.error("Failed to load preferences for Matches:", profileError.message)

  const preferences = profile ? preferencesFromProfile(profile) : null

  let result: JobMatchResult | null = null
  let loadFailed = false
  if (preferences) {
    try {
      // Rules only: instant and free on every visit (onboarding is where Claude ranks)
      const { usage: _usage, ...matches } = await getJobMatches(supabase, preferences, { useClaude: false, limit: matchesLimit, exclude: await inboxExclusions(supabase) })
      result = matches
    } catch (error) {
      console.error("Matching failed:", error instanceof Error ? error.message : error)
      loadFailed = true
    }
  }

  return (
    <MatchesInbox
      initialPreferences={preferences}
      initialResult={result}
      loadFailed={loadFailed}
      suggestedTitle={profile?.headline ?? ""}
    />
  )
}
