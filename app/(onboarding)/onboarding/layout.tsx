import { StepsFrame } from "@/components/onboarding/steps-frame"
import { createClient } from "@/lib/supabase/server"

// Reads the signed-in user's profile, so render per request
export const dynamic = "force-dynamic"

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const userId = claimsData?.claims?.sub

  const { data: profile } = userId
    ? await supabase.from("profiles").select("full_name, headline, years_experience").eq("id", userId).maybeSingle()
    : { data: null }

  const firstName = profile?.full_name?.trim().split(/\s+/)[0] ?? ""

  return (
    <StepsFrame
      firstName={firstName}
      initialRole={{
        title: profile?.headline ?? "",
        yearsExperience: profile?.years_experience ? profile.years_experience : null,
      }}
    >
      {children}
    </StepsFrame>
  )
}
