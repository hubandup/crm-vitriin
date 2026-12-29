# CRM Vitriin

Le CRM commercial de Vitriin : réseaux, points de vente, contacts, déploiements.
En ligne sur `crm.vitriin.com`. Accès sur invitation, connexion par code à usage unique reçu par email.

## Pile technique

- Next.js 16 (App Router), React 19, TypeScript, CSS sans framework
- Supabase (Postgres, Auth) : projet `crm-vitriin`, région Paris
- Vercel pour l'hébergement, code serveur exécuté à Paris (région `cdg1`, fixée dans `vercel.json`) pour rester
  à côté de la base ; OVH pour le DNS

Le navigateur ne parle jamais à Supabase. Tout passe par le serveur Next, avec la session de la
personne connectée : ce sont donc les règles de la base (RLS) qui décident de ce qu'elle voit.

## Variables d'environnement

| Nom | Rôle |
| --- | --- |
| `SUPABASE_URL` | Adresse du projet Supabase |
| `SUPABASE_PUBLISHABLE_KEY` | Clé publiable du projet (jamais la clé secrète) |

Aucune des deux ne porte le préfixe `NEXT_PUBLIC_` : elles restent côté serveur.
La clé secrète (`service_role`) n'est utilisée nulle part et ne doit jamais être ajoutée.

## Commandes

```bash
npm install
npm run dev      # développement
npm run lint
npm run build    # vérifie aussi les types
```

## Repères

| Dossier | Contenu |
| --- | --- |
| `app/connexion` | Code reçu par email (double authentification en réserve, voir `lib/auth-config.ts`) |
| `app/(app)` | Les écrans, tous protégés |
| `lib/auth.ts` | Garde appelée par chaque page et chaque action |
| `lib/supabase` | Client serveur, cookie de session, en-têtes de sécurité |
| `supabase/migrations` | Schéma et règles d'accès de la base |
| `supabase/tests/securite.sql` | Essais de sécurité à rejouer après chaque changement |
| `docs/SECURITE.md` | Les portes fermées, les réglages à faire, les risques qui restent |
| `docs/JOURNAL.md` | Journal des changements, corrections et incidents |

## Règles de la maison

1. Sécurité d'abord. Toute nouvelle table naît avec la RLS active et le verrou `mfa_required`.
2. On remplace l'ancien code par le nouveau, on n'empile pas.
3. Chaque changement est noté dans `docs/JOURNAL.md`.
4. Après chaque changement fait par une IA : rejouer `supabase/tests/securite.sql` et relire `docs/SECURITE.md`.
