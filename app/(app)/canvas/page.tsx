import type { Metadata } from "next"

import { CanvasMatches } from "@/components/canvas-matches"
import { canvasLimit, preferencesFromProfile } from "@/lib/job-preferences"
import { getJobMatches } from "@/lib/jobs/matching"
import type { JobMatchResult } from "@/lib/onboarding"
import { createClient } from "@/lib/supabase/server"

export const metadata: Metadata = {
  title: "Canvas | Pursuit",
  description: "Open roles from company career pages that fit what you're looking for.",
}

export default async function CanvasRoute() {
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("headline, years_experience, job_preferences")
    .eq("id", claimsData?.claims?.sub ?? "")
    .maybeSingle()
  if (profileError) console.error("Failed to load preferences for Canvas:", profileError.message)

  const preferences = profile ? preferencesFromProfile(profile) : null

  let result: JobMatchResult | null = null
  let loadFailed = false
  if (preferences) {
    try {
      // Rules only: instant and free on every visit (onboarding is where Claude ranks)
      const { usage: _usage, ...matches } = await getJobMatches(supabase, preferences, { useClaude: false, limit: canvasLimit })
      result = matches
    } catch (error) {
      console.error("Canvas matching failed:", error instanceof Error ? error.message : error)
      loadFailed = true
    }
  }

  return (
    <CanvasMatches
      initialPreferences={preferences}
      initialResult={result}
      loadFailed={loadFailed}
      suggestedTitle={profile?.headline ?? ""}
    />
  )
}
