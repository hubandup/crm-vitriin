-- CRM Vitriin · second facteur suspendu (décision de Charles, 10 décembre 2026).
-- Ce qui reste exigé par la base : une session ouverte par un code ou un lien reçu par email,
-- et une adresse présente et active dans la liste d'accès. Une session née autrement (mot de passe,
-- fournisseur externe, anonyme) ne lit toujours rien.
-- Ce qui n'est plus exigé pour l'instant : le code de l'application d'authentification (niveau aal2).
-- Pour le rétablir : remettre la ligne « aal2 » ci-dessous et passer SECOND_FACTOR_REQUIRED à true
-- dans lib/auth-config.ts. Le nom de la fonction et des règles « mfa_required » ne change pas :
-- c'est toujours ici que le second facteur se décide.

create or replace function app.mfa_ok() returns boolean
language sql stable set search_path = '' as $$
  select exists (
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

comment on function app.mfa_ok() is
  'Session ouverte par un code ou un lien reçu par email. Second facteur (aal2) suspendu le 10 déc. 2026 : voir docs/SECURITE.md.';
