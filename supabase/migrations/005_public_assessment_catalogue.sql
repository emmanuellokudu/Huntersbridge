-- TalentBridge - 005 Let public visitors read assessment titles
-- Public profiles show the title of a reviewed, shared assessment. The catalogue holds only
-- task briefs (no user data), so read access for anonymous visitors is safe.
drop policy if exists "assessments: read active" on public.assessments;
create policy "assessments: read active" on public.assessments
  for select to anon, authenticated using (is_active);
