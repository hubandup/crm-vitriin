-- Essais de sécurité du CRM Vitriin. À lancer tel quel dans l'éditeur SQL (rôle postgres).
-- Le bloc se termine volontairement par une erreur : le rapport est dans le message, et RIEN n'est conservé en base.
-- Lecture : chaque ligne commence par « ok » ou « KO ». Un seul « KO » interdit la mise en ligne.
-- Les essais n'utilisent que des noms préfixés « ZZTest » : ils passent quelle que soit la base, vide ou remplie.
-- Réglage en vigueur : second facteur suspendu (voir docs/SECURITE.md). Les essais 30 à 36 décrivent ce réglage.
-- Journal des réseaux : essais 44, 45, 52 à 55 et 71 à 73. Points de vente : 07, 56, 74. Photos de profil : 14, 57 à 59, 75, 76.
do $test$
declare
  r text := '';
  v_admin uuid := gen_random_uuid();
  v_member uuid := gen_random_uuid();
  v_stranger uuid := gen_random_uuid();
  v_inst uuid := '00000000-0000-0000-0000-000000000000';
  v_net uuid;
  v_other uuid;
  v_note uuid;
  v_note_admin uuid;
  v_m_admin uuid;
  v_m_member uuid;
  v_photo bytea := decode(repeat('ab', 64), 'hex');
  v_n integer;
  v_j jsonb;
  v_txt text;
  v_amr jsonb := '[{"method":"otp","timestamp":1}]'::jsonb;
  v_rows jsonb := '[
    {"external_id":"ZZT1","company":"ZZTEST SYSTEME","first_name":"A","last_name":"B","linkedin_status":"Toujours en poste (même entreprise, même fonction)","still_marketing":true},
    {"external_id":"ZZT2","company":"ZZTEST SYSTÈME","first_name":"C","last_name":"D","linkedin_status":"Introuvable sur LinkedIn"},
    {"external_id":"ZZT3","company":"ZZTEST CENTRALE","first_name":"E","last_name":"F"},
    {"external_id":"ZZT4","company":"ZZTest  Nouvelle","email":"x@y.test"}
  ]'::jsonb;
begin
  insert into public.members (email, full_name, role, active) values
    ('t-admin@example.test', 'Test Admin', 'admin', true),
    ('t-membre@example.test', 'Test Membre', 'membre', true),
    ('t-inactif@example.test', 'Test Inactif', 'membre', false);
  -- Pour éprouver la règle du dernier administrateur, les vrais administrateurs sont mis de côté (annulé à la fin).
  update public.members set active = false where role = 'admin' and email::text not like 't-%@example.test';

  -- ------------------------------------------------------------ porte « inscription »
  begin
    insert into auth.users (id, instance_id, aud, role, email)
    values (gen_random_uuid(), v_inst, 'authenticated', 'authenticated', 'intrus@example.test');
    r := r || E'\nKO 01 une adresse inconnue a pu créer un compte';
  exception when insufficient_privilege then
    r := r || E'\nok 01 adresse inconnue refusée à la création de compte';
  end;
  begin
    insert into auth.users (id, instance_id, aud, role, email)
    values (gen_random_uuid(), v_inst, 'authenticated', 'authenticated', 't-inactif@example.test');
    r := r || E'\nKO 02 un membre désactivé a pu créer un compte';
  exception when insufficient_privilege then
    r := r || E'\nok 02 membre désactivé refusé à la création de compte';
  end;
  begin
    insert into auth.users (id, instance_id, aud, role, email)
    values (gen_random_uuid(), v_inst, 'authenticated', 'authenticated', null);
    r := r || E'\nKO 03 un compte sans adresse (anonyme, téléphone) a pu être créé';
  exception when insufficient_privilege then
    r := r || E'\nok 03 compte sans adresse refusé';
  end;
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password)
  values (v_admin, v_inst, 'authenticated', 'authenticated', 'T-Admin@Example.test', null),
         (v_member, v_inst, 'authenticated', 'authenticated', 't-membre@example.test', 'mot-de-passe-depose-par-un-intrus');
  update auth.users set encrypted_password = 'second-essai' where id = v_member;
  select count(*) into v_n from auth.users where id in (v_admin, v_member) and encrypted_password is not null;
  r := r || case when v_n = 0 then E'\nok 06 aucun mot de passe ne survit : la base l''efface à la création comme à la modification'
                 else E'\nKO 06 mot de passe conservé sur ' || v_n || ' compte(s)' end;
  select count(*) into v_n from public.members where user_id in (v_admin, v_member);
  r := r || case when v_n = 2 then E'\nok 04 invités acceptés et rattachés à leur ligne d''accès (casse ignorée)'
                 else E'\nKO 04 rattachement des invités : ' || v_n end;

  -- ------------------------------------------------------------ données d'essai (rôle postgres)
  insert into public.networks (name, name_key) values ('  ZZTest   Dépôt ', 'peu importe') returning id into v_net;
  select name || '|' || name_key into v_txt from public.networks where id = v_net;
  r := r || case when v_txt = 'ZZTest Dépôt|ZZTEST DEPOT' then E'\nok 05 nom nettoyé et clé recalculée par la base'
                 else E'\nKO 05 clé de réseau : ' || v_txt end;
  insert into public.contacts (network_id, first_name, last_name) values (v_net, 'Jean', 'Essai');
  insert into public.journal_entries (network_id, label, author_id) values (v_net, 'Note de l''administrateur', v_admin) returning id into v_note_admin;
  update public.networks set pos_signed = 3 where id = v_net;
  select pos_signed into v_n from public.networks where id = v_net;
  r := r || case when v_n = 3 then E'\nok 07 hors application (éditeur SQL, synchronisation à venir) : les points de vente restent modifiables'
                 else E'\nKO 07 hors application : points de vente bloqués' end;
  select id into v_m_admin from public.members where user_id = v_admin;
  select id into v_m_member from public.members where user_id = v_member;
  insert into public.member_photos (member_id, data) values (v_m_admin, v_photo);

  -- ------------------------------------------------------------ visiteur anonyme
  set local role anon;
  begin
    select count(*) into v_n from public.networks;
    r := r || E'\nKO 10 le rôle anonyme lit la table des réseaux (' || v_n || ')';
  exception when insufficient_privilege then
    r := r || E'\nok 10 rôle anonyme : lecture des réseaux refusée';
  end;
  begin
    select count(*) into v_n from public.members;
    r := r || E'\nKO 11 le rôle anonyme lit la liste d''accès';
  exception when insufficient_privilege then
    r := r || E'\nok 11 rôle anonyme : liste d''accès refusée';
  end;
  begin
    select count(*) into v_n from public.network_overview;
    r := r || E'\nKO 12 le rôle anonyme lit la vue des réseaux';
  exception when insufficient_privilege then
    r := r || E'\nok 12 rôle anonyme : vues refusées';
  end;
  begin
    v_j := public.import_contacts('[]'::jsonb);
    r := r || E'\nKO 13 le rôle anonyme appelle une fonction';
  exception when insufficient_privilege then
    r := r || E'\nok 13 rôle anonyme : fonctions refusées';
  end;
  begin
    select count(*) into v_n from public.member_photos;
    r := r || E'\nKO 14 le rôle anonyme lit les photos de profil';
  exception when insufficient_privilege then
    r := r || E'\nok 14 rôle anonyme : photos de profil refusées';
  end;
  reset role;

  -- ------------------------------------------------------------ compte connecté mais hors liste d'accès
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_stranger, 'role', 'authenticated', 'aal', 'aal1', 'amr', v_amr, 'email', 'x@example.test')::text, true);
  set local role authenticated;
  select (select count(*) from public.networks) + (select count(*) from public.contacts) + (select count(*) from public.members)
       + (select count(*) from public.audit_log) + (select count(*) from public.network_overview)
       + (select count(*) from public.member_photos) into v_n;
  r := r || case when v_n = 0 then E'\nok 20 hors liste d''accès : aucune ligne visible, nulle part'
                 else E'\nKO 20 hors liste d''accès : ' || v_n || ' lignes visibles' end;
  begin
    insert into public.networks (name, name_key) values ('Pirate', 'x');
    r := r || E'\nKO 21 hors liste d''accès : écriture acceptée';
  exception when insufficient_privilege then
    r := r || E'\nok 21 hors liste d''accès : écriture refusée';
  end;
  reset role;

  -- ------------------------------------------------------------ session sans preuve d'adresse (aucune méthode déclarée)
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_member, 'role', 'authenticated', 'aal', 'aal1', 'amr', '[]'::jsonb, 'email', 't-membre@example.test')::text, true);
  set local role authenticated;
  select (select count(*) from public.networks) + (select count(*) from public.contacts) + (select count(*) from public.members)
       + (select count(*) from public.network_overview) + (select count(*) from public.member_photos) into v_n;
  r := r || case when v_n = 0 then E'\nok 30 session sans code email : aucune ligne visible'
                 else E'\nKO 30 session sans code email : ' || v_n || ' lignes visibles' end;
  begin
    insert into public.networks (name, name_key) values ('ZZTest sans code', 'x');
    r := r || E'\nKO 31 session sans code email : écriture acceptée';
  exception when insufficient_privilege then
    r := r || E'\nok 31 session sans code email : écriture refusée';
  end;
  begin
    v_j := public.import_contacts('[]'::jsonb);
    r := r || E'\nKO 32 session sans code email : fonction acceptée';
  exception when insufficient_privilege then
    r := r || E'\nok 32 session sans code email : fonctions refusées';
  end;
  reset role;

  -- ------------------------------------------------------------ membre, second facteur validé, mais session ouverte par mot de passe
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_member, 'role', 'authenticated', 'aal', 'aal2', 'amr', '[{"method":"password","timestamp":1},{"method":"totp","timestamp":2}]'::jsonb, 'email', 't-membre@example.test')::text, true);
  set local role authenticated;
  select (select count(*) from public.networks) + (select count(*) from public.contacts) + (select count(*) from public.members)
       + (select count(*) from public.network_overview) + (select count(*) from public.member_photos) into v_n;
  r := r || case when v_n = 0 then E'\nok 33 session ouverte par mot de passe : aucune ligne visible, même avec le second facteur'
                 else E'\nKO 33 session ouverte par mot de passe : ' || v_n || ' lignes visibles' end;
  begin
    insert into public.networks (name, name_key) values ('Par mot de passe', 'x');
    r := r || E'\nKO 34 session ouverte par mot de passe : écriture acceptée';
  exception when insufficient_privilege then
    r := r || E'\nok 34 session ouverte par mot de passe : écriture refusée';
  end;
  reset role;

  -- ------------------------------------------------------------ membre passé par le second facteur (code email puis application)
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_member, 'role', 'authenticated', 'aal', 'aal2', 'amr', '[{"method":"otp","timestamp":1},{"method":"totp","timestamp":2}]'::jsonb, 'email', 't-membre@example.test')::text, true);
  set local role authenticated;
  select count(*) into v_n from public.network_overview where id = v_net;
  r := r || case when v_n = 1 then E'\nok 36 membre passé par le second facteur : accès conservé'
                 else E'\nKO 36 membre passé par le second facteur : accès perdu' end;
  reset role;

  -- ------------------------------------------------------------ membre connecté par code email (réglage en vigueur)
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_member, 'role', 'authenticated', 'aal', 'aal1', 'amr', v_amr, 'email', 't-membre@example.test')::text, true);
  set local role authenticated;
  select count(*) into v_n from public.network_overview where id = v_net;
  r := r || case when v_n = 1 then E'\nok 40 membre connecté par code email : lit les réseaux' else E'\nKO 40 membre : réseau d''essai visible = ' || v_n end;
  insert into public.networks (name, name_key) values ('ZZTest Réseau du membre', 'x') returning id into v_other;
  update public.networks set name_key = 'FAUSSE CLE', next_step = 'Rappeler' where id = v_other;
  select name_key into v_txt from public.networks where id = v_other;
  r := r || case when v_txt = 'ZZTEST RESEAU DU MEMBRE' then E'\nok 41 membre : crée et modifie un réseau, la clé ne se falsifie pas'
                 else E'\nKO 41 clé falsifiable : ' || v_txt end;
  delete from public.networks where id = v_other;
  select count(*) into v_n from public.networks where id = v_other;
  r := r || case when v_n = 1 then E'\nok 42 membre : ne peut pas supprimer un réseau' else E'\nKO 42 membre : suppression acceptée' end;
  begin
    insert into public.networks (name, name_key, created_by) values ('Usurpation', 'x', v_admin);
    r := r || E'\nKO 43 membre : création au nom d''un autre acceptée';
  exception when insufficient_privilege then
    r := r || E'\nok 43 membre : ne peut pas créer au nom d''un autre';
  end;
  insert into public.journal_entries (network_id, label) values (v_other, 'Note d''essai') returning id into v_note;
  begin
    insert into public.journal_entries (network_id, label, author_id) values (v_other, 'Fausse signature', v_admin);
    r := r || E'\nKO 44 membre : note signée d''un autre acceptée';
  exception when insufficient_privilege then
    r := r || E'\nok 44 membre : ajoute une note, ne peut pas signer pour un autre';
  end;
  update public.journal_entries set label = 'Note corrigée', happened_on = '2026-12-01' where id = v_note;
  select label || '|' || happened_on into v_txt from public.journal_entries where id = v_note;
  r := r || case when v_txt = 'Note corrigée|2026-12-01' then E'\nok 45 membre : corrige sa propre note'
                 else E'\nKO 45 membre : sa note ne se corrige pas (' || coalesce(v_txt, '∅') || ')' end;
  begin
    update public.journal_entries set author_id = v_admin where id = v_note;
    r := r || E'\nKO 52 membre : a changé l''auteur d''une note';
  exception when insufficient_privilege then
    r := r || E'\nok 52 membre : l''auteur d''une note ne se change pas';
  end;
  begin
    update public.journal_entries set network_id = v_net where id = v_note;
    r := r || E'\nKO 53 membre : a déplacé une note vers un autre réseau';
  exception when insufficient_privilege then
    r := r || E'\nok 53 membre : une note ne change pas de réseau';
  end;
  update public.journal_entries set label = 'Réécrit par un autre' where id = v_note_admin;
  delete from public.journal_entries where id = v_note_admin;
  select count(*) into v_n from public.journal_entries where id = v_note_admin and label = 'Note de l''administrateur';
  r := r || case when v_n = 1 then E'\nok 54 membre : ne corrige ni ne supprime la note d''un autre'
                 else E'\nKO 54 membre : la note d''un autre a été touchée' end;
  insert into public.journal_entries (network_id, label) values (v_other, 'Note à jeter');
  delete from public.journal_entries where network_id = v_other and label = 'Note à jeter';
  select count(*) into v_n from public.journal_entries where network_id = v_other;
  r := r || case when v_n = 1 then E'\nok 55 membre : supprime sa propre note' else E'\nKO 55 membre : notes restantes = ' || v_n end;
  begin
    update public.networks set pos_signed = 99 where id = v_other;
    r := r || E'\nKO 56 membre : a modifié les points de vente signés';
  exception when insufficient_privilege then
    begin
      update public.networks set pos_potential = 500 where id = v_other;
      r := r || E'\nKO 56 membre : a modifié les points de vente potentiels';
    exception when insufficient_privilege then
      r := r || E'\nok 56 membre : ne modifie pas les points de vente d''un réseau';
    end;
  end;
  insert into public.member_photos (member_id, data) values (v_m_member, v_photo);
  update public.member_photos set data = v_photo || '\x01'::bytea where member_id = v_m_member;
  select (select octet_length(data) from public.member_photos where member_id = v_m_member) * 10 + count(*) into v_n from public.member_photos;
  r := r || case when v_n = 652 then E'\nok 57 membre : voit les photos de l''équipe, pose et remplace la sienne'
                 else E'\nKO 57 membre : photos (poids × 10 + nombre) = ' || coalesce(v_n::text, '∅') end;
  update public.member_photos set data = v_photo || '\x0203'::bytea where member_id = v_m_admin;
  delete from public.member_photos where member_id = v_m_admin;
  select octet_length(data) into v_n from public.member_photos where member_id = v_m_admin;
  begin
    insert into public.member_photos (member_id, data) select id, v_photo from public.members where email::text = 't-inactif@example.test';
    r := r || E'\nKO 58 membre : a posé la photo d''un autre';
  exception when insufficient_privilege then
    r := r || case when v_n = 64 then E'\nok 58 membre : ne pose, ne remplace ni ne retire la photo d''un autre'
                   else E'\nKO 58 membre : la photo d''un autre a été touchée' end;
  end;
  begin
    update public.member_photos set data = decode(repeat('00', 100001), 'hex') where member_id = v_m_member;
    r := r || E'\nKO 59 une photo trop lourde a été acceptée';
  exception when check_violation then
    r := r || E'\nok 59 photo trop lourde refusée par la base';
  end;
  begin
    insert into public.members (email, role) values ('complice@example.test', 'admin');
    r := r || E'\nKO 46 membre : a pu inviter quelqu''un';
  exception when insufficient_privilege then
    r := r || E'\nok 46 membre : ne peut inviter personne';
  end;
  update public.members set role = 'admin' where user_id = v_member;
  select role into v_txt from public.members where user_id = v_member;
  r := r || case when v_txt = 'membre' then E'\nok 47 membre : ne peut pas se nommer administrateur' else E'\nKO 47 membre devenu ' || v_txt end;
  select count(*) into v_n from public.audit_log;
  r := r || case when v_n = 0 then E'\nok 48 membre : ne lit pas le journal d''audit' else E'\nKO 48 membre : lit le journal d''audit' end;
  begin
    insert into public.points_of_sale (network_id, name) values (v_net, 'Magasin pirate');
    r := r || E'\nKO 49 membre : a créé un point de vente';
  exception when insufficient_privilege then
    r := r || E'\nok 49 membre : ne crée pas de point de vente';
  end;
  begin
    v_j := public.import_contacts(v_rows);
    r := r || E'\nKO 50 membre : a lancé un import';
  exception when insufficient_privilege then
    r := r || E'\nok 50 membre : import refusé';
  end;
  begin
    truncate public.contacts;
    r := r || E'\nKO 51 membre : a vidé une table';
  exception when insufficient_privilege then
    r := r || E'\nok 51 membre : ne peut pas vider une table';
  end;
  reset role;

  -- ------------------------------------------------------------ administrateur connecté par code email
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal1', 'amr', v_amr, 'email', 't-admin@example.test')::text, true);
  set local role authenticated;
  select count(*) into v_n from public.audit_log
   where table_name = 'networks' and action = 'update' and actor = v_member and actor_email = 't-membre@example.test' and changes ? 'next_step';
  r := r || case when v_n = 1 then E'\nok 60 journal d''audit : la modification du membre est tracée avec son auteur'
                 else E'\nKO 60 journal d''audit : ' || v_n || ' trace(s)' end;
  begin
    insert into public.audit_log (action, table_name) values ('faux', 'faux');
    r := r || E'\nKO 61 administrateur : a écrit dans le journal d''audit';
  exception when insufficient_privilege then
    r := r || E'\nok 61 administrateur : ne peut pas écrire dans le journal d''audit';
  end;
  begin
    delete from public.audit_log;
    r := r || E'\nKO 62 administrateur : a effacé le journal d''audit';
  exception when insufficient_privilege then
    r := r || E'\nok 62 administrateur : ne peut pas effacer le journal d''audit';
  end;
  begin
    update public.members set role = 'membre' where user_id = v_admin;
    r := r || E'\nKO 63 le dernier administrateur a pu se rétrograder';
  exception when check_violation then
    r := r || E'\nok 63 le dernier administrateur ne peut pas se rétrograder';
  end;
  begin
    delete from public.members where user_id = v_admin;
    r := r || E'\nKO 64 le dernier administrateur a pu se supprimer';
  exception when check_violation then
    r := r || E'\nok 64 le dernier administrateur ne peut pas se supprimer';
  end;
  insert into public.networks (name, name_key, aliases) values ('ZZTest Enseigne Pro', 'x', array['ZZTest Centrale']);
  v_j := public.import_contacts(v_rows, '2026-11-12');
  r := r || case when v_j = '{"networks_created":2,"contacts_created":4,"contacts_updated":0}'::jsonb
                 then E'\nok 65 import : 4 contacts créés, 2 sociétés créées (variante d''accent fusionnée, alias reconnu)'
                 else E'\nKO 65 import : ' || v_j::text end;
  v_j := public.import_contacts(v_rows, '2026-11-12');
  r := r || case when v_j = '{"networks_created":0,"contacts_created":0,"contacts_updated":4}'::jsonb
                 then E'\nok 66 import relancé : aucun doublon'
                 else E'\nKO 66 import relancé : ' || v_j::text end;
  select string_agg(c.external_id || '=' || coalesce(n.name, '∅') || '/' || c.linkedin_bucket || '/' || coalesce(c.linkedin_checked_on::text, '∅'), ' ' order by c.external_id)
    into v_txt
    from public.contacts c left join public.networks n on n.id = c.network_id
   where c.external_id like 'ZZT_';
  r := r || case when v_txt = 'ZZT1=ZZTEST SYSTÈME/en_poste/2026-11-12 ZZT2=ZZTEST SYSTÈME/non_retrouve/2026-11-12 ZZT3=ZZTest Enseigne Pro/non_verifie/∅ ZZT4=ZZTest Nouvelle/non_verifie/∅'
                 then E'\nok 67 import : rattachements et statuts LinkedIn conformes'
                 else E'\nKO 67 import : ' || v_txt end;
  select contacts_total || '/' || contacts_en_poste into v_txt from public.network_overview where name_key = 'ZZTEST SYSTEME';
  r := r || case when v_txt = '2/1' then E'\nok 68 vue des réseaux : compteurs de contacts justes' else E'\nKO 68 compteurs : ' || coalesce(v_txt, '∅') end;
  select count(*) into v_n from public.audit_log where action = 'import_contacts' and actor_email = 't-admin@example.test';
  r := r || case when v_n = 2 then E'\nok 69 import tracé dans le journal d''audit' else E'\nKO 69 traces d''import : ' || v_n end;
  update public.journal_entries set label = 'Corrigée par l''administrateur' where id = v_note;
  select count(*) into v_n from public.journal_entries where id = v_note and label = 'Corrigée par l''administrateur' and author_id = v_member;
  r := r || case when v_n = 1 then E'\nok 71 administrateur : corrige la note d''un membre, l''auteur reste le membre'
                 else E'\nKO 71 administrateur : correction refusée ou auteur modifié' end;
  delete from public.journal_entries where id = v_note;
  select count(*) into v_n from public.journal_entries where id = v_note;
  r := r || case when v_n = 0 then E'\nok 72 administrateur : supprime la note d''un membre' else E'\nKO 72 administrateur : suppression refusée' end;
  select count(*) filter (where action = 'update') || '/' || count(*) filter (where action = 'delete') into v_txt
    from public.audit_log where table_name = 'journal_entries' and row_id = v_note;
  r := r || case when v_txt = '2/1' then E'\nok 73 journal d''audit : corrections et suppression de la note tracées'
                 else E'\nKO 73 traces de la note (corrections/suppressions) : ' || coalesce(v_txt, '∅') end;
  update public.networks set pos_signed = 12, pos_potential = 40 where id = v_net;
  select pos_signed || '/' || pos_potential into v_txt from public.networks where id = v_net;
  r := r || case when v_txt = '12/40' then E'\nok 74 administrateur : modifie les points de vente d''un réseau'
                 else E'\nKO 74 administrateur : points de vente = ' || coalesce(v_txt, '∅') end;
  update public.member_photos set data = v_photo where member_id = v_m_member;
  select octet_length(data) into v_n from public.member_photos where member_id = v_m_member;
  r := r || case when v_n = 64 then E'\nok 75 administrateur : remplace la photo d''un membre' else E'\nKO 75 administrateur : photo du membre inchangée' end;
  select count(*) || '/' || bool_and(changes ? 'octets' and not changes ? 'data')::text into v_txt
    from public.audit_log where table_name = 'member_photos' and row_id = v_m_member;
  r := r || case when v_txt = '3/true' then E'\nok 76 journal d''audit : changements de photo tracés, sans l''image'
                 else E'\nKO 76 traces de photo : ' || coalesce(v_txt, '∅') end;
  delete from public.networks where id = v_other;
  select count(*) into v_n from public.networks where id = v_other;
  r := r || case when v_n = 0 then E'\nok 70 administrateur : peut supprimer un réseau' else E'\nKO 70 administrateur : suppression refusée' end;
  reset role;

  -- ------------------------------------------------------------ membre désactivé après coup
  update public.members set active = false where user_id = v_member;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_member, 'role', 'authenticated', 'aal', 'aal1', 'amr', v_amr, 'email', 't-membre@example.test')::text, true);
  set local role authenticated;
  select (select count(*) from public.networks) + (select count(*) from public.contacts) + (select count(*) from public.members)
       + (select count(*) from public.member_photos) into v_n;
  r := r || case when v_n = 0 then E'\nok 80 membre désactivé : tout accès coupé immédiatement, même avec une session ouverte'
                 else E'\nKO 80 membre désactivé : ' || v_n || ' lignes visibles' end;
  reset role;

  raise exception E'RAPPORT (rien n''est conservé)%', r;
end;
$test$;
