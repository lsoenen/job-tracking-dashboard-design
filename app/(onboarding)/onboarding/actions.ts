"use server"

import { z } from "zod"

import { careerLevelIds, companyLogo, findCompany, findJob, industryIds } from "@/lib/onboarding"
import { createClient } from "@/lib/supabase/server"

const answersSchema = z.object({
  role: z
    .object({
      title: z.string().trim().min(1).max(120),
      yearsExperience: z.number().int().min(0).max(80).nullable(),
      level: z.enum(careerLevelIds),
      direction: z.enum(["grow", "change"]),
      targetRole: z.string().trim().max(120),
    })
    .refine((role) => role.direction === "grow" || role.targetRole.length > 0),
  industries: z.array(z.enum(industryIds)).min(1).max(industryIds.length),
  companies: z.array(z.string().max(64)).max(50),
  salary: z
    .object({
      min: z.number().int().min(0).max(2_000_000),
      max: z.number().int().min(0).max(2_000_000),
      flexible: z.boolean(),
    })
    .refine((salary) => salary.max >= salary.min),
  savedJobIds: z.array(z.string().max(64)).max(50),
})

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
      job_preferences: {
        role: {
          level: answers.role.level,
          direction: answers.role.direction,
          targetRole: answers.role.direction === "change" ? answers.role.targetRole : null,
        },
        industries: answers.industries,
        companies: answers.companies.filter((id) => findCompany(id)),
        salary: answers.salary,
      },
      onboarding_completed_at: new Date().toISOString(),
    })
    .eq("id", userId)

  if (profileError) {
    console.error("Saving onboarding preferences failed:", profileError.message)
    return { error: "We couldn't save your preferences. Please try again." }
  }

  // Job details come from our own list, never from the browser
  const savedJobs = answers.savedJobIds.flatMap((id) => {
    const job = findJob(id)
    const company = job && findCompany(job.companyId)
    return job && company ? [{ job, company }] : []
  })

  if (savedJobs.length > 0) {
    // Finishing twice (e.g. after going back) shouldn't add the same job again
    const { data: existing } = await supabase.from("applications").select("company, role")
    const alreadyTracked = new Set((existing ?? []).map((row) => `${row.company}\n${row.role}`.toLowerCase()))

    const rows = savedJobs
      .filter(({ job, company }) => !alreadyTracked.has(`${company.name}\n${job.title}`.toLowerCase()))
      .map(({ job, company }) => ({
        company: company.name,
        role: job.title,
        logo: companyLogo(company) ?? null,
        company_url: `https://${company.domain}`,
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
