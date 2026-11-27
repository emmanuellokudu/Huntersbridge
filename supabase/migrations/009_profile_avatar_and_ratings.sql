-- TalentBridge - 009 Profile Picture & Performance Ratings
-- 1. Add avatar_url to professional_profiles and profiles
alter table public.professional_profiles
  add column if not exists avatar_url text
    check (avatar_url is null or char_length(avatar_url) <= 1000000);

alter table public.profiles
  add column if not exists avatar_url text
    check (avatar_url is null or char_length(avatar_url) <= 1000000);

-- 2. Performance ratings table (allows employers to rate professionals, and professionals to rate employers)
create table if not exists public.performance_ratings (
  id            uuid primary key default gen_random_uuid(),
  rater_id      uuid not null references public.profiles(id) on delete cascade,
  target_id     uuid not null references public.profiles(id) on delete cascade,
  rating        smallint not null check (rating between 1 and 5),
  review_title  text check (review_title is null or char_length(review_title) <= 120),
  review_text   text check (review_text is null or char_length(review_text) <= 1500),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint rating_not_self check (rater_id <> target_id),
  constraint rating_unique_pair unique (rater_id, target_id)
);

create index if not exists idx_performance_ratings_target on public.performance_ratings(target_id);
create index if not exists idx_performance_ratings_rater on public.performance_ratings(rater_id);

-- Enable RLS
alter table public.performance_ratings enable row level security;

-- Policies for performance_ratings
drop policy if exists "performance_ratings: public read" on public.performance_ratings;
create policy "performance_ratings: public read" on public.performance_ratings
  for select to anon, authenticated
  using (true);

drop policy if exists "performance_ratings: authenticated insert" on public.performance_ratings;
create policy "performance_ratings: authenticated insert" on public.performance_ratings
  for insert to authenticated
  with check (
    auth.uid() = rater_id
    and rater_id <> target_id
  );

drop policy if exists "performance_ratings: authenticated update" on public.performance_ratings;
create policy "performance_ratings: authenticated update" on public.performance_ratings
  for update to authenticated
  using (auth.uid() = rater_id)
  with check (auth.uid() = rater_id and rater_id <> target_id);

drop policy if exists "performance_ratings: authenticated delete" on public.performance_ratings;
create policy "performance_ratings: authenticated delete" on public.performance_ratings
  for delete to authenticated
  using (auth.uid() = rater_id);

-- 3. Storage bucket for avatars (public read)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars', 'avatars', true, 5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = excluded.allowed_mime_types;

-- Storage policies for avatars
drop policy if exists "avatars objects: public read" on storage.objects;
create policy "avatars objects: public read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'avatars');

drop policy if exists "avatars objects: owner upload" on storage.objects;
create policy "avatars objects: owner upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars objects: owner update" on storage.objects;
create policy "avatars objects: owner update" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars objects: owner delete" on storage.objects;
create policy "avatars objects: owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

notify pgrst, 'reload schema';
