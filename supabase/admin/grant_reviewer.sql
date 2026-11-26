-- Run in the Supabase SQL editor (as the project owner). Clients cannot do this themselves:
-- UPDATE on profiles.role is revoked for the anon/authenticated roles.
-- 1. The person registers normally (they start as 'professional').
-- 2. Replace the email below and run:
update public.profiles
set role = 'reviewer'
where id = (select id from auth.users where email = 'reviewer@example.com');
