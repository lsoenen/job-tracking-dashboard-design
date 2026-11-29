import type { Metadata } from "next"

import { InterviewsPage } from "@/components/interviews-page"

export const metadata: Metadata = {
  title: "Interview Tracker | Pursuit",
  description: "Track active job interviews by stage, from recruiter screen through the final round.",
}

export default function InterviewsRoute() {
  return <InterviewsPage />
}
