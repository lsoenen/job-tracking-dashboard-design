-- Networking redesign: a "coffee chat" outreach stage, and how warm each connection is
-- (used to tailor drafted outreach messages).
alter table public.application_contacts drop constraint if exists application_contacts_outreach_status_check;
alter table public.application_contacts
  add constraint application_contacts_outreach_status_check
  check (outreach_status in ('not-contacted', 'reached-out', 'replied', 'coffee-chat', 'referred', 'no-response'));

alter table public.application_contacts
  add column if not exists connection text not null default 'not-met'
  check (connection in ('not-met', 'mutual', 'know'));
