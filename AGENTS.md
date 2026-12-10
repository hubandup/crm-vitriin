<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Règles du projet (CRM Vitriin)

- Sécurité d'abord. Lire `docs/SECURITE.md` avant toute modification.
- Le navigateur ne parle jamais à Supabase. Aucune variable `NEXT_PUBLIC_`, jamais de clé `service_role`.
- Toute nouvelle table : RLS active dès la création, verrou restrictif `mfa_required`, droits explicites.
- Chaque page et chaque action commence par `requireMember()` ou `requireAdmin()`.
- Remplacer l'ancien code par le nouveau, ne pas empiler.
- Noter chaque changement dans `docs/JOURNAL.md`.
- Après chaque changement : `npm run lint`, `npm run build`, puis rejouer `supabase/tests/securite.sql`.
