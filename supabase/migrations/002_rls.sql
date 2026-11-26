-- TalentBridge - 002 Row Level Security
-- All access control is enforced here, not in the frontend.

alter table public.profiles              enable row level security;
alter table public.professional_profiles enable row level security;
alter table public.profile_private       enable row level security;
alter table public.projects              enable row level security;
alter table public.assessments           enable row level security;
alter table public.submissions           enable row level security;
alter table public.evidence_files        enable row level security;
alter table public.reviews               enable row level security;

-- ---------------------------------------------------------------
-- Column-level privileges: clients can never write role, ownership, status or reviewer fields.
-- ---------------------------------------------------------------
revoke insert, update, delete on public.profiles from anon, authenticated;
grant  update (full_name, organisation) on public.profiles to authenticated;

revoke update on public.submissions from anon, authenticated;
grant  update (share_publicly) on public.submissions to authenticated;

revoke update, delete on public.reviews from anon, authenticated;       -- reviews are immutable
revoke insert, update, delete on public.assessments from anon, authenticated;

revoke update on public.evidence_files from anon, authenticated;        -- replace by delete + re-upload

-- Helper: may the current reviewer see this project? (only when it was submitted for review)
create or replace function public.reviewer_can_see_project(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_reviewer() and exists (
    select 1 from public.submissions s where s.project_id = pid
  )
$$;

-- ---------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = auth.uid());

create policy "profiles: reviewers read submitters" on public.profiles
  for select to authenticated
  using (public.is_reviewer() and exists (select 1 from public.submissions s where s.user_id = profiles.id));

create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ---------------------------------------------------------------
-- professional_profiles (public listing only when is_public)
-- ---------------------------------------------------------------
create policy "pp: public read" on public.professional_profiles
  for select to anon, authenticated using (is_public);

create policy "pp: owner read" on public.professional_profiles
  for select to authenticated using (user_id = auth.uid());

create policy "pp: owner insert" on public.professional_profiles
  for insert to authenticated
  with check (user_id = auth.uid() and public.current_user_role() = 'professional');

create policy "pp: owner update" on public.professional_profiles
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "pp: owner delete" on public.professional_profiles
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------
-- profile_private (owner only, nobody else, ever)
-- ---------------------------------------------------------------
create policy "private: owner all" on public.profile_private
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------
-- projects
-- ---------------------------------------------------------------
create policy "projects: owner read" on public.projects
  for select to authenticated using (user_id = auth.uid());

create policy "projects: public read" on public.projects
  for select to anon, authenticated
  using (is_public and public.profile_is_public(user_id));

create policy "projects: reviewer read submitted" on public.projects
  for select to authenticated using (public.reviewer_can_see_project(id));

create policy "projects: owner insert" on public.projects
  for insert to authenticated
  with check (user_id = auth.uid() and public.current_user_role() = 'professional');

create policy "projects: owner update" on public.projects
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "projects: owner delete" on public.projects
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------
-- assessments (catalogue, read-only)
-- ---------------------------------------------------------------
create policy "assessments: read active" on public.assessments
  for select to authenticated using (is_active);

-- ---------------------------------------------------------------
-- submissions
-- ---------------------------------------------------------------
create policy "submissions: owner read" on public.submissions
  for select to authenticated using (user_id = auth.uid());

create policy "submissions: reviewer read" on public.submissions
  for select to authenticated using (public.is_reviewer());

create policy "submissions: public read reviewed" on public.submissions
  for select to anon, authenticated using (public.submission_is_public(id));

create policy "submissions: owner insert" on public.submissions
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.current_user_role() = 'professional'
    and status = 'pending'
    and (project_id is null or public.project_owner(project_id) = auth.uid())
  );

create policy "submissions: owner update share flag" on public.submissions
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "submissions: owner delete pending" on public.submissions
  for delete to authenticated using (user_id = auth.uid() and status = 'pending');

-- ---------------------------------------------------------------
-- evidence_files
-- ---------------------------------------------------------------
create policy "evidence: owner read" on public.evidence_files
  for select to authenticated using (user_id = auth.uid());

create policy "evidence: reviewer read" on public.evidence_files
  for select to authenticated using (public.is_reviewer());

create policy "evidence: public read" on public.evidence_files
  for select to anon, authenticated using (public.evidence_is_public(storage_path));

create policy "evidence: owner insert" on public.evidence_files
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and storage_path like auth.uid()::text || '/%'
    and (project_id is null or public.project_owner(project_id) = auth.uid())
    and (submission_id is null or public.submission_owner(submission_id) = auth.uid())
  );

create policy "evidence: owner delete" on public.evidence_files
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------
-- reviews (insert by reviewers only; no update or delete policy exists)
-- ---------------------------------------------------------------
create policy "reviews: reviewer read" on public.reviews
  for select to authenticated using (public.is_reviewer());

create policy "reviews: subject read" on public.reviews
  for select to authenticated using (public.submission_owner(submission_id) = auth.uid());

create policy "reviews: public read" on public.reviews
  for select to anon, authenticated using (public.submission_is_public(submission_id));

create policy "reviews: reviewer insert" on public.reviews
  for insert to authenticated
  with check (
    public.is_reviewer()
    and reviewer_id = auth.uid()
    and exists (select 1 from public.submissions s where s.id = submission_id and s.status = 'pending')
  );
