-- When the next interview is scheduled. Shown in Next steps on the home page while the
-- application is in the Interviewing stage.
alter table public.applications add column if not exists interview_at timestamptz;
