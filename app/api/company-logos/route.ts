import { NextResponse, type NextRequest } from "next/server"

import { canLookUpByName, resolveCompanyLogo } from "@/lib/company-logos"
import { NO_LOGO, NO_LOGO_CHECKED, RETRYABLE_NO_LOGO } from "@/lib/data"
import { createClient } from "@/lib/supabase/server"

export const maxDuration = 60

// Smaller batches when each row may need a name search and an AI check, to stay within maxDuration
const batchSize = 24
const concurrency = 8

/**
 * Finds logos for the signed-in user's applications that don't have one yet
 * and saves them. Optional body: { ids: string[] } to limit which applications.
 * Returns { logos: { [applicationId]: url | null }, remaining: number }.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims?.sub) return NextResponse.json({ error: "Sign in to use this feature." }, { status: 401 })

  const body = (await request.json().catch(() => ({}))) as { ids?: unknown }
  const ids = Array.isArray(body.ids) ? body.ids.filter((id): id is string => typeof id === "string").slice(0, 500) : null

  // Row-level security limits this to the user's own applications. With a company-name lookup
  // available, older misses get one more try.
  const pendingFilter = canLookUpByName
    ? ["logo.is.null", ...RETRYABLE_NO_LOGO.map((marker) => `logo.eq.${marker}`)].join(",")
    : "logo.is.null"
  let query = supabase
    .from("applications")
    .select("id, company, role, description, source_url, company_url, details")
    .or(pendingFilter)
  if (ids) query = query.in("id", ids)
  const { data: pending, error } = await query.limit(batchSize + 1)

  if (error) {
    console.error("Logo lookup failed to load applications:", error.message)
    return NextResponse.json({ error: "Couldn't load applications." }, { status: 500 })
  }

  const rows = (pending ?? []).slice(0, batchSize)
  const logos: Record<string, string | null> = {}
  const queue = [...rows]

  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      for (let row = queue.shift(); row; row = queue.shift()) {
        const details = (row.details ?? {}) as Partial<Record<"industry" | "location" | "postingText" | "companyWebsite", unknown>>
        const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : undefined)
        const logo = await resolveCompanyLogo({
          company: row.company,
          sourceUrl: row.source_url ?? undefined,
          companyUrl: row.company_url ?? text(details.companyWebsite),
          // When no link names the company's site, this tells apart companies with the same name
          context: {
            role: text(row.role),
            industry: text(details.industry),
            location: text(details.location),
            text: text(details.postingText),
            notes: text(row.description),
          },
        })
        // A miss after the name lookup is final; without the lookup, it may be retried once a key is added
        const stored = logo === NO_LOGO && canLookUpByName ? NO_LOGO_CHECKED : logo
        const { error: updateError } = await supabase.from("applications").update({ logo: stored }).eq("id", row.id).or(pendingFilter)
        if (updateError) console.error("Saving logo failed:", updateError.message)
        logos[row.id] = logo === NO_LOGO ? null : logo
      }
    }),
  )

  return NextResponse.json({ logos, remaining: Math.max(0, (pending ?? []).length - rows.length) })
}
