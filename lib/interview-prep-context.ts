import "server-only"

import type { JobDetails } from "@/lib/job-details"
import { formatSalary } from "@/lib/job-details"
import { workplaceOptions } from "@/lib/onboarding"
import type { InterviewPromptVariable } from "@/lib/prompts/interview/types"
import { parseResume } from "@/lib/resume-docx"
import type { createClient } from "@/lib/supabase/server"

type Supabase = Awaited<ReturnType<typeof createClient>>

/** What the person typed on the prep panel for this application */
export type InterviewDetailsInput = { format: string; notes: string; timeZone?: string }

export type InterviewPromptContext = {
  values: Record<InterviewPromptVariable, string>
  /** Which variables had nothing to go on, so the UI can suggest filling them in */
  missing: InterviewPromptVariable[]
}

const POSTING_MAX = 12_000
const BACKGROUND_MAX = 8_000

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : ""
}

function money(value: number) {
  return `$${value.toLocaleString("en-US")}`
}

function interviewDateLabel(iso: string, timeZone?: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const options: Intl.DateTimeFormatOptions = { dateStyle: "full", timeStyle: "short" }
  try {
    return new Intl.DateTimeFormat("en-US", { ...options, timeZone }).format(date)
  } catch {
    return new Intl.DateTimeFormat("en-US", options).format(date)
  }
}

/**
 * Gathers every prompt variable from the application and the signed-in person's profile.
 * Values that can't be found are left blank; fillTemplate turns those into "Unknown"/"None".
 * Returns null when the application doesn't exist (or isn't theirs).
 */
export async function gatherInterviewPromptContext(
  supabase: Supabase,
  userId: string,
  applicationId: string,
  input: InterviewDetailsInput,
): Promise<InterviewPromptContext | null> {
  const [{ data: application }, { data: profile }, { data: preferences }, { data: recruiters }] = await Promise.all([
    supabase.from("applications").select("id, company, role, description, canvas_job_id, details").eq("id", applicationId).maybeSingle(),
    supabase.from("profiles").select("headline, location, years_experience, skills, background, resume_path").eq("id", userId).maybeSingle(),
    supabase.from("profiles").select("job_preferences").eq("id", userId).maybeSingle(),
    supabase
      .from("application_contacts")
      .select("name, title")
      .eq("application_id", applicationId)
      .eq("relationship", "recruiter")
      .order("created_at", { ascending: true })
      .limit(1),
  ])
  if (!application) return null

  // Queried on their own so a missing migration only blanks that value
  const [{ data: interview }, { data: screening }] = await Promise.all([
    supabase.from("applications").select("interview_at").eq("id", applicationId).maybeSingle(),
    supabase.from("profiles").select("work_authorization, availability").eq("id", userId).maybeSingle(),
  ])

  const details = (application.details ?? {}) as JobDetails

  // The posting: imported text, then the matched posting, then saved notes
  let posting = text(details.postingText)
  if (!posting && application.canvas_job_id) {
    const { data: job } = await supabase.from("jobs").select("description").eq("id", application.canvas_job_id).maybeSingle()
    posting = text(job?.description)
  }
  if (!posting) posting = text(application.description)
  // Details saved on the application that the posting text may not mention
  const knownFacts = [
    details.location && `Location: ${details.location}`,
    details.workArrangement && `Work arrangement: ${details.workArrangement}`,
    details.employmentType && `Employment type: ${details.employmentType}`,
    details.level && `Level: ${details.level}`,
    formatSalary(details) && `Pay range: ${formatSalary(details)}`,
  ].filter(Boolean)
  if (knownFacts.length) {
    posting = `${posting}\n\nSaved details for this job (from the candidate's tracker):\n${knownFacts.join("\n")}`.trim()
  }

  // Background: the Word resume when there is one, otherwise the profile
  const profileText = [
    text(profile?.headline) && `Current title: ${text(profile?.headline)}`,
    profile?.years_experience ? `Years of experience: ${profile.years_experience}` : "",
    text(profile?.background),
    text(profile?.skills) && `Skills: ${text(profile?.skills)}`,
  ]
    .filter(Boolean)
    .join("\n")
  let background = profileText
  if (profile?.resume_path && /\.docx$/i.test(profile.resume_path)) {
    const { data: resumeFile } = await supabase.storage.from("resumes").download(profile.resume_path)
    if (resumeFile) {
      try {
        const resumeText = (await parseResume(new Uint8Array(await resumeFile.arrayBuffer()))).fullText.trim()
        if (resumeText) background = profileText ? `${resumeText}\n\nProfile summary:\n${profileText}` : resumeText
      } catch {
        // Fall back to the profile text
      }
    }
  }

  // Location: the profile's city, plus where they said they'd work during onboarding
  const stored = (preferences?.job_preferences ?? null) as {
    role?: { workplace?: string; city?: string | null }
    salary?: { min?: number; max?: number; flexible?: boolean }
  } | null
  const workplace = workplaceOptions.find((option) => option.id === stored?.role?.workplace)
  const preferredLocation = [
    text(profile?.location),
    workplace && (workplace.id === "near" && stored?.role?.city ? `Wants to work near ${stored.role.city}` : workplace.label),
  ]
    .filter(Boolean)
    .join("; ")

  const salary = stored?.salary
  const targetSalary =
    salary && typeof salary.min === "number" && typeof salary.max === "number" && salary.max > 0
      ? `${salary.min === salary.max ? money(salary.min) : `${money(salary.min)}–${money(salary.max)}`} per year${salary.flexible ? " (flexible)" : ""}`
      : ""

  const recruiter = recruiters?.[0] as { name?: string; title?: string } | undefined
  const recruiterName = [text(recruiter?.name), text(recruiter?.title)].filter(Boolean).join(", ")

  const values: Record<InterviewPromptVariable, string> = {
    company_name: text(application.company),
    role_title: text(application.role),
    recruiter_name: recruiterName,
    interview_date: interview?.interview_at ? interviewDateLabel(interview.interview_at as string, input.timeZone) : "",
    format: input.format.trim().slice(0, 40),
    job_description: posting.slice(0, POSTING_MAX),
    resume_or_profile_text: background.slice(0, BACKGROUND_MAX),
    preferred_location: preferredLocation,
    target_salary: targetSalary,
    work_authorization: text((screening as { work_authorization?: string } | null)?.work_authorization),
    availability: text((screening as { availability?: string } | null)?.availability),
    user_notes: input.notes.trim().slice(0, 2000),
  }

  const missing = (Object.keys(values) as InterviewPromptVariable[]).filter((key) => !values[key])
  return { values, missing }
}
