create table results(n serial, name text, expected text, actual text, pass boolean);
create function try(q text, r text, u uuid) returns text language plpgsql as $$
declare out text := 'ok';
begin
  perform set_config('role', r, false); perform set_config('request.jwt.claim.sub', coalesce(u::text,''), false);
  begin execute q; exception when others then out := 'DENIED: ' || sqlerrm; end;
  perform set_config('role', 'postgres', false); return out;
end $$;
create function cnt(q text, r text, u uuid) returns bigint language plpgsql as $$
declare c bigint;
begin
  perform set_config('role', r, false); perform set_config('request.jwt.claim.sub', coalesce(u::text,''), false);
  execute 'select count(*) from (' || q || ') x' into c;
  perform set_config('role', 'postgres', false); return c;
end $$;
create function check_denied(name text, q text, r text, u uuid) returns void language plpgsql as $$
declare a text := try(q, r, u);
begin insert into results(name, expected, actual, pass) values (name, 'denied', left(a, 90), a like 'DENIED%'); end $$;
create function check_ok(name text, q text, r text, u uuid) returns void language plpgsql as $$
declare a text := try(q, r, u);
begin insert into results(name, expected, actual, pass) values (name, 'ok', left(a, 90), a = 'ok'); end $$;
create function check_cnt(name text, q text, r text, u uuid, want bigint) returns void language plpgsql as $$
declare a bigint := cnt(q, r, u);
begin insert into results(name, expected, actual, pass) values (name, want::text, a::text, a = want); end $$;

-- users
insert into auth.users(id,email,raw_user_meta_data) values
 ('a0000000-0000-0000-0000-00000000000a','alice@x','{"full_name":"Alice Pro","role":"professional"}'),
 ('b0000000-0000-0000-0000-00000000000b','bob@x','{"full_name":"Bob Pro","role":"professional"}'),
 ('c0000000-0000-0000-0000-00000000000c','rev@x','{"full_name":"Rita Reviewer","role":"reviewer"}'),
 ('d0000000-0000-0000-0000-00000000000d','emp@x','{"full_name":"Eve Employer","role":"employer","organisation":"Acme"}');
select check_cnt('signup with role=reviewer is downgraded to professional', $q$select 1 from profiles where id='c0000000-0000-0000-0000-00000000000c' and role='professional'$q$, 'postgres', null, 1);
update profiles set role='reviewer' where id='c0000000-0000-0000-0000-00000000000c';  -- admin grant

\set A '''a0000000-0000-0000-0000-00000000000a'''
\set B '''b0000000-0000-0000-0000-00000000000b'''
\set R '''c0000000-0000-0000-0000-00000000000c'''
\set E '''d0000000-0000-0000-0000-00000000000d'''

select check_denied('professional cannot make self reviewer', format($q$update profiles set role='reviewer' where id=%L$q$, :A), 'authenticated', :A::uuid);
select check_ok('professional can rename self', format($q$update profiles set full_name='Alice P' where id=%L$q$, :A), 'authenticated', :A::uuid);
select check_denied('client cannot insert profiles row', format($q$insert into profiles(id,role,full_name) values (gen_random_uuid(),'reviewer','x')$q$), 'authenticated', :A::uuid);
select check_ok('alice creates public-profile row (private)', format($q$insert into professional_profiles(user_id,slug,display_name,headline,is_public) values (%L,'alice-pro','Alice','Dev',false)$q$, :A), 'authenticated', :A::uuid);
select check_ok('bob creates profile row (private)', format($q$insert into professional_profiles(user_id,slug,display_name,headline,is_public) values (%L,'bob-pro','Bob','Designer',false)$q$, :B), 'authenticated', :B::uuid);
select check_denied('employer cannot create professional profile', format($q$insert into professional_profiles(user_id,slug,display_name) values (%L,'eve-x','Eve')$q$, :E), 'authenticated', :E::uuid);
select try(format($q$update professional_profiles set headline='hacked' where user_id=%L$q$, :B), 'authenticated', :A::uuid) as _;
select check_cnt('alice update of bob profile changed nothing', $q$select 1 from professional_profiles where headline='hacked'$q$, 'postgres', null, 0);
select check_cnt('anon sees 0 private profiles', 'select 1 from professional_profiles', 'anon', null, 0);
select check_cnt('bob cannot see alice private profile', format($q$select 1 from professional_profiles where user_id=%L$q$, :A), 'authenticated', :B::uuid, 0);

select check_ok('alice saves private details', format($q$insert into profile_private(user_id,phone) values (%L,'+254700')$q$, :A), 'authenticated', :A::uuid);
select check_cnt('bob cannot read alice private details', 'select 1 from profile_private', 'authenticated', :B::uuid, 0);
select check_cnt('anon cannot read private details', 'select 1 from profile_private', 'anon', null, 0);
select check_cnt('reviewer cannot read private details', 'select 1 from profile_private', 'authenticated', :R::uuid, 0);

select check_ok('alice adds project', format($q$insert into projects(id,user_id,title,description,is_public) values ('11111111-1111-1111-1111-111111111111',%L,'Site','A responsive website project',false)$q$, :A), 'authenticated', :A::uuid);
select check_denied('employer cannot add project', format($q$insert into projects(user_id,title,description) values (%L,'Nope','Not allowed at all')$q$, :E), 'authenticated', :E::uuid);
select check_denied('bob cannot add project as alice', format($q$insert into projects(user_id,title,description) values (%L,'Fake','Impersonation attempt')$q$, :A), 'authenticated', :B::uuid);
select check_cnt('bob cannot see alice private project', 'select 1 from projects', 'authenticated', :B::uuid, 0);
select check_cnt('reviewer cannot see unsubmitted project', 'select 1 from projects', 'authenticated', :R::uuid, 0);
select try($q$update projects set title='pwned' where id='11111111-1111-1111-1111-111111111111'$q$, 'authenticated', :B::uuid);
select check_cnt('bob update of alice project changed nothing', $q$select 1 from projects where title='pwned'$q$, 'postgres', null, 0);
select check_denied('bob cannot request review for alice project', format($q$insert into submissions(user_id,kind,project_id) values (%L,'project','11111111-1111-1111-1111-111111111111')$q$, :B), 'authenticated', :B::uuid);

select check_ok('alice requests project review', format($q$insert into submissions(id,user_id,kind,project_id) values ('22222222-2222-2222-2222-222222222222',%L,'project','11111111-1111-1111-1111-111111111111')$q$, :A), 'authenticated', :A::uuid);
select check_denied('duplicate pending review blocked', format($q$insert into submissions(user_id,kind,project_id) values (%L,'project','11111111-1111-1111-1111-111111111111')$q$, :A), 'authenticated', :A::uuid);
select check_denied('alice cannot insert pre-reviewed submission', format($q$insert into submissions(user_id,kind,project_id,status) values (%L,'project','11111111-1111-1111-1111-111111111111','reviewed')$q$, :A), 'authenticated', :A::uuid);
select check_denied('alice cannot set own submission status', $q$update submissions set status='reviewed' where id='22222222-2222-2222-2222-222222222222'$q$, 'authenticated', :A::uuid);
select check_cnt('reviewer sees pending submission', 'select 1 from submissions', 'authenticated', :R::uuid, 1);
select check_cnt('reviewer can now see submitted project', 'select 1 from projects', 'authenticated', :R::uuid, 1);
select check_cnt('bob cannot see alice submission', 'select 1 from submissions', 'authenticated', :B::uuid, 0);
select check_cnt('anon cannot see submissions', 'select 1 from submissions', 'anon', null, 0);

-- assessment
select check_cnt('anon can read assessment catalogue (titles)', 'select 1 from assessments', 'anon', null, 4);
select check_denied('client cannot modify assessments', $q$update assessments set title='x'$q$, 'authenticated', :A::uuid);
select check_ok('alice submits assessment', format($q$insert into submissions(id,user_id,kind,assessment_id,response_text,share_publicly) select '33333333-3333-3333-3333-333333333333',%L,'assessment',id,'My answer',true from assessments limit 1$q$, :A), 'authenticated', :A::uuid);

-- reviews
select check_denied('professional cannot insert review', format($q$insert into reviews(submission_id,reviewer_id,score_technical,score_completeness,score_clarity,score_professional,overall,feedback) values ('22222222-2222-2222-2222-222222222222',%L,4,4,4,4,'meets_standard','Self-review attempt, should fail')$q$, :A), 'authenticated', :A::uuid);
select check_denied('employer cannot insert review', format($q$insert into reviews(submission_id,reviewer_id,score_technical,score_completeness,score_clarity,score_professional,overall,feedback) values ('22222222-2222-2222-2222-222222222222',%L,4,4,4,4,'meets_standard','Employer attempt, should fail')$q$, :E), 'authenticated', :E::uuid);
select check_denied('reviewer cannot spoof another reviewer_id', format($q$insert into reviews(submission_id,reviewer_id,score_technical,score_completeness,score_clarity,score_professional,overall,feedback) values ('22222222-2222-2222-2222-222222222222',%L,4,4,4,4,'meets_standard','Spoofed reviewer id, should fail')$q$, :B), 'authenticated', :R::uuid);
select check_denied('rubric score out of range rejected', format($q$insert into reviews(submission_id,reviewer_id,score_technical,score_completeness,score_clarity,score_professional,overall,feedback) values ('22222222-2222-2222-2222-222222222222',%L,9,4,4,4,'meets_standard','Out of range score, should fail')$q$, :R), 'authenticated', :R::uuid);
select check_ok('reviewer saves review', format($q$insert into reviews(submission_id,reviewer_id,score_technical,score_completeness,score_clarity,score_professional,overall,feedback) values ('22222222-2222-2222-2222-222222222222',%L,4,3,3,4,'meets_standard','Clean semantic markup and solid responsive layout.')$q$, :R), 'authenticated', :R::uuid);
select check_cnt('submission marked reviewed by trigger', $q$select 1 from submissions where id='22222222-2222-2222-2222-222222222222' and status='reviewed'$q$, 'postgres', null, 1);
select check_cnt('reviewer name/date stamped server-side', $q$select 1 from reviews where reviewer_name='Rita Reviewer' and reviewed_at is not null$q$, 'postgres', null, 1);
select check_denied('second review on same submission blocked', format($q$insert into reviews(submission_id,reviewer_id,score_technical,score_completeness,score_clarity,score_professional,overall,feedback) values ('22222222-2222-2222-2222-222222222222',%L,1,1,1,1,'needs_improvement','Second review attempt, should fail')$q$, :R), 'authenticated', :R::uuid);
select check_denied('alice cannot edit review feedback', $q$update reviews set feedback='Amazing!! best ever ever ever' $q$, 'authenticated', :A::uuid);
select check_denied('alice cannot delete review', $q$delete from reviews$q$, 'authenticated', :A::uuid);
select check_denied('reviewer cannot edit saved review', $q$update reviews set overall='developing'$q$, 'authenticated', :R::uuid);
select check_cnt('alice can read her own review', 'select 1 from reviews', 'authenticated', :A::uuid, 1);
select check_cnt('bob cannot read alice review', 'select 1 from reviews', 'authenticated', :B::uuid, 0);
select check_cnt('anon cannot read review while profile private', 'select 1 from reviews', 'anon', null, 0);
select try($q$delete from submissions where id='22222222-2222-2222-2222-222222222222'$q$, 'authenticated', :A::uuid);
select check_cnt('alice cannot delete a reviewed submission', $q$select 1 from submissions where id='22222222-2222-2222-2222-222222222222'$q$, 'postgres', null, 1);

-- reviewer self-review block
select check_denied('reviewer cannot create submissions (professionals only)', format($q$insert into submissions(user_id,kind,assessment_id) select %L,'assessment',id from assessments limit 1$q$, :R), 'authenticated', :R::uuid);

-- publishing
select check_ok('alice makes profile public', format($q$update professional_profiles set is_public=true where user_id=%L$q$, :A), 'authenticated', :A::uuid);
select check_cnt('anon sees public profile only', 'select 1 from professional_profiles', 'anon', null, 1);
select check_cnt('anon does not see private project yet', 'select 1 from projects', 'anon', null, 0);
select check_cnt('anon cannot see review of non-public project', 'select 1 from reviews', 'anon', null, 0);
select check_ok('alice makes project public', $q$update projects set is_public=true where id='11111111-1111-1111-1111-111111111111'$q$, 'authenticated', :A::uuid);
select check_cnt('anon cannot see public project without login', 'select 1 from projects', 'anon', null, 0);
select check_cnt('employer sees public project', 'select 1 from projects', 'authenticated', :E::uuid, 1);
select check_cnt('anon cannot see review without login', 'select 1 from reviews', 'anon', null, 0);
select check_cnt('employer sees review for public reviewed project', 'select 1 from reviews', 'authenticated', :E::uuid, 1);
select check_cnt('anon cannot see submissions without login', 'select 1 from submissions', 'anon', null, 0);
select check_cnt('employer sees only reviewed public submissions', 'select 1 from submissions', 'authenticated', :E::uuid, 1);
select check_cnt('anon cannot read profiles (accounts) table', 'select 1 from profiles', 'anon', null, 0);
select check_cnt('employer cannot read others accounts', 'select 1 from profiles', 'authenticated', :E::uuid, 1);
select check_denied('anon cannot insert anything', $q$insert into projects(user_id,title,description) values (gen_random_uuid(),'anon','anon attempt text')$q$, 'anon', null);

-- evidence files + storage
select check_ok('alice uploads object in own folder', $q$insert into storage.objects(bucket_id,name) values ('evidence','a0000000-0000-0000-0000-00000000000a/abc-shot.png')$q$, 'authenticated', :A::uuid);
select check_denied('alice cannot upload into bob folder', $q$insert into storage.objects(bucket_id,name) values ('evidence','b0000000-0000-0000-0000-00000000000b/evil.png')$q$, 'authenticated', :A::uuid);
select check_denied('employer cannot upload evidence', $q$insert into storage.objects(bucket_id,name) values ('evidence','d0000000-0000-0000-0000-00000000000d/x.png')$q$, 'authenticated', :E::uuid);
select check_ok('alice registers file metadata', format($q$insert into evidence_files(user_id,project_id,storage_path,file_name,mime_type,size_bytes) values (%L,'11111111-1111-1111-1111-111111111111','a0000000-0000-0000-0000-00000000000a/abc-shot.png','shot.png','image/png',1234)$q$, :A), 'authenticated', :A::uuid);
select check_denied('file metadata with foreign path rejected', format($q$insert into evidence_files(user_id,project_id,storage_path,file_name,mime_type,size_bytes) values (%L,'11111111-1111-1111-1111-111111111111','b0000000-0000-0000-0000-00000000000b/x.png','x.png','image/png',10)$q$, :A), 'authenticated', :A::uuid);
select check_denied('file over 5MB rejected by schema', format($q$insert into evidence_files(user_id,project_id,storage_path,file_name,mime_type,size_bytes) values (%L,'11111111-1111-1111-1111-111111111111','a0000000-0000-0000-0000-00000000000a/big.png','big.png','image/png',6000000)$q$, :A), 'authenticated', :A::uuid);
select check_cnt('file metadata of a public project is visible to other users', 'select 1 from evidence_files', 'authenticated', :B::uuid, 1);
select check_cnt('anon cannot open file without login', $q$select 1 from storage.objects where bucket_id='evidence'$q$, 'anon', null, 0);
select check_cnt('employer can open file of public reviewed project', $q$select 1 from storage.objects where bucket_id='evidence'$q$, 'authenticated', :E::uuid, 1);
update projects set is_public=false where id='11111111-1111-1111-1111-111111111111';
select check_cnt('employer cannot open file once project is private', $q$select 1 from storage.objects where bucket_id='evidence'$q$, 'authenticated', :E::uuid, 0);
select check_cnt('bob cannot open alice private file', $q$select 1 from storage.objects where bucket_id='evidence'$q$, 'authenticated', :B::uuid, 0);
select check_cnt('reviewer can open evidence', $q$select 1 from storage.objects where bucket_id='evidence'$q$, 'authenticated', :R::uuid, 1);
select check_cnt('alice can open own file', $q$select 1 from storage.objects where bucket_id='evidence'$q$, 'authenticated', :A::uuid, 1);
select try($q$delete from storage.objects where bucket_id='evidence'$q$, 'authenticated', :B::uuid);
select check_cnt('alice object still exists after bob delete attempt', $q$select 1 from storage.objects$q$, 'postgres', null, 1);

-- work details tests
select check_ok('alice can save work details with rate', format($q$update professional_profiles set availability='available_now', work_preference='remote', experience_years=5, experience='5 yrs exp', education='BSc CS', languages='{"English","Swahili"}', expected_rate=25.00, rate_currency='USD', rate_period='hour', is_public=true where user_id=%L$q$, :A), 'authenticated', :A::uuid);
select check_denied('rate without currency/period rejected', format($q$update professional_profiles set expected_rate=50.00, rate_currency=null, rate_period=null where user_id=%L$q$, :A), 'authenticated', :A::uuid);
select check_denied('invalid availability rejected', format($q$update professional_profiles set availability='whenever' where user_id=%L$q$, :A), 'authenticated', :A::uuid);
select check_denied('negative rate rejected', format($q$update professional_profiles set expected_rate=-10.00 where user_id=%L$q$, :A), 'authenticated', :A::uuid);
select check_denied('bad currency code rejected', format($q$update professional_profiles set rate_currency='dollars' where user_id=%L$q$, :A), 'authenticated', :A::uuid);
select check_denied('more than 10 languages rejected', format($q$update professional_profiles set languages='{"1","2","3","4","5","6","7","8","9","10","11"}' where user_id=%L$q$, :A), 'authenticated', :A::uuid);
select check_cnt('anon can read work details of public profile', format($q$select 1 from professional_profiles where user_id=%L and availability='available_now' and expected_rate=25.00$q$, :A), 'anon', null, 1);
select check_denied('bob cannot update alice work details', format($q$update professional_profiles set availability='unavailable' where user_id=%L$q$, :A), 'authenticated', :B::uuid);
update professional_profiles set is_public=false where user_id='a0000000-0000-0000-0000-00000000000a';
select check_cnt('anon cannot see work details once profile is private', format($q$select 1 from professional_profiles where user_id=%L$q$, :A), 'anon', null, 0);
update professional_profiles set is_public=true where user_id='a0000000-0000-0000-0000-00000000000a';

select n, pass, name, case when pass then '' else 'expected '||expected||' got '||actual end as detail from results order by n;
select count(*) filter (where pass) as passed, count(*) filter (where not pass) as failed from results;
