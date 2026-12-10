# Sécurité du CRM Vitriin

État au 10 décembre 2026. À relire avant chaque mise en ligne et après chaque changement fait par une IA.

## Le principe

Trois verrous, tous posés dans la base, donc impossibles à contourner depuis l'application :

1. une session ouverte par un code reçu par email ;
2. un second facteur validé (application d'authentification) ;
3. une ligne active dans la liste d'accès `public.members`.

S'il en manque un seul, la base ne renvoie aucune ligne et refuse toute écriture.

## Les portes

### 1. Clés
- Aucune clé dans le dépôt, aucune dans le navigateur. Les deux variables restent côté serveur.
- La clé secrète Supabase (`service_role`) n'est utilisée nulle part.
- Le navigateur ne contacte jamais Supabase : la politique de contenu n'autorise que `crm.vitriin.com`.

### 2. Règles d'accès (RLS)
- RLS active sur les sept tables. Le rôle anonyme n'a aucun droit, sur rien.
- Verrou restrictif `mfa_required` sur chaque table : sans second facteur, zéro ligne.
- Les deux vues s'exécutent avec les droits de l'appelant (`security_invoker`).
- Les droits par défaut du schéma sont retirés : une table créée plus tard naît fermée.

### 3. Propriété des données
- Les identifiants sont des UUID aléatoires.
- Une note est signée par la base du nom de son auteur. Signer pour un autre est refusé.
- La clé de rapprochement d'un réseau est recalculée par la base à chaque écriture.

### 4. Administration
- Deux rôles : administrateur et membre. Les membres ne suppriment rien et ne touchent ni à l'équipe,
  ni aux points de vente, ni à l'import.
- Il reste toujours au moins un administrateur actif : la base refuse de retirer le dernier.
- Journal d'audit écrit par la base. Personne ne peut le modifier ni l'effacer, administrateurs compris.

### 5. Inscription
- Inscription fermée : la base refuse de créer un compte pour une adresse absente de la liste d'accès.
- Aucun mot de passe n'existe : la base l'efface à chaque écriture d'un compte. Déposer un mot de passe
  sur une adresse invitée avant sa première connexion ne donne donc rien.
- Retirer l'accès à quelqu'un coupe la lecture immédiatement, même si sa session est encore ouverte.

### 6. Webhooks et flux entrants
- Aucun pour l'instant. Le jour où Stripe et l'application Vitriin alimenteront les points de vente :
  signature vérifiée, secret côté serveur, écriture limitée aux colonnes de synchronisation.

### 7. Session et navigateur
- Cookie `__Host-crm-vitriin` : lisible par le serveur seul, HTTPS seul, jamais partagé avec
  `app.vitriin.com` ou `www.vitriin.com`.
- Politique de contenu stricte avec jeton à usage unique, interdiction d'affichage dans un cadre,
  HSTS, aucune indexation.
- Les actions refusent toute requête venue d'un autre site (contrôle d'origine de Next.js).
- Les liens issus de fichiers importés (LinkedIn, email) ne sont affichés que s'ils ont la bonne forme.

## Réglages à faire dans Supabase (une fois)

Menu Authentication du projet `crm-vitriin` :

1. **Email, modèles « Magic Link » et « Confirm signup »** : remplacer le lien par le code `{{ .Token }}`.
   Sans cela, l'email contient un lien au lieu du code à six chiffres attendu par l'écran de connexion.
2. **SMTP** : brancher un expéditeur (Brevo, par exemple) avec une adresse `@vitriin.com`.
   Le service d'envoi par défaut est limité à quelques emails par heure.
3. **URL Configuration** : Site URL `https://crm.vitriin.com`, aucune autre adresse de redirection.
4. **Sessions** : durée maximale de 7 jours et déconnexion après 24 heures d'inactivité.
5. **Providers** : laisser Email seul actif. Ne pas activer Téléphone, Anonyme ni fournisseurs externes.

## Vérifications

| Contrôle | Moyen | État |
| --- | --- | --- |
| Types, lint, compilation | `npm run lint`, `npm run build` | Passé le 10 déc. 2026 |
| Redirections sans session, en-têtes, jeton sur chaque script | Serveur lancé en local | Passé le 10 déc. 2026 |
| Requête d'action venue d'un autre site | Serveur lancé en local | Refusée, le 10 déc. 2026 |
| Règles de la base, rôle par rôle (41 essais) | `supabase/tests/securite.sql` | À lancer |
| Conseils de sécurité Supabase | Advisors | Lancé le 10 déc. 2026 : un avertissement, correctif prêt (voir plus bas) |
| Connexion réelle, de bout en bout | Première connexion de Charles | À faire après mise en ligne |

Le script d'essais ne laisse aucune trace : il se termine par une erreur volontaire qui annule tout,
et son rapport est dans le message d'erreur. Chaque ligne commence par « ok » ou « KO ».

## Correctif en attente

Le conseiller de sécurité Supabase signale que la fonction qui inscrit un événement au journal
(`public.log_event`) est appelable par tout membre connecté. Un membre pourrait ajouter au journal de
fausses lignes « application », signées de son nom, sans pouvoir modifier ni effacer les vraies.
Le correctif est écrit dans `supabase/en-attente/journal_hors_api.sql` : la fonction quitte l'API et
devient réservée aux administrateurs. Il supprime l'ancienne fonction, ce qui demande une validation
dans Supabase. À appliquer avant d'inviter quelqu'un d'autre que Charles et Vincent.

## Risques qui restent

- **Première connexion.** Tant qu'un invité n'a pas installé son second facteur, quelqu'un qui lirait
  sa boîte mail pourrait l'installer à sa place. Parade : se connecter dès l'invitation.
- **Lecture d'un fichier Excel.** L'import ouvre un fichier fourni par un administrateur, limité à 3 Mo
  et 5 000 lignes. Un fichier piégé pourrait ralentir le serveur, pas lire la base.
- **Compte Supabase et compte Vercel.** Qui tient ces deux comptes tient tout. Double authentification
  à activer sur les deux, ainsi que sur GitHub.
- **Sauvegardes.** Sauvegarde quotidienne incluse dans l'offre Pro. Restauration à l'instant près en option.
