-- CRM Vitriin · 1/3 · socle de sécurité
-- Rien n'est lisible sans (1) session valide, (2) second facteur validé (aal2), (3) ligne active dans public.members.

create extension if not exists citext with schema extensions;
create extension if not exists unaccent with schema extensions;

-- Fonctions internes, hors du schéma exposé par l'API.
create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to authenticated;

-- Fermé par défaut : aucun droit automatique sur ce qui sera créé ensuite dans public.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;

-- ---------------------------------------------------------------- membres (liste d'accès)
create table public.members (
  id uuid primary key default gen_random_uuid(),
  email extensions.citext not null unique check (char_length(email::text) between 3 and 200),
  full_name text not null default '' check (char_length(full_name) <= 120),
  role text not null default 'membre' check (role in ('admin', 'membre')),
  active boolean not null default true,
  user_id uuid unique references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
alter table public.members enable row level security;
comment on table public.members is 'Liste d''accès du CRM : seule une adresse présente et active ici peut créer un compte et lire des données.';

create function app.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.user_id = (select auth.uid()) and m.active
  );
$$;

create function app.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.user_id = (select auth.uid()) and m.active and m.role = 'admin'
  );
$$;

-- Second facteur validé pour la session en cours.
create function app.mfa_ok() returns boolean
language sql stable set search_path = '' as $$
  select coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2';
$$;

-- Inscription fermée : un compte ne se crée que pour une adresse invitée.
create function app.enforce_allowlist() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null or not exists (
    select 1 from public.members m
    where m.email = new.email::extensions.citext and m.active
  ) then
    raise exception 'inscription_non_autorisee' using errcode = '42501';
  end if;
  return new;
end;
$$;

create function app.link_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.members m
     set user_id = new.id
   where m.email = new.email::extensions.citext and m.user_id is null;
  return new;
end;
$$;

create trigger crm_allowlist before insert on auth.users
  for each row execute function app.enforce_allowlist();
create trigger crm_link_member after insert on auth.users
  for each row execute function app.link_member();

-- Il reste toujours au moins un administrateur actif.
create function app.guard_last_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_loses_admin boolean;
begin
  if not (old.role = 'admin' and old.active) then
    return coalesce(new, old);
  end if;
  if tg_op = 'DELETE' then
    v_loses_admin := true;
  else
    v_loses_admin := (new.role <> 'admin' or not new.active);
  end if;
  if v_loses_admin and not exists (
    select 1 from public.members m
    where m.id <> old.id and m.role = 'admin' and m.active
  ) then
    raise exception 'dernier_administrateur' using errcode = '23514';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger members_guard before update or delete on public.members
  for each row execute function app.guard_last_admin();

-- ---------------------------------------------------------------- journal d'audit
create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  actor_email text,
  action text not null,
  table_name text not null,
  row_id uuid,
  changes jsonb
);
alter table public.audit_log enable row level security;
create index audit_log_at_idx on public.audit_log (at desc);
create index audit_log_row_idx on public.audit_log (table_name, row_id);
comment on table public.audit_log is 'Journal inaltérable : écrit par déclencheur, lisible par les administrateurs, jamais modifiable.';

create function app.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_changes jsonb;
  v_id uuid;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, jsonb_build_array(o.value, n.value))
      into v_changes
      from jsonb_each(to_jsonb(new)) n
      join jsonb_each(to_jsonb(old)) o using (key)
     where n.value is distinct from o.value and n.key <> 'updated_at';
    if v_changes is null then
      return new;
    end if;
    v_id := new.id;
  elsif tg_op = 'DELETE' then
    v_changes := to_jsonb(old);
    v_id := old.id;
  else
    v_id := new.id;
  end if;

  insert into public.audit_log (actor, actor_email, action, table_name, row_id, changes)
  values ((select auth.uid()), (select auth.jwt() ->> 'email'), lower(tg_op), tg_table_name, v_id, v_changes);

  return coalesce(new, old);
end;
$$;

create trigger members_audit after insert or update or delete on public.members
  for each row execute function app.audit();

-- Action hors table (import, export) tracée depuis l'application.
create function public.log_event(p_action text, p_details jsonb default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (app.is_member() and app.mfa_ok()) then
    raise exception 'acces_refuse' using errcode = '42501';
  end if;
  insert into public.audit_log (actor, actor_email, action, table_name, changes)
  values ((select auth.uid()), (select auth.jwt() ->> 'email'), left(p_action, 60), 'application', p_details);
end;
$$;

-- ---------------------------------------------------------------- droits
revoke all on all functions in schema app from public, anon, authenticated;
grant execute on function app.is_member(), app.is_admin(), app.mfa_ok() to authenticated;

revoke all on function public.log_event(text, jsonb) from public, anon, authenticated;
grant execute on function public.log_event(text, jsonb) to authenticated;

revoke all on public.members, public.audit_log from anon, authenticated;
grant select, insert, update, delete on public.members to authenticated;
-- Le journal se lit, il ne s'écrit ni ne se corrige, même pour un administrateur.
grant select on public.audit_log to authenticated;

-- ---------------------------------------------------------------- règles d'accès (RLS)
-- Verrou restrictif : sans second facteur validé, aucune ligne, sur aucune table.
create policy mfa_required on public.members as restrictive for all to authenticated
  using ((select app.mfa_ok())) with check ((select app.mfa_ok()));
create policy mfa_required on public.audit_log as restrictive for all to authenticated
  using ((select app.mfa_ok())) with check ((select app.mfa_ok()));

create policy members_select on public.members for select to authenticated
  using ((select app.is_member()));
create policy members_insert on public.members for insert to authenticated
  with check ((select app.is_admin()));
create policy members_update on public.members for update to authenticated
  using ((select app.is_admin())) with check ((select app.is_admin()));
create policy members_delete on public.members for delete to authenticated
  using ((select app.is_admin()));

create policy audit_select on public.audit_log for select to authenticated
  using ((select app.is_admin()));
