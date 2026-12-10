-- CRM Vitriin · correctif : adresses comparées sans tenir compte de la casse à l'inscription.
-- Avec un search_path vide, l'égalité propre à citext n'est pas visible : la comparaison retombait sur du texte strict.
-- Trouvé par supabase/tests/securite.sql (essai 04) avant toute mise en ligne.

create or replace function app.enforce_allowlist() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null or not exists (
    select 1 from public.members m
    where lower(m.email::text) = lower(new.email) and m.active
  ) then
    raise exception 'inscription_non_autorisee' using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function app.link_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.members m
     set user_id = new.id
   where lower(m.email::text) = lower(new.email) and m.user_id is null;
  return new;
end;
$$;

revoke all on function app.enforce_allowlist(), app.link_member() from public, anon, authenticated;
