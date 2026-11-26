-- TalentBridge - 001 schema
-- Run in the Supabase SQL editor (or `supabase db push`). Safe to run once on a fresh project.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------
-- Core identity: one row per auth user. Role is NEVER writable by clients.
-- ---------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  role         text not null default 'professional'
               check (role in ('professional', 'reviewer', 'employer')),
  full_name    text not null check (char_length(full_name) between 1 and 120),
  organisation text check (organisation is null or char_length(organisation) <= 160),
  created_at   timestamptz not null default now()
);

-- Signup trigger: only 'professional' and 'employer' can be chosen at registration.
-- Anything else (including 'reviewer') silently becomes 'professional'.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  r text := coalesce(new.raw_user_meta_data ->> 'role', 'professional');
begin
  if r not in ('professional', 'employer') then
    r := 'professional';
  end if;
  insert into public.profiles (id, role, full_name, organisation)
  values (
    new.id,
    r,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'New user'), 120),
    left(nullif(trim(new.raw_user_meta_data ->> 'organisation'), ''), 160)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------
-- Public-facing professional profile (only exposed when is_public = true)
-- ---------------------------------------------------------------
create table public.professional_profiles (
  user_id       uuid primary key references public.profiles(id) on delete cascade,
  slug          text not null unique
                check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 60),
  display_name  text not null check (char_length(display_name) between 1 and 120),
  headline      text check (headline is null or char_length(headline) <= 140),
  bio           text check (bio is null or char_length(bio) <= 2000),
  location      text check (location is null or char_length(location) <= 120),
  skills        text[] not null default '{}' check (cardinality(skills) <= 20),
  portfolio_url text check (portfolio_url is null or portfolio_url ~* '^https?://'),
  contact_link  text check (contact_link is null or contact_link ~* '^(https?://|mailto:)'),
  is_public     boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Private details: separate table, owner-only. Never joined into public views.
create table public.profile_private (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  phone      text check (phone is null or char_length(phone) <= 40),
  notes      text check (notes is null or char_length(notes) <= 1000),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- Portfolio projects (self-reported until a review exists)
-- ---------------------------------------------------------------
create table public.projects (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  title       text not null check (char_length(title) between 3 and 140),
  description text not null check (char_length(description) between 10 and 4000),
  project_url text check (project_url is null or project_url ~* '^https?://'),
  skills      text[] not null default '{}' check (cardinality(skills) <= 15),
  is_public   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index projects_user_idx on public.projects(user_id);

-- ---------------------------------------------------------------
-- Practical assessments (managed by admins via SQL; read-only to clients)
-- ---------------------------------------------------------------
create table public.assessments (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  skill_area   text not null,
  summary      text not null,
  instructions text not null,
  est_hours    smallint not null default 2 check (est_hours between 1 and 40),
  is_active    boolean not null default true,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- Submissions: a project sent for review OR an assessment response
-- ---------------------------------------------------------------
create table public.submissions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  kind          text not null check (kind in ('project', 'assessment')),
  project_id    uuid references public.projects(id) on delete cascade,
  assessment_id uuid references public.assessments(id) on delete restrict,
  response_text text check (response_text is null or char_length(response_text) <= 6000),
  link_url      text check (link_url is null or link_url ~* '^https?://'),
  share_publicly boolean not null default false,
  status        text not null default 'pending' check (status in ('pending', 'reviewed')),
  submitted_at  timestamptz not null default now(),
  check (
    (kind = 'project'    and project_id is not null and assessment_id is null) or
    (kind = 'assessment' and assessment_id is not null and project_id is null)
  )
);
create index submissions_user_idx on public.submissions(user_id);
create index submissions_status_idx on public.submissions(status, submitted_at);
-- one open project review request per project
create unique index submissions_one_pending_project
  on public.submissions(project_id) where kind = 'project' and status = 'pending';

-- ---------------------------------------------------------------
-- Evidence file metadata (files live in the private 'evidence' bucket)
-- ---------------------------------------------------------------
create table public.evidence_files (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  project_id    uuid references public.projects(id) on delete cascade,
  submission_id uuid references public.submissions(id) on delete cascade,
  storage_path  text not null unique,
  file_name     text not null check (char_length(file_name) <= 200),
  mime_type     text not null,
  size_bytes    integer not null check (size_bytes > 0 and size_bytes <= 5242880),
  created_at    timestamptz not null default now(),
  check ((project_id is not null)::int + (submission_id is not null)::int = 1)
);
create index evidence_project_idx on public.evidence_files(project_id);
create index evidence_submission_idx on public.evidence_files(submission_id);

-- ---------------------------------------------------------------
-- Reviews: structured rubric, written by reviewers only, immutable once saved
-- Rubric scale: 1 = Not yet, 2 = Developing, 3 = Proficient, 4 = Strong
-- ---------------------------------------------------------------
create table public.reviews (
  id                  uuid primary key default gen_random_uuid(),
  submission_id       uuid not null unique references public.submissions(id) on delete cascade,
  reviewer_id         uuid not null references public.profiles(id) on delete restrict,
  reviewer_name       text not null default '',
  score_technical     smallint not null check (score_technical between 1 and 4),
  score_completeness  smallint not null check (score_completeness between 1 and 4),
  score_clarity       smallint not null check (score_clarity between 1 and 4),
  score_professional  smallint not null check (score_professional between 1 and 4),
  overall             text not null check (overall in ('meets_standard', 'developing', 'needs_improvement')),
  feedback            text not null check (char_length(feedback) between 20 and 3000),
  reviewed_at         timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- Helper functions (SECURITY DEFINER to avoid RLS recursion)
-- ---------------------------------------------------------------
create or replace function public.current_user_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_reviewer()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_user_role() = 'reviewer', false)
$$;

create or replace function public.profile_is_public(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.professional_profiles where user_id = uid and is_public)
$$;

create or replace function public.submission_owner(sid uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select user_id from public.submissions where id = sid
$$;

create or replace function public.project_owner(pid uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select user_id from public.projects where id = pid
$$;

-- A reviewed submission is public when the owner's profile is public AND
-- (its project is public, or the owner chose to share the assessment).
create or replace function public.submission_is_public(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.submissions s
    where s.id = sid
      and s.status = 'reviewed'
      and public.profile_is_public(s.user_id)
      and (
        (s.kind = 'project' and exists (
          select 1 from public.projects p where p.id = s.project_id and p.is_public))
        or (s.kind = 'assessment' and s.share_publicly)
      )
  )
$$;

create or replace function public.evidence_is_public(path text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.evidence_files ef
    where ef.storage_path = path
      and public.profile_is_public(ef.user_id)
      and (
        (ef.project_id is not null and exists (
          select 1 from public.projects p where p.id = ef.project_id and p.is_public))
        or (ef.submission_id is not null and public.submission_is_public(ef.submission_id))
      )
  )
$$;

-- ---------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create trigger trg_pp_touch before update on public.professional_profiles
  for each row execute function public.touch_updated_at();
create trigger trg_priv_touch before update on public.profile_private
  for each row execute function public.touch_updated_at();
create trigger trg_projects_touch before update on public.projects
  for each row execute function public.touch_updated_at();

-- Stamp the reviewer's name and time server-side; block self-review.
create or replace function public.before_review_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.submission_owner(new.submission_id) = new.reviewer_id then
    raise exception 'Reviewers cannot review their own submissions';
  end if;
  new.reviewer_name := coalesce((select full_name from public.profiles where id = new.reviewer_id), 'Reviewer');
  new.reviewed_at := now();
  return new;
end $$;
create trigger trg_review_before before insert on public.reviews
  for each row execute function public.before_review_insert();

-- Mark the submission reviewed when its review is saved.
create or replace function public.after_review_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.submissions set status = 'reviewed' where id = new.submission_id;
  return new;
end $$;
create trigger trg_review_after after insert on public.reviews
  for each row execute function public.after_review_insert();
