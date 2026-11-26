-- TalentBridge - 003 Storage (private evidence bucket)

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'evidence', 'evidence', false, 5242880,
  array['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'text/plain', 'application/zip']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = excluded.allowed_mime_types;

-- Path convention: <user_id>/<random>-<filename>

create policy "evidence objects: owner upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.current_user_role() = 'professional'
  );

create policy "evidence objects: owner read" on storage.objects
  for select to authenticated
  using (bucket_id = 'evidence' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "evidence objects: reviewer read" on storage.objects
  for select to authenticated
  using (bucket_id = 'evidence' and public.is_reviewer());

-- Visitors may only open files attached to public, reviewed-or-public projects of public profiles.
create policy "evidence objects: public read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'evidence' and public.evidence_is_public(name));

create policy "evidence objects: owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'evidence' and (storage.foldername(name))[1] = auth.uid()::text);
