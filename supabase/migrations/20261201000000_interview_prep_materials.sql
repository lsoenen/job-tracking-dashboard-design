-- Interview prep questions, answer outlines and practice progress persist per application,
-- alongside the other generated materials.
alter table public.application_materials drop constraint if exists application_materials_kind_check;
alter table public.application_materials
  add constraint application_materials_kind_check
  check (kind in ('cover-letter', 'resume', 'networking', 'interview-prep'));
