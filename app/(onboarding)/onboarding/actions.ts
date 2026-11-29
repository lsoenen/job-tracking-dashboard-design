"use server"

import { z } from "zod"

import { preferencesSchema as searchSchema, preferencesToStored } from "@/lib/job-preferences"
import { getJobMatches } from "@/lib/jobs/matching"
import { companyLogoUrl } from "@/lib/jobs/sources"
import { findCompany, type JobMatchResult } from "@/lib/onboarding"
import { createClient } from "@/lib/supabase/server"

const answersSchema = searchSchema.extend({
  savedJobIds: z.array(z.string().max(200)).max(50),
})

/** Real job matches for the answers so far (the Job matches step) */
export async function findJobMatches(input: unknown): Promise<{ result?: JobMatchResult; error?: string }> {
  const parsed = searchSchema.safeParse(input)
  if (!parsed.success) return { error: "Some answers look incomplete. Go back and check each step." }

  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  if (!claimsData?.claims?.sub) return { error: "Your session expired. Log in again to see your matches." }

  try {
    const { usage: _usage, ...result } = await getJobMatches(supabase, parsed.data)
    return { result }
  } catch (error) {
    console.error("Job matching failed:", error instanceof Error ? error.message : error)
    return { error: "We couldn't load job matches right now. Please try again in a moment." }
  }
}

/**
 * Saves everything the user answered in onboarding in one go: their role and preferences on
 * the profile, and each favorited job as an "Interested" row in the applications tracker.
 */
export async function completeOnboarding(input: unknown): Promise<{ error?: string }> {
  const parsed = answersSchema.safeParse(input)
  if (!parsed.success) return { error: "Some answers look incomplete. Go back and check each step." }
  const answers = parsed.data

  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const userId = claimsData?.claims?.sub
  if (!userId) return { error: "Your session expired. Log in again to finish setting up." }

  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      // The profile's title and experience feed role matching elsewhere in the app
      headline: answers.role.title,
      ...(answers.role.yearsExperience !== null && { years_experience: answers.role.yearsExperience }),
      job_preferences: preferencesToStored({ ...answers, companies: answers.companies.filter((id) => findCompany(id)) }),
      onboarding_completed_at: new Date().toISOString(),
    })
    .eq("id", userId)

  if (profileError) {
    console.error("Saving onboarding preferences failed:", profileError.message)
    return { error: "We couldn't save your preferences. Please try again." }
  }

  if (answers.savedJobIds.length > 0) {
    // Job details come from the jobs table, never from the browser
    const { data: jobs, error: jobsError } = await supabase
      .from("jobs")
      .select("id, company, company_domain, title, url, description")
      .in("id", answers.savedJobIds)
    if (jobsError) {
      console.error("Loading saved jobs failed:", jobsError.message)
      return { error: "Your preferences were saved, but your saved jobs couldn't be added. Please try again." }
    }

    // Finishing twice (e.g. after going back) shouldn't add the same job again
    const { data: existing } = await supabase.from("applications").select("company, role")
    const alreadyTracked = new Set((existing ?? []).map((row) => `${row.company}\n${row.role}`.toLowerCase()))

    const rows = ((jobs ?? []) as { id: string; company: string; company_domain: string | null; title: string; url: string; description: string }[])
      .filter((job) => !alreadyTracked.has(`${job.company}\n${job.title}`.toLowerCase()))
      .map((job) => ({
        company: job.company,
        role: job.title,
        logo: companyLogoUrl(job.company_domain) ?? null,
        description: job.description || null,
        source_url: job.url,
        company_url: job.company_domain ? `https://${job.company_domain}` : null,
        // Links the application to the posting, so the tracker can tell when it closes
        canvas_job_id: job.id,
        status: "Interested",
        next_step: "Apply",
      }))

    if (rows.length > 0) {
      const { error: applicationsError } = await supabase.from("applications").insert(rows)
      if (applicationsError) {
        console.error("Adding saved jobs failed:", applicationsError.message)
        return { error: "Your preferences were saved, but your saved jobs couldn't be added. Please try again." }
      }
    }
  }

  return {}
}
