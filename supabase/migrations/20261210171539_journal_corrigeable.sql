-- CRM Vitriin · le journal des réseaux devient corrigeable.
-- L'auteur d'une note peut la corriger ou la supprimer, un administrateur aussi.
-- Personne ne change l'auteur ni le réseau d'une note : seules les colonnes « label » et « happened_on »
-- sont ouvertes à la modification. Chaque correction et chaque suppression restent inscrites au journal
-- d'audit (déclencheur journal_entries_audit).

grant update (label, happened_on) on public.journal_entries to authenticated;

create policy journal_update on public.journal_entries for update to authenticated
  using ((select app.is_member()) and ((select app.is_admin()) or author_id = (select auth.uid())))
  with check ((select app.is_member()) and ((select app.is_admin()) or author_id = (select auth.uid())));

alter policy journal_delete on public.journal_entries
  using ((select app.is_admin()) or ((select app.is_member()) and author_id = (select auth.uid())));
