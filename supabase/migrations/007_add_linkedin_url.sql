-- TalentBridge - 007 Add dedicated linkedin_url column to professional_profiles
alter table public.professional_profiles
  add column if not exists linkedin_url text
  check (linkedin_url is null or linkedin_url ~* '^https?://');
