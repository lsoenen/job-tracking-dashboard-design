// What someone is looking for: set in onboarding, editable on Matches. Stored as
// profiles.job_preferences (plus the profile's headline and years_experience for title and experience).

import { z } from "zod"

import type { MatchProfile } from "@/lib/jobs/matching"
import { careerLevelIds, industryIds, salaryMarket, workplaceIds } from "@/lib/onboarding"

/** How many strong matches Matches lists at most */
export const matchesLimit = 60

export const roleSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    yearsExperience: z.number().int().min(0).max(80).nullable(),
    level: z.enum(careerLevelIds),
    direction: z.enum(["grow", "change"]),
    targetRole: z.string().trim().max(120),
    // Older answers predate the location question; treat them as "anywhere in the US"
    workplace: z.enum(workplaceIds).default("anywhere"),
    city: z.string().trim().max(80).default(""),
  })
  .refine((role) => role.direction === "grow" || role.targetRole.length > 0)
  .refine((role) => role.workplace !== "near" || role.city.length > 1)

export const salarySchema = z
  .object({
    min: z.number().int().min(0).max(2_000_000),
    max: z.number().int().min(0).max(2_000_000),
    flexible: z.boolean(),
  })
  .refine((salary) => salary.max >= salary.min)

/** Everything matching needs; the shape of `MatchProfile` */
export const preferencesSchema = z.object({
  role: roleSchema,
  industries: z.array(z.enum(industryIds)).min(1).max(industryIds.length),
  companies: z.array(z.string().max(64)).max(50),
  salary: salarySchema,
})

/** The stored JSON (without title and experience, which live on the profile itself) */
export function preferencesToStored(preferences: MatchProfile) {
  const { role } = preferences
  return {
    role: {
      level: role.level,
      direction: role.direction,
      targetRole: role.direction === "change" ? role.targetRole : null,
      workplace: role.workplace,
      city: role.workplace === "near" ? role.city : null,
    },
    industries: preferences.industries,
    companies: preferences.companies,
    salary: preferences.salary,
  }
}

type StoredPreferences = {
  role?: { level?: string; direction?: string; targetRole?: string | null; workplace?: string; city?: string | null }
  industries?: unknown
  companies?: unknown
  salary?: unknown
}

/**
 * Rebuilds full preferences from a profile row. Null when they never finished onboarding
 * (or what's stored no longer makes sense), so the page can ask them instead.
 */
export function preferencesFromProfile(row: {
  headline?: string | null
  years_experience?: number | null
  job_preferences?: StoredPreferences | null
}): MatchProfile | null {
  const stored = row.job_preferences
  if (!stored?.role?.level) return null
  const level = stored.role.level
  const parsed = preferencesSchema.safeParse({
    role: {
      title: row.headline ?? "",
      yearsExperience: row.years_experience || null,
      level,
      direction: stored.role.direction ?? "grow",
      targetRole: stored.role.targetRole ?? "",
      workplace: stored.role.workplace ?? "anywhere",
      city: stored.role.city ?? "",
    },
    industries: stored.industries,
    companies: stored.companies ?? [],
    salary: stored.salary ?? salaryMarket(careerLevelIds.includes(level as never) ? (level as never) : null).suggested,
  })
  return parsed.success ? parsed.data : null
}
