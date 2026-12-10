-- CRM Vitriin · le journal sort de l'API.
-- La fonction qui inscrit un événement applicatif au journal était appelable par tout membre connecté
-- via l'API (signalé par le conseiller de sécurité Supabase). Elle passe dans le schéma interne,
-- hors de portée de l'API, et devient réservée aux administrateurs. L'import l'appelle de l'intérieur.

create function app.log_event(p_action text, p_details jsonb default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (app.is_admin() and app.mfa_ok()) then
    raise exception 'acces_refuse' using errcode = '42501';
  end if;
  insert into public.audit_log (actor, actor_email, action, table_name, changes)
  values ((select auth.uid()), (select auth.jwt() ->> 'email'), left(p_action, 60), 'application', p_details);
end;
$$;

revoke all on function app.log_event(text, jsonb) from public, anon, authenticated;
grant execute on function app.log_event(text, jsonb) to authenticated;

create or replace function public.import_contacts(p_rows jsonb, p_checked_on date default null) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_networks integer;
  v_created integer;
  v_updated integer;
begin
  if not (app.is_admin() and app.mfa_ok()) then
    raise exception 'acces_refuse' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) > 5000 then
    raise exception 'import_invalide' using errcode = '22023';
  end if;

  -- 1. Sociétés absentes du CRM (ni par leur nom, ni par un alias) : créées en « à prospecter ».
  with src as (
    select app.name_key(r.company) as k,
           btrim(regexp_replace(r.company, '\s+', ' ', 'g')) as name
    from jsonb_to_recordset(p_rows) as r(company text)
    where btrim(coalesce(r.company, '')) <> ''
  ), ranked as (
    select k, name, count(*) as n from src group by k, name
  ), picked as (
    select distinct on (k) k, name from ranked order by k, n desc, name desc
  ), ins as (
    insert into public.networks (name, name_key)
    select p.name, p.k
    from picked p
    where not exists (
      select 1 from public.networks n
      where n.name_key = p.k or p.k = any (n.aliases)
    )
    on conflict (name_key) do nothing
    returning 1
  )
  select count(*) into v_networks from ins;

  -- 2. Contacts : créés, ou mis à jour si leur identifiant de fichier existe déjà.
  --    À la mise à jour, la vérification LinkedIn est rafraîchie ; les champs déjà remplis dans le CRM sont conservés.
  with rows as (
    select distinct on (r.external_id) r.*, app.name_key(r.company) as k
    from jsonb_to_recordset(p_rows) as r(
      external_id text, company text, first_name text, last_name text, job_title text, email text,
      phone text, mobile text, street text, city text, postal_code text, country text, notes text,
      linkedin_url text, linkedin_status text, linkedin_title text, linkedin_company text,
      still_marketing boolean, left_company text, reliability text, source text, remark text
    )
    where btrim(coalesce(r.external_id, '')) <> ''
    order by r.external_id
  ), up as (
    insert into public.contacts as c (
      external_id, network_id, company_name, first_name, last_name, job_title, email, phone, mobile,
      street, city, postal_code, country, notes, linkedin_url, linkedin_status, linkedin_title,
      linkedin_company, still_marketing, left_company, reliability, source, remark, linkedin_checked_on
    )
    select
      r.external_id,
      (
        select n.id from public.networks n
        where n.name_key = r.k or r.k = any (n.aliases)
        order by (n.name_key = r.k) desc
        limit 1
      ),
      nullif(btrim(r.company), ''), r.first_name, r.last_name, r.job_title, r.email, r.phone, r.mobile,
      r.street, r.city, r.postal_code, r.country, r.notes, r.linkedin_url, r.linkedin_status, r.linkedin_title,
      r.linkedin_company, r.still_marketing, r.left_company, r.reliability, r.source, r.remark,
      case when r.linkedin_status is not null then p_checked_on end
    from rows r
    on conflict (external_id) do update set
      network_id = coalesce(c.network_id, excluded.network_id),
      company_name = coalesce(c.company_name, excluded.company_name),
      first_name = coalesce(c.first_name, excluded.first_name),
      last_name = coalesce(c.last_name, excluded.last_name),
      job_title = coalesce(c.job_title, excluded.job_title),
      email = coalesce(c.email, excluded.email),
      phone = coalesce(c.phone, excluded.phone),
      mobile = coalesce(c.mobile, excluded.mobile),
      street = coalesce(c.street, excluded.street),
      city = coalesce(c.city, excluded.city),
      postal_code = coalesce(c.postal_code, excluded.postal_code),
      country = coalesce(c.country, excluded.country),
      notes = coalesce(c.notes, excluded.notes),
      linkedin_url = coalesce(excluded.linkedin_url, c.linkedin_url),
      linkedin_status = coalesce(excluded.linkedin_status, c.linkedin_status),
      linkedin_title = coalesce(excluded.linkedin_title, c.linkedin_title),
      linkedin_company = coalesce(excluded.linkedin_company, c.linkedin_company),
      still_marketing = coalesce(excluded.still_marketing, c.still_marketing),
      left_company = coalesce(excluded.left_company, c.left_company),
      reliability = coalesce(excluded.reliability, c.reliability),
      source = coalesce(excluded.source, c.source),
      remark = coalesce(excluded.remark, c.remark),
      linkedin_checked_on = coalesce(excluded.linkedin_checked_on, c.linkedin_checked_on)
    returning (c.xmax = 0) as created
  )
  select count(*) filter (where created), count(*) filter (where not created)
    into v_created, v_updated
    from up;

  perform app.log_event(
    'import_contacts',
    jsonb_build_object(
      'lignes', jsonb_array_length(p_rows),
      'reseaux_crees', v_networks,
      'contacts_crees', v_created,
      'contacts_mis_a_jour', v_updated
    )
  );

  return jsonb_build_object(
    'networks_created', v_networks,
    'contacts_created', v_created,
    'contacts_updated', v_updated
  );
end;
$$;

drop function public.log_event(text, jsonb);
