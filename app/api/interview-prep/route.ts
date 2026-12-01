import Anthropic from "@anthropic-ai/sdk"
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod"
import { NextResponse, type NextRequest } from "next/server"

import { claudeIsConfigured, claudeNotConfigured, describeClaudeError } from "@/lib/ai-errors"
import { gatherInterviewPromptContext } from "@/lib/interview-prep-context"
import { getStagePrompt } from "@/lib/prompts/interview"
import { normalizeInterviewPrep } from "@/lib/prompts/interview/schema"
import { fillTemplate } from "@/lib/prompts/interview/template"
import { createClient } from "@/lib/supabase/server"

export const maxDuration = 300

const ATTEMPT_MS = 150_000

// Reads ANTHROPIC_API_KEY. Created lazily so a missing key gives a clear message, not a crash.
let claudeClient: Anthropic | undefined
function claude() {
  claudeClient ??= new Anthropic()
  return claudeClient
}

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : ""
}

/**
 * POST { applicationId, stage, format?, notes?, timeZone? }
 * Prepares the person for one interview stage using that stage's prompt file.
 * Returns { prep, missing } — the caller saves it with the rest of the interview prep.
 */
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "This request could not be verified." }, { status: 403 })
  }

  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return NextResponse.json({ error: "Sign in to use this feature." }, { status: 401 })

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const applicationId = text(body.applicationId, 64)
  const stage = getStagePrompt(body.stage)
  if (!stage) return NextResponse.json({ error: "That interview stage isn't supported yet." }, { status: 400 })

  const context = await gatherInterviewPromptContext(supabase, userId, applicationId, {
    format: text(body.format, 40),
    notes: text(body.notes, 2000),
    timeZone: text(body.timeZone, 64) || undefined,
  })
  if (!context) return NextResponse.json({ error: "Application not found." }, { status: 404 })

  if (context.values.job_description.length < 200) {
    return NextResponse.json(
      { error: "Add the job description on the Overview tab first, so the prep can be based on this posting.", code: "needs-posting" },
      { status: 400 },
    )
  }
  if (context.values.resume_or_profile_text.length < 80) {
    return NextResponse.json(
      { error: "Add your resume (or a background summary) on your Account page so the prep can be based on your experience.", code: "needs-resume" },
      { status: 400 },
    )
  }

  if (!claudeIsConfigured()) {
    return NextResponse.json({ error: claudeNotConfigured.message, code: claudeNotConfigured.code }, { status: claudeNotConfigured.status })
  }

  let output: unknown
  try {
    const response = await claude().beta.messages.parse(
      {
        model: "claude-opus-5-5",
        max_tokens: 16000,
        // If Claude declines on safety grounds, the API retries the same request on a fallback model
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "medium", format: betaZodOutputFormat(stage.schema) },
        system: stage.systemPrompt,
        messages: [{ role: "user", content: fillTemplate(stage.userTemplate, context.values) }],
      },
      { timeout: ATTEMPT_MS },
    )
    if (response.stop_reason === "refusal" || !response.parsed_output) {
      console.error(`Interview prep (${stage.id}): no usable output`, response.stop_reason, response.stop_details ?? "")
      return NextResponse.json({ error: "Claude couldn't prepare this interview. Please try again.", code: "ai-bad-response" }, { status: 502 })
    }
    output = response.parsed_output
  } catch (error) {
    const failure = describeClaudeError(error)
    console.error(`Interview prep (${stage.id}) AI failed [${failure.code}]:`, error instanceof Error ? `${error.name}: ${error.message}` : error)
    return NextResponse.json({ error: failure.message, code: failure.code }, { status: failure.status })
  }

  // Structured outputs enforce the shape; this also checks it's usable and trims it to size
  const prep = normalizeInterviewPrep(output)
  if (!prep) {
    console.error(`Interview prep (${stage.id}): response failed validation`)
    return NextResponse.json({ error: "The prep came back incomplete. Please try again.", code: "ai-bad-response" }, { status: 502 })
  }

  return NextResponse.json({ prep, missing: context.missing, generatedAt: new Date().toISOString() })
}
