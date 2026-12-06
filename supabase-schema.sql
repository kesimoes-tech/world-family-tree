-- Atlas Family World — banco multiusuário com isolamento por família.
-- Execute este arquivo no SQL Editor do Supabase.
create extension if not exists pgcrypto;

create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.family_members (
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'contributor' check (role in ('owner','editor','contributor','viewer')),
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id)
);

create table if not exists public.people (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists people_family_id_idx on public.people(family_id);

create table if not exists public.family_invitations (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  email text not null,
  role text not null default 'contributor' check (role in ('editor','contributor','viewer')),
  token_hash text not null unique,
  invited_by uuid not null references auth.users(id) on delete restrict,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  family_id uuid not null references public.families(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete restrict,
  action text not null,
  person_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.is_family_member(target_family uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.family_members m where m.family_id = target_family and m.user_id = (select auth.uid()));
$$;

create or replace function public.family_role(target_family uuid)
returns text language sql stable security definer set search_path = '' as $$
  select m.role from public.family_members m where m.family_id = target_family and m.user_id = (select auth.uid()) limit 1;
$$;

create or replace function public.create_family(family_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_family uuid;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária'; end if;
  if char_length(trim(family_name)) < 2 or char_length(trim(family_name)) > 120 then raise exception 'Nome de família inválido'; end if;
  insert into public.families(name, created_by) values (trim(family_name), auth.uid()) returning id into new_family;
  insert into public.family_members(family_id, user_id, role) values (new_family, auth.uid(), 'owner');
  return new_family;
end;
$$;

create or replace function public.create_family_invitation(target_family uuid, invite_email text, invite_role text default 'contributor')
returns text language plpgsql security definer set search_path = '' as $$
declare raw_token text := encode(gen_random_bytes(32), 'hex');
begin
  if public.family_role(target_family) not in ('owner','editor') then raise exception 'Sem permissão para convidar'; end if;
  if invite_role not in ('editor','contributor','viewer') then raise exception 'Papel inválido'; end if;
  if position('@' in invite_email) < 2 or position('.' in split_part(invite_email,'@',2)) < 2 then raise exception 'E-mail inválido'; end if;
  insert into public.family_invitations(family_id,email,role,token_hash,invited_by)
  values (target_family, lower(trim(invite_email)), invite_role, encode(digest(raw_token,'sha256'),'hex'), auth.uid());
  return raw_token;
end;
$$;

create or replace function public.accept_family_invitation(raw_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare invite public.family_invitations%rowtype;
declare current_email text;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária'; end if;
  select lower(email) into current_email from auth.users where id = auth.uid();
  select * into invite from public.family_invitations
   where token_hash = encode(digest(raw_token,'sha256'),'hex') and accepted_at is null and expires_at > now()
   for update;
  if not found then raise exception 'Convite inválido ou expirado'; end if;
  if invite.email <> current_email then raise exception 'O convite pertence a outro e-mail'; end if;
  insert into public.family_members(family_id,user_id,role) values(invite.family_id,auth.uid(),invite.role)
  on conflict (family_id,user_id) do update set role = excluded.role;
  update public.family_invitations set accepted_at = now() where id = invite.id;
  return invite.family_id;
end;
$$;

alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.people enable row level security;
alter table public.family_invitations enable row level security;
alter table public.audit_log enable row level security;

create policy "family members can read families" on public.families for select to authenticated using (public.is_family_member(id));
create policy "owners can update families" on public.families for update to authenticated using (public.family_role(id) = 'owner') with check (public.family_role(id) = 'owner');
create policy "members can read memberships" on public.family_members for select to authenticated using (public.is_family_member(family_id));
create policy "members can read people" on public.people for select to authenticated using (public.is_family_member(family_id));
create policy "editors can insert people" on public.people for insert to authenticated with check (public.family_role(family_id) in ('owner','editor','contributor') and created_by = auth.uid() and updated_by = auth.uid());
create policy "editors can update people" on public.people for update to authenticated using (public.family_role(family_id) in ('owner','editor','contributor')) with check (public.family_role(family_id) in ('owner','editor','contributor') and updated_by = auth.uid());
create policy "owners can delete people" on public.people for delete to authenticated using (public.family_role(family_id) in ('owner','editor'));
create policy "owners can read invitations" on public.family_invitations for select to authenticated using (public.family_role(family_id) in ('owner','editor'));
create policy "members can read audit" on public.audit_log for select to authenticated using (public.is_family_member(family_id));
create policy "members can write audit" on public.audit_log for insert to authenticated with check (public.is_family_member(family_id) and actor_id = auth.uid());

revoke all on public.families, public.family_members, public.people, public.family_invitations, public.audit_log from anon;
grant select, update on public.families to authenticated;
grant select on public.family_members to authenticated;
grant select, insert, update, delete on public.people to authenticated;
grant select on public.family_invitations to authenticated;
grant select, insert on public.audit_log to authenticated;
grant execute on function public.is_family_member(uuid) to authenticated;
grant execute on function public.family_role(uuid) to authenticated;
grant execute on function public.create_family(text) to authenticated;
grant execute on function public.create_family_invitation(uuid,text,text) to authenticated;
grant execute on function public.accept_family_invitation(text) to authenticated;
revoke all on function public.is_family_member(uuid) from public, anon;
revoke all on function public.family_role(uuid) from public, anon;
revoke all on function public.create_family(text) from public, anon;
revoke all on function public.create_family_invitation(uuid,text,text) from public, anon;
revoke all on function public.accept_family_invitation(text) from public, anon;