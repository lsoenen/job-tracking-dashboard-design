-- Next steps you can complete, edit, and wait on. Holds steps the user adds (or that the app
-- adds after an interview), plus records of completing or dismissing steps the app suggests
-- (interviews, contact reach-outs, follow-up nudges) so they stop coming back.
create table if not exists public.application_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  application_id uuid not null references public.applications (id) on delete cascade,
  title text not null check (length(trim(title)) > 0 and length(title) <= 300),
  due_date date,
  due_time time,
  -- True when the other side owns the step ("Hear back about the next round")
  waiting boolean not null default false,
  status text not null default 'open' check (status in ('open', 'done', 'dismissed')),
  source text not null default 'manual' check (source in ('manual', 'next-step', 'interview', 'outreach', 'follow-up')),
  -- Identifies a suggested step this row completes or dismisses, e.g. "interview:<application id>:<time>"
  source_key text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists application_tasks_user_status_idx on public.application_tasks (user_id, status, completed_at);
create index if not exists application_tasks_application_idx on public.application_tasks (application_id);

drop trigger if exists application_tasks_set_updated_at on public.application_tasks;
create trigger application_tasks_set_updated_at
  before update on public.application_tasks
  for each row execute function public.set_updated_at();

alter table public.application_tasks enable row level security;

drop policy if exists "Users read own tasks" on public.application_tasks;
drop policy if exists "Users add own tasks" on public.application_tasks;
drop policy if exists "Users update own tasks" on public.application_tasks;
drop policy if exists "Users delete own tasks" on public.application_tasks;
create policy "Users read own tasks" on public.application_tasks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users add own tasks" on public.application_tasks
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.applications a where a.id = application_id and a.user_id = (select auth.uid()))
  );
create policy "Users update own tasks" on public.application_tasks
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users delete own tasks" on public.application_tasks
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.application_tasks to authenticated;
revoke all on public.application_tasks from anon;
