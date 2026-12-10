-- CRM Vitriin · photos de profil des membres.
-- Une photo par membre. L'application ne stocke jamais le fichier reçu : elle le redessine en carré de 256 px
-- et le réencode en WebP avant de l'écrire ici. Tous les membres voient les photos. Chacun gère la sienne,
-- un administrateur peut gérer celle des autres.

-- Ligne d'accès de la personne connectée (null si elle n'est pas membre actif).
create function app.my_member_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select m.id from public.members m where m.user_id = (select auth.uid()) and m.active;
$$;
revoke all on function app.my_member_id() from public, anon, authenticated;
grant execute on function app.my_member_id() to authenticated;

create table public.member_photos (
  member_id uuid primary key references public.members (id) on delete cascade,
  data bytea not null check (octet_length(data) between 30 and 100000),
  updated_at timestamptz not null default now()
);
alter table public.member_photos enable row level security;
comment on table public.member_photos is 'Photo de profil d''un membre : WebP 256 px produit par l''application, jamais le fichier d''origine.';

create trigger member_photos_touch before insert or update on public.member_photos
  for each row execute function app.touch_updated_at();

-- Trace au journal d'audit, sans l'image : qui a changé quelle photo, et son poids.
create function app.audit_photo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (actor, actor_email, action, table_name, row_id, changes)
  values (
    (select auth.uid()),
    (select auth.jwt() ->> 'email'),
    lower(tg_op),
    tg_table_name,
    case when tg_op = 'DELETE' then old.member_id else new.member_id end,
    case when tg_op = 'DELETE' then null else jsonb_build_object('octets', octet_length(new.data)) end
  );
  return coalesce(new, old);
end;
$$;
revoke all on function app.audit_photo() from public, anon, authenticated;

create trigger member_photos_audit after insert or update or delete on public.member_photos
  for each row execute function app.audit_photo();

revoke all on public.member_photos from anon, authenticated;
grant select, insert, update, delete on public.member_photos to authenticated;

create policy mfa_required on public.member_photos as restrictive for all to authenticated
  using ((select app.mfa_ok())) with check ((select app.mfa_ok()));
create policy member_photos_select on public.member_photos for select to authenticated
  using ((select app.is_member()));
create policy member_photos_insert on public.member_photos for insert to authenticated
  with check ((select app.is_admin()) or member_id = (select app.my_member_id()));
create policy member_photos_update on public.member_photos for update to authenticated
  using ((select app.is_admin()) or member_id = (select app.my_member_id()))
  with check ((select app.is_admin()) or member_id = (select app.my_member_id()));
create policy member_photos_delete on public.member_photos for delete to authenticated
  using ((select app.is_admin()) or member_id = (select app.my_member_id()));
