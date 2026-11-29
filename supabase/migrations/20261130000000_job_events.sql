-- What people do with their job matches: "saved" (added to their tracker) and "dismissed"
-- ("Not interested"). Dismissed jobs stay out of Matches; both can tune ranking later.
-- One row per person, job and action; undoing an action deletes its row.
create table public.job_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  job_id text not null check (length(job_id) <= 200),
  action text not null check (action in ('saved', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (user_id, job_id, action)
);

create index job_events_user_idx on public.job_events (user_id, action);

alter table public.job_events enable row level security;

create policy "Users read own job events" on public.job_events
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users add own job events" on public.job_events
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users remove own job events" on public.job_events
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, delete on public.job_events to authenticated;
revoke all on public.job_events from anon;
