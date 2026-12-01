import type { z } from "zod"

import type { basePrepSchema } from "@/lib/prompts/interview/schema"

/**
 * Every variable an interview-stage template can use. All are gathered for every stage
 * (see lib/interview-prep-context.ts), so a new stage's template can use any of them.
 */
export const interviewPromptVariables = [
  "company_name",
  "role_title",
  "recruiter_name",
  "interview_date",
  "format",
  "job_description",
  "resume_or_profile_text",
  "preferred_location",
  "target_salary",
  "work_authorization",
  "availability",
  "user_notes",
] as const

export type InterviewPromptVariable = (typeof interviewPromptVariables)[number]

/** One interview stage: its prompts and the schema its JSON reply must match */
export type InterviewStagePrompt = {
  /** Matches an interviewer id in lib/interview-prep.ts (questionInterviewers) */
  id: string
  label: string
  systemPrompt: string
  /** Uses {{variable}} or {{variable | "Default"}} placeholders */
  userTemplate: string
  /** basePrepSchema, or an extension of it with the optional sections */
  schema: z.ZodType<z.infer<typeof basePrepSchema>>
}
