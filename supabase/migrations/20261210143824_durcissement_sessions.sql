-- CRM Vitriin · durcissement des sessions : seul le code reçu par email ouvre une session utile.
-- 1. Aucun mot de passe n'existe dans ce projet : la base l'efface à chaque écriture d'un compte.
--    Une connexion par mot de passe ne peut donc jamais réussir, même si quelqu'un en dépose un
--    sur une adresse invitée avant sa première connexion.
-- 2. Les données exigent une session ouverte par un code ou un lien reçu par email, puis validée
--    par le second facteur. Une session née autrement (mot de passe, fournisseur externe, anonyme)
--    ne lit rien, même avec un second facteur.

create function app.no_password() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.encrypted_password := null;
  return new;
end;
$$;

create trigger crm_no_password before insert or update on auth.users
  for each row execute function app.no_password();

create or replace function app.mfa_ok() returns boolean
language sql stable set search_path = '' as $$
  select coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
     and exists (
       select 1
       from jsonb_array_elements(
              case when jsonb_typeof((select auth.jwt() -> 'amr')) = 'array'
                   then (select auth.jwt() -> 'amr')
                   else '[]'::jsonb
              end
            ) as e
       where coalesce(e ->> 'method', e #>> '{}') in ('otp', 'magiclink', 'email/signup', 'invite', 'recovery')
     );
$$;

revoke all on function app.no_password() from public, anon, authenticated;
