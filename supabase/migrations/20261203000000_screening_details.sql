-- Details recruiters ask about on almost every screening call. Used to prepare for
-- recruiter screens and editable on the Account page.
alter table public.profiles add column if not exists work_authorization text not null default '';
alter table public.profiles add column if not exists availability text not null default '';
