import Anthropic from "@anthropic-ai/sdk"
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod"
import { NextResponse, type NextRequest } from "next/server"

import { aiFeatureUnavailable, isAiFeatureAvailable } from "@/lib/ai-features"
import { claudeIsConfigured, claudeNotConfigured, describeClaudeError } from "@/lib/ai-errors"
import { aiHighlightsToAnnotations } from "@/lib/posting-annotations"
import { postingHighlightsSchema, postingHighlightsSystemPrompt, postingHighlightsUserPrompt } from "@/lib/prompts/posting-highlights"
import { createClient } from "@/lib/supabase/server"

export const maxDuration = 120

let claudeClient: Anthropic | undefined
function claude() {
  claudeClient ??= new Anthropic()
  return claudeClient
}

/**
 * POST { applicationId, text }
 * Picks the phrases in a posting worth highlighting. Returns { annotations } for the caller to save;
 * every quote is checked to appear exactly in `text`.
 */
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "This request could not be verified." }, { status: 403 })
  }

  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return NextResponse.json({ error: "Sign in to use this feature." }, { status: 401 })

  if (!isAiFeatureAvailable("posting-highlights", { userId })) {
    return NextResponse.json({ error: aiFeatureUnavailable.error, code: aiFeatureUnavailable.code }, { status: aiFeatureUnavailable.status })
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const applicationId = typeof body.applicationId === "string" ? body.applicationId.slice(0, 64) : ""
  const text = typeof body.text === "string" ? body.text.slice(0, 20000) : ""
  if (text.trim().length < 200) {
    return NextResponse.json({ error: "Add the full job description first, so there's something to highlight." }, { status: 400 })
  }

  // Only for the person's own applications
  const { data: application } = await supabase.from("applications").select("company, role").eq("id", applicationId).maybeSingle()
  if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 })

  if (!claudeIsConfigured()) {
    return NextResponse.json({ error: claudeNotConfigured.message, code: claudeNotConfigured.code }, { status: claudeNotConfigured.status })
  }

  try {
    const response = await claude().beta.messages.parse(
      {
        model: "claude-opus-5-5",
        max_tokens: 8000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "low", format: betaZodOutputFormat(postingHighlightsSchema) },
        system: postingHighlightsSystemPrompt,
        messages: [{ role: "user", content: postingHighlightsUserPrompt({ company: application.company as string, role: application.role as string, posting: text }) }],
      },
      { timeout: 90_000 },
    )
    if (response.stop_reason === "refusal" || !response.parsed_output) {
      console.error("Posting highlights: no usable output", response.stop_reason)
      return NextResponse.json({ error: "Claude couldn't highlight this posting. Please try again.", code: "ai-bad-response" }, { status: 502 })
    }

    const highlights = response.parsed_output.highlights.slice(0, 24).map((item) => ({ ...item, reason: item.reason.trim().slice(0, 300) }))
    const annotations = aiHighlightsToAnnotations(text, highlights)
    if (annotations.length === 0) {
      return NextResponse.json({ error: "No highlights matched the posting text. Please try again.", code: "ai-bad-response" }, { status: 502 })
    }
    return NextResponse.json({ annotations })
  } catch (error) {
    const failure = describeClaudeError(error)
    console.error(`Posting highlights AI failed [${failure.code}]:`, error instanceof Error ? `${error.name}: ${error.message}` : error)
    return NextResponse.json({ error: failure.message, code: failure.code }, { status: failure.status })
  }
}
