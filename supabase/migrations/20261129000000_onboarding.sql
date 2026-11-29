-- Onboarding: what the user told us they're looking for, saved when they finish the flow.
-- job_preferences = { industries: string[], companies: string[], salary: { min, max, flexible } }

alter table public.profiles
  add column if not exists job_preferences jsonb not null default '{}'::jsonb,
  add column if not exists onboarding_completed_at timestamptz;
