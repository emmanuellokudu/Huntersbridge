-- TalentBridge - 006 Profile work details
-- Additive, idempotent migration adding availability, work preference, experience,
-- education, languages, and expected rate to professional_profiles.

alter table public.professional_profiles
  add column if not exists availability text
    check (availability is null or availability in ('available_now', 'open_to_offers', 'part_time', 'unavailable')),
  add column if not exists work_preference text
    check (work_preference is null or work_preference in ('remote', 'on_site', 'hybrid', 'flexible')),
  add column if not exists experience_years smallint
    check (experience_years is null or (experience_years >= 0 and experience_years <= 60)),
  add column if not exists experience text
    check (experience is null or char_length(experience) <= 2000),
  add column if not exists education text
    check (education is null or char_length(education) <= 1500),
  add column if not exists languages text[] not null default '{}'
    check (cardinality(languages) <= 10),
  add column if not exists expected_rate numeric(12,2)
    check (expected_rate is null or (expected_rate >= 0 and expected_rate < 100000000)),
  add column if not exists rate_currency text
    check (rate_currency is null or rate_currency ~ '^[A-Z]{3}$'),
  add column if not exists rate_period text
    check (rate_period is null or rate_period in ('hour', 'day', 'month', 'project')),
  add column if not exists linkedin_url text
    check (linkedin_url is null or linkedin_url ~* '^https?://');

alter table public.professional_profiles
  drop constraint if exists professional_rate_complete;

alter table public.professional_profiles
  add constraint professional_rate_complete
  check (expected_rate is null or (rate_currency is not null and rate_period is not null));

notify pgrst, 'reload schema';
