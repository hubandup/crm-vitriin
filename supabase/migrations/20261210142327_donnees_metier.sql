-- CRM Vitriin · 2/3 · données métier : réseaux, points de vente, contacts, déploiements, journal.
-- Chaque table naît fermée (RLS active), puis reçoit ses règles.

-- Clé de rapprochement : majuscules, sans accents ni espaces superflus.
create function app.name_key(p_name text) returns text
language sql stable set search_path = '' as $$
  select upper(extensions.unaccent(
    'extensions.unaccent'::regdictionary,
    btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'))
  ));
$$;

create function app.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------- réseaux
create table public.networks (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 160),
  name_key text not null unique,
  aliases text[] not null default '{}' check (cardinality(aliases) <= 20),
  sector text check (char_length(sector) <= 120),
  legal_name text check (char_length(legal_name) <= 160),
  siren text check (siren ~ '^[0-9]{9}$'),
  website text check (char_length(website) <= 200),
  status text not null default 'a_prospecter'
    check (status in ('a_prospecter', 'en_discussion', 'demo_faite', 'test_en_cours', 'client', 'sans_suite')),
  formule text check (char_length(formule) <= 60),
  pos_signed integer not null default 0 check (pos_signed >= 0),
  pos_potential integer check (pos_potential >= 0),
  central_fee_cents integer not null default 0 check (central_fee_cents >= 0),
  pos_fee_cents integer not null default 0 check (pos_fee_cents >= 0),
  free_until date,
  price_guaranteed_until date,
  last_action text check (char_length(last_action) <= 200),
  last_action_on date,
  next_step text check (char_length(next_step) <= 200),
  next_step_on date,
  sponsorship text check (char_length(sponsorship) <= 300),
  notes text check (char_length(notes) <= 4000),
  owner_id uuid references public.members (id) on delete set null,
  vitriin_network_id uuid,
  stripe_customer_id text check (char_length(stripe_customer_id) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
alter table public.networks enable row level security;
create index networks_status_idx on public.networks (status);
comment on column public.networks.aliases is 'Autres noms sous lesquels la société apparaît dans les fichiers importés (stockés sous forme de clés).';

-- La clé et les alias sont toujours recalculés par la base, jamais fournis par l'appelant.
create function app.network_key() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.name := btrim(regexp_replace(new.name, '\s+', ' ', 'g'));
  new.name_key := app.name_key(new.name);
  new.aliases := coalesce(
    (select array_agg(distinct app.name_key(a)) from unnest(new.aliases) as a where btrim(a) <> ''),
    '{}'
  );
  return new;
end;
$$;
create trigger networks_key before insert or update on public.networks
  for each row execute function app.network_key();

-- ---------------------------------------------------------------- points de vente
-- Alimentés par l'application Vitriin et par Stripe, jamais saisis à la main. Aucune donnée de carte ici.
create table public.points_of_sale (
  id uuid primary key default gen_random_uuid(),
  network_id uuid not null references public.networks (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  banner text check (char_length(banner) <= 120),
  city text check (char_length(city) <= 120),
  postal_code text check (char_length(postal_code) <= 12),
  kind text not null default 'independant' check (kind in ('franchise', 'independant', 'integre')),
  payer text not null default 'centrale' check (payer in ('centrale', 'magasin')),
  payment_method text check (payment_method in ('sepa', 'carte')),
  payment_status text not null default 'non_souscrit'
    check (payment_status in ('a_jour', 'essai', 'en_retard', 'non_souscrit', 'resilie')),
  next_due date,
  activation text not null default 'invite'
    check (activation in ('invite', 'compte_cree', 'comptes_connectes', 'suspendu')),
  vitriin_store_id uuid,
  stripe_subscription_id text check (char_length(stripe_subscription_id) <= 80),
  synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.points_of_sale enable row level security;
create index points_of_sale_network_idx on public.points_of_sale (network_id);

-- ---------------------------------------------------------------- contacts
create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  network_id uuid references public.networks (id) on delete set null,
  external_id text unique check (char_length(external_id) <= 40),
  company_name text check (char_length(company_name) <= 160),
  first_name text check (char_length(first_name) <= 80),
  last_name text check (char_length(last_name) <= 80),
  job_title text check (char_length(job_title) <= 200),
  email extensions.citext check (char_length(email::text) <= 200),
  phone text check (char_length(phone) <= 40),
  mobile text check (char_length(mobile) <= 40),
  street text check (char_length(street) <= 200),
  city text check (char_length(city) <= 120),
  postal_code text check (char_length(postal_code) <= 12),
  country text check (char_length(country) <= 80),
  notes text check (char_length(notes) <= 6000),
  linkedin_url text check (char_length(linkedin_url) <= 300),
  linkedin_status text check (char_length(linkedin_status) <= 120),
  linkedin_bucket text generated always as (
    case
      when linkedin_status is null then 'non_verifie'
      when starts_with(linkedin_status, 'Toujours en poste') then 'en_poste'
      when starts_with(linkedin_status, 'A quitté') then 'parti'
      when starts_with(linkedin_status, 'Non identifié') or starts_with(linkedin_status, 'Introuvable') then 'non_retrouve'
      else 'a_confirmer'
    end
  ) stored,
  linkedin_title text check (char_length(linkedin_title) <= 300),
  linkedin_company text check (char_length(linkedin_company) <= 200),
  still_marketing boolean,
  left_company text check (char_length(left_company) <= 80),
  reliability text check (char_length(reliability) <= 120),
  source text check (char_length(source) <= 120),
  remark text check (char_length(remark) <= 600),
  linkedin_checked_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.contacts enable row level security;
create index contacts_network_idx on public.contacts (network_id);
create index contacts_bucket_idx on public.contacts (linkedin_bucket);

-- ---------------------------------------------------------------- déploiements (un par réseau, cinq étapes)
create table public.deployments (
  id uuid primary key default gen_random_uuid(),
  network_id uuid not null unique references public.networks (id) on delete cascade,
  current_step smallint not null default 1 check (current_step between 1 and 5),
  completed boolean not null default false,
  step_note text check (char_length(step_note) <= 300),
  next_milestone text check (char_length(next_milestone) <= 200),
  next_milestone_on date,
  stores_connected integer not null default 0 check (stores_connected >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.deployments enable row level security;

-- ---------------------------------------------------------------- journal des réseaux
create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  network_id uuid not null references public.networks (id) on delete cascade,
  happened_on date not null default current_date,
  label text not null check (char_length(label) between 1 and 500),
  author_id uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.journal_entries enable row level security;
create index journal_entries_network_idx on public.journal_entries (network_id, happened_on desc);

-- ---------------------------------------------------------------- déclencheurs communs
create trigger networks_touch before update on public.networks
  for each row execute function app.touch_updated_at();
create trigger points_of_sale_touch before update on public.points_of_sale
  for each row execute function app.touch_updated_at();
create trigger contacts_touch before update on public.contacts
  for each row execute function app.touch_updated_at();
create trigger deployments_touch before update on public.deployments
  for each row execute function app.touch_updated_at();

create trigger networks_audit after insert or update or delete on public.networks
  for each row execute function app.audit();
create trigger points_of_sale_audit after insert or update or delete on public.points_of_sale
  for each row execute function app.audit();
create trigger contacts_audit after update or delete on public.contacts
  for each row execute function app.audit();
create trigger deployments_audit after insert or update or delete on public.deployments
  for each row execute function app.audit();
create trigger journal_entries_audit after insert or update or delete on public.journal_entries
  for each row execute function app.audit();

-- ---------------------------------------------------------------- droits
revoke all on all functions in schema app from public, anon, authenticated;
grant execute on function app.is_member(), app.is_admin(), app.mfa_ok(), app.name_key(text) to authenticated;

revoke all on
  public.networks, public.points_of_sale, public.contacts, public.deployments, public.journal_entries
  from anon, authenticated;
grant select, insert, update, delete on
  public.networks, public.points_of_sale, public.contacts, public.deployments
  to authenticated;
grant select, insert, delete on public.journal_entries to authenticated;

-- ---------------------------------------------------------------- règles d'accès (RLS)
create policy mfa_required on public.networks as restrictive for all to authenticated
  using ((select app.mfa_ok())) with check ((select app.mfa_ok()));
create policy mfa_required on public.points_of_sale as restrictive for all to authenticated
  using ((select app.mfa_ok())) with check ((select app.mfa_ok()));
create policy mfa_required on public.contacts as restrictive for all to authenticated
  using ((select app.mfa_ok())) with check ((select app.mfa_ok()));
create policy mfa_required on public.deployments as restrictive for all to authenticated
  using ((select app.mfa_ok())) with check ((select app.mfa_ok()));
create policy mfa_required on public.journal_entries as restrictive for all to authenticated
  using ((select app.mfa_ok())) with check ((select app.mfa_ok()));

-- Réseaux, contacts, déploiements : lecture et écriture par les membres, suppression par les administrateurs.
create policy networks_select on public.networks for select to authenticated
  using ((select app.is_member()));
create policy networks_insert on public.networks for insert to authenticated
  with check ((select app.is_member()) and created_by is not distinct from (select auth.uid()));
create policy networks_update on public.networks for update to authenticated
  using ((select app.is_member())) with check ((select app.is_member()));
create policy networks_delete on public.networks for delete to authenticated
  using ((select app.is_admin()));

create policy contacts_select on public.contacts for select to authenticated
  using ((select app.is_member()));
create policy contacts_insert on public.contacts for insert to authenticated
  with check ((select app.is_member()));
create policy contacts_update on public.contacts for update to authenticated
  using ((select app.is_member())) with check ((select app.is_member()));
create policy contacts_delete on public.contacts for delete to authenticated
  using ((select app.is_admin()));

create policy deployments_select on public.deployments for select to authenticated
  using ((select app.is_member()));
create policy deployments_insert on public.deployments for insert to authenticated
  with check ((select app.is_member()));
create policy deployments_update on public.deployments for update to authenticated
  using ((select app.is_member())) with check ((select app.is_member()));
create policy deployments_delete on public.deployments for delete to authenticated
  using ((select app.is_admin()));

-- Journal : on ajoute sous son propre nom, on ne réécrit pas.
create policy journal_select on public.journal_entries for select to authenticated
  using ((select app.is_member()));
create policy journal_insert on public.journal_entries for insert to authenticated
  with check ((select app.is_member()) and author_id is not distinct from (select auth.uid()));
create policy journal_delete on public.journal_entries for delete to authenticated
  using ((select app.is_admin()));

-- Points de vente : lecture par les membres, écriture réservée aux administrateurs (en attendant la synchronisation).
create policy pos_select on public.points_of_sale for select to authenticated
  using ((select app.is_member()));
create policy pos_insert on public.points_of_sale for insert to authenticated
  with check ((select app.is_admin()));
create policy pos_update on public.points_of_sale for update to authenticated
  using ((select app.is_admin())) with check ((select app.is_admin()));
create policy pos_delete on public.points_of_sale for delete to authenticated
  using ((select app.is_admin()));

-- ---------------------------------------------------------------- vues (droits de l'appelant, donc RLS appliquée)
create view public.network_overview with (security_invoker = true) as
select
  n.*,
  (n.central_fee_cents + n.pos_signed * n.pos_fee_cents) as catalog_monthly_cents,
  case
    when n.status <> 'client' then 0
    when n.free_until is not null and n.free_until >= current_date then 0
    else n.central_fee_cents + n.pos_signed * n.pos_fee_cents
  end as billed_monthly_cents,
  coalesce(c.total, 0) as contacts_total,
  coalesce(c.en_poste, 0) as contacts_en_poste
from public.networks n
left join lateral (
  select count(*)::int as total,
         (count(*) filter (where ct.linkedin_bucket = 'en_poste'))::int as en_poste
  from public.contacts ct
  where ct.network_id = n.id
) c on true;

create view public.contact_stats with (security_invoker = true) as
select linkedin_bucket, count(*)::int as total
from public.contacts
group by linkedin_bucket;

revoke all on public.network_overview, public.contact_stats from anon, authenticated;
grant select on public.network_overview, public.contact_stats to authenticated;
