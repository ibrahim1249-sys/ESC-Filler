-- ESC Filler cloud schema (Supabase / Postgres)
-- Paste this whole file into Supabase: SQL Editor > New query > Run.
-- Safe to run once on a new project.
--
-- Model: every company has members (owner / admin / inspector). All app data
-- (sites, deficiency log, history, water samples, ...) is stored as small JSON
-- "records" that belong to one company. Row-level security makes sure people
-- only ever see records of companies they belong to. Photos live in the
-- private "photos" storage bucket under <company_id>/<photo_id>.jpg.

create extension if not exists pgcrypto;

-- ---------- tables ----------
create table if not exists public.companies (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(name) between 1 and 120),
  created_by  uuid not null default auth.uid(),
  created_at  timestamptz not null default now(),
  plan        text not null default 'trial',
  profile     jsonb not null default '{}'::jsonb   -- shared company details (address, phone, report options)
);

create table if not exists public.members (
  company_id  uuid not null references public.companies(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        text not null default 'inspector' check (role in ('owner','admin','inspector')),
  name        text,
  email       text,
  created_at  timestamptz not null default now(),
  primary key (company_id, user_id)
);
create index if not exists members_user_idx on public.members(user_id);

create table if not exists public.invites (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.companies(id) on delete cascade,
  company_name text,                                  -- shown to the invited person before they join
  email       text not null,
  role        text not null default 'inspector' check (role in ('admin','inspector')),
  created_by  uuid not null default auth.uid(),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz,
  accepted_by uuid
);
create index if not exists invites_email_idx on public.invites(lower(email));

create sequence if not exists public.records_seq;
create table if not exists public.records (
  company_id  uuid not null references public.companies(id) on delete cascade,
  kind        text not null check (kind in ('site','log','history','water','lastControls','trip','template')),
  id          text not null check (length(id) between 1 and 200),
  data        jsonb,
  deleted     boolean not null default false,
  owner       uuid not null default auth.uid(),       -- who created it (trips are private to their owner)
  updated_by  uuid not null default auth.uid(),
  updated_at  timestamptz not null default now(),     -- client edit time, used for last-write-wins
  seq         bigint not null default nextval('public.records_seq'),  -- server order, used as the sync cursor
  primary key (company_id, kind, id)
);
create index if not exists records_seq_idx on public.records(company_id, seq);

-- ---------- helpers ----------
create or replace function public.is_member(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where company_id = cid and user_id = auth.uid());
$$;

create or replace function public.is_admin(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where company_id = cid and user_id = auth.uid() and role in ('owner','admin'));
$$;

-- Every write gets a fresh server sequence number and the writer's id.
-- Last-write-wins: an older client edit never overwrites a newer one.
create or replace function public.records_before_write()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if new.updated_at < old.updated_at then
      return null;                       -- stale edit from an offline phone: keep the newer row
    end if;
    new.owner := old.owner;              -- ownership never changes
  end if;
  new.seq := nextval('public.records_seq');
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end $$;
drop trigger if exists records_before_write on public.records;
create trigger records_before_write before insert or update on public.records
  for each row execute function public.records_before_write();

-- ---------- row-level security ----------
alter table public.companies enable row level security;
alter table public.members   enable row level security;
alter table public.invites   enable row level security;
alter table public.records   enable row level security;

drop policy if exists companies_read on public.companies;
create policy companies_read on public.companies for select using (public.is_member(id));
drop policy if exists companies_update on public.companies;
create policy companies_update on public.companies for update using (public.is_admin(id)) with check (public.is_admin(id));
-- companies are created through create_company() below, never directly.

drop policy if exists members_read on public.members;
create policy members_read on public.members for select using (public.is_member(company_id));
drop policy if exists members_update on public.members;
create policy members_update on public.members for update
  using (public.is_admin(company_id) or user_id = auth.uid())
  with check (public.is_admin(company_id) or (user_id = auth.uid() and role = (select m.role from public.members m where m.company_id = members.company_id and m.user_id = auth.uid())));
drop policy if exists members_delete on public.members;
create policy members_delete on public.members for delete
  using ((public.is_admin(company_id) and role <> 'owner') or (user_id = auth.uid() and role <> 'owner'));

drop policy if exists invites_admin on public.invites;
create policy invites_admin on public.invites for all using (public.is_admin(company_id)) with check (public.is_admin(company_id));
drop policy if exists invites_mine on public.invites;
create policy invites_mine on public.invites for select
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) and accepted_at is null and expires_at > now());

drop policy if exists records_read on public.records;
create policy records_read on public.records for select
  using (public.is_member(company_id) and (kind <> 'trip' or owner = auth.uid()));
drop policy if exists records_insert on public.records;
create policy records_insert on public.records for insert
  with check (public.is_member(company_id) and owner = auth.uid());
drop policy if exists records_update on public.records;
create policy records_update on public.records for update
  using (public.is_member(company_id) and (kind <> 'trip' or owner = auth.uid()))
  with check (public.is_member(company_id));
-- no delete policy: records are soft-deleted (deleted = true) so other phones learn about it.

-- ---------- actions the app calls ----------
create or replace function public.create_company(company_name text, my_name text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  insert into public.companies(name, created_by) values (company_name, auth.uid()) returning id into cid;
  insert into public.members(company_id, user_id, role, name, email)
    values (cid, auth.uid(), 'owner', my_name, auth.jwt() ->> 'email');
  return cid;
end $$;

create or replace function public.accept_invite(invite_id uuid, my_name text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare inv public.invites;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into inv from public.invites where id = invite_id for update;
  if inv.id is null or inv.accepted_at is not null or inv.expires_at < now() then raise exception 'This invite is no longer valid'; end if;
  if lower(inv.email) <> lower(coalesce(auth.jwt() ->> 'email', '')) then raise exception 'This invite was sent to a different email address'; end if;
  insert into public.members(company_id, user_id, role, name, email)
    values (inv.company_id, auth.uid(), inv.role, my_name, inv.email)
    on conflict (company_id, user_id) do nothing;
  update public.invites set accepted_at = now(), accepted_by = auth.uid() where id = inv.id;
  return inv.company_id;
end $$;

create or replace function public.transfer_ownership(cid uuid, new_owner uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.members where company_id = cid and user_id = auth.uid() and role = 'owner') then raise exception 'Only the owner can do this'; end if;
  if not exists (select 1 from public.members where company_id = cid and user_id = new_owner) then raise exception 'That person is not in this company'; end if;
  update public.members set role = 'owner' where company_id = cid and user_id = new_owner;
  update public.members set role = 'admin' where company_id = cid and user_id = auth.uid();
end $$;

-- Apple requires an in-app way to delete your account.
-- Companies you own alone are deleted with all their records. (The app removes
-- their photos from storage first.) Companies with other members must be handed
-- to someone else first.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if exists (
    select 1 from public.members m
    where m.user_id = uid and m.role = 'owner'
      and exists (select 1 from public.members o where o.company_id = m.company_id and o.user_id <> uid)
  ) then
    raise exception 'You own a company with other members. Make someone else the owner first.';
  end if;
  delete from public.companies c where exists (select 1 from public.members m where m.company_id = c.id and m.user_id = uid and m.role = 'owner');
  delete from public.members where user_id = uid;
  delete from auth.users where id = uid;
end $$;

revoke all on function public.create_company(text, text) from public, anon;
revoke all on function public.accept_invite(uuid, text) from public, anon;
revoke all on function public.transfer_ownership(uuid, uuid) from public, anon;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.create_company(text, text) to authenticated;
grant execute on function public.accept_invite(uuid, text) to authenticated;
grant execute on function public.transfer_ownership(uuid, uuid) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
grant usage on sequence public.records_seq to authenticated;
grant select, insert, update on public.records to authenticated;
grant select, update on public.companies to authenticated;
grant select, update, delete on public.members to authenticated;
grant select, insert, update, delete on public.invites to authenticated;

-- ---------- photo storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists photos_read on storage.objects;
create policy photos_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists photos_write on storage.objects;
create policy photos_write on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists photos_delete on storage.objects;
create policy photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and public.is_admin(((storage.foldername(name))[1])::uuid));
