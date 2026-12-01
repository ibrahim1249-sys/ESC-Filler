\set ON_ERROR_STOP 0
\c esc
insert into auth.users values ('a0000000-0000-0000-0000-000000000001','owner@example.com'),('bbbbbbbb-0000-0000-0000-000000000002','other@example.org'),('cccccccc-0000-0000-0000-000000000003','inspector@example.com');
create or replace function pg_temp.as_user(uid text, email text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', uid, false); perform set_config('request.jwt.claims', json_build_object('sub',uid,'email',email)::text, false); end $$;

-- The owner creates a company
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001','owner@example.com'); set role authenticated;
select public.create_company('Sample Co', 'Pat') as owner_co \gset
insert into public.records(company_id, kind, id, data, updated_at) values (:'owner_co','site','4001','{"name":"Sample Meadows"}','2026-12-01 10:00');
insert into public.records(company_id, kind, id, data, updated_at) values (:'owner_co','trip','t1','{"date":"x"}','2026-12-01 10:00');
insert into public.invites(company_id, email) values (:'owner_co','inspector@example.com') returning id as inv \gset
reset role;

-- An outsider (other company) cannot see the owner's data, cannot write into it
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002','other@example.org'); set role authenticated;
select 'T1 outsider sees owner records (expect 0):', count(*) from public.records;
select 'T2 outsider sees owner company (expect 0):', count(*) from public.companies;
insert into public.records(company_id, kind, id, data) values (:'owner_co','site','hack','{}');
select 'T3 outsider accept inspector invite (expect error)'; select public.accept_invite(:'inv');
reset role;

-- The inspector accepts invite, sees site but not the owner's private trip
select pg_temp.as_user('cccccccc-0000-0000-0000-000000000003','inspector@example.com'); set role authenticated;
select 'T4 inspector sees invite (expect 1):', count(*) from public.invites;
select public.accept_invite(:'inv', 'Sam');
select 'T5 inspector sees records (expect 1 = site only):', count(*), string_agg(kind,',') from public.records;
-- last write wins: inspector edits with newer time, then a stale offline edit arrives
insert into public.records(company_id, kind, id, data, updated_at) values (:'owner_co','site','4001','{"name":"Sample Meadows Ph2"}','2026-12-01 12:00')
  on conflict (company_id, kind, id) do update set data = excluded.data, updated_at = excluded.updated_at, deleted = excluded.deleted;
insert into public.records(company_id, kind, id, data, updated_at) values (:'owner_co','site','4001','{"name":"STALE"}','2026-12-01 11:00')
  on conflict (company_id, kind, id) do update set data = excluded.data, updated_at = excluded.updated_at, deleted = excluded.deleted;
select 'T6 newest kept (expect Sample Meadows Ph2):', data->>'name', updated_by = 'cccccccc-0000-0000-0000-000000000003'::uuid as by_inspector from public.records where id='4001';
select 'T7 inspector (inspector) cannot invite (expect error)'; insert into public.invites(company_id,email) values (:'owner_co','x@y.ca');
select 'T8 inspector cannot promote self'; update public.members set role='owner' where user_id = auth.uid();
select 'T8 role still inspector:', role from public.members where user_id = auth.uid();
select 'T9 photo path in own company ok'; insert into storage.objects(bucket_id,name) values ('photos', :'owner_co' || '/p1.jpg');
select 'T10 photo path in other company (expect error)'; insert into storage.objects(bucket_id,name) values ('photos', gen_random_uuid()::text || '/p2.jpg');
reset role;

-- The owner cannot delete account while The inspector is in the company; after removing The inspector he can
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001','owner@example.com'); set role authenticated;
select 'T11 delete blocked (expect error)'; select public.delete_my_account();
delete from public.members where user_id = 'cccccccc-0000-0000-0000-000000000003';
select 'T12 delete ok'; select public.delete_my_account();
reset role;
select 'T13 after delete: users, companies, records (expect 2,0,0):', (select count(*) from auth.users), (select count(*) from public.companies), (select count(*) from public.records);
