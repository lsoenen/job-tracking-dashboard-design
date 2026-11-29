import type { Metadata } from "next"

import { LandingPage } from "@/components/marketing/landing-page"

// Served at "/" for signed-out visitors (see lib/supabase/proxy.ts)
export const metadata: Metadata = {
  title: "Pursuit — Your job search, with a plan",
  description: "Track every application, see what's working, and know what to do next. Free forever for tracking.",
}

export default function HomePage() {
  return <LandingPage />
}
