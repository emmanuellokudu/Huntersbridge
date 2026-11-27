-- TalentBridge - 006 Require authentication for full profile details & evidence
-- Guests can still browse public profile summary cards, but viewing projects,
-- reviewed submissions, reviews, and evidence files requires logging in.

drop policy if exists "projects: public read" on public.projects;
create policy "projects: public read" on public.projects
  for select to authenticated
  using (is_public and public.profile_is_public(user_id));

drop policy if exists "submissions: public read reviewed" on public.submissions;
create policy "submissions: public read reviewed" on public.submissions
  for select to authenticated
  using (public.submission_is_public(id));

drop policy if exists "evidence: public read" on public.evidence_files;
create policy "evidence: public read" on public.evidence_files
  for select to authenticated
  using (public.evidence_is_public(storage_path));

drop policy if exists "reviews: public read" on public.reviews;
create policy "reviews: public read" on public.reviews
  for select to authenticated
  using (public.submission_is_public(submission_id));

drop policy if exists "evidence objects: public read" on storage.objects;
create policy "evidence objects: public read" on storage.objects
  for select to authenticated
  using (bucket_id = 'evidence' and public.evidence_is_public(name));
