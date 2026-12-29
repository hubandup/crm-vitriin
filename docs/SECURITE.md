# Sécurité du CRM Vitriin

État au 10 décembre 2026. À relire avant chaque mise en ligne et après chaque changement fait par une IA.

## Le principe

Deux verrous, tous deux posés dans la base, donc impossibles à contourner depuis l'application :

1. une session ouverte par un code à usage unique reçu par email ;
2. une ligne active dans la liste d'accès `public.members`.

S'il en manque un, la base ne renvoie aucune ligne et refuse toute écriture.

Un troisième verrou existe et il est **suspendu depuis le 10 décembre 2026**, à la demande de Charles pour
alléger la connexion : le second facteur (code d'une application d'authentification). Conséquence à avoir
en tête : qui lit la boîte mail d'un membre peut entrer dans le CRM. La protection de ces boîtes mail
(mot de passe solide, double authentification côté messagerie) compte donc double.

Pour le rétablir, deux gestes à faire ensemble : passer `SECOND_FACTOR_REQUIRED` à `true` dans
`lib/auth-config.ts`, et remettre la condition `aal2` dans la fonction `app.mfa_ok()` (le modèle est dans la
migration `durcissement_sessions`). Les écrans et les facteurs déjà installés sont conservés.

## Les portes

### 1. Clés
- Aucune clé dans le dépôt, aucune dans le navigateur. Les deux variables restent côté serveur.
- La clé secrète Supabase (`service_role`) n'est utilisée nulle part.
- Le navigateur ne contacte jamais Supabase : la politique de contenu n'autorise que `crm.vitriin.com`.

### 2. Règles d'accès (RLS)
- RLS active sur les huit tables. Le rôle anonyme n'a aucun droit, sur rien.
- Verrou restrictif `mfa_required` sur chaque table : sans session ouverte par un code email, zéro ligne.
  C'est aussi là que se décide le second facteur quand il est exigé.
- Les deux vues s'exécutent avec les droits de l'appelant (`security_invoker`).
- Les droits par défaut du schéma sont retirés : une table créée plus tard naît fermée.

### 3. Propriété des données
- Les identifiants sont des UUID aléatoires.
- Une note est signée par la base du nom de son auteur. Signer pour un autre est refusé.
- Une note se corrige ou se supprime par son auteur ou par un administrateur, personne d'autre. Seuls son
  texte et sa date sont modifiables : la base refuse de changer l'auteur ou le réseau d'une note.
  Chaque correction et chaque suppression sont inscrites au journal d'audit.
- La clé de rapprochement d'un réseau est recalculée par la base à chaque écriture.

### 4. Administration
- Deux rôles : administrateur et membre. Les membres ne suppriment rien, sauf leurs propres notes et leur
  propre photo, et ne touchent ni à l'équipe, ni aux points de vente, ni à l'import. Supprimer un contact ou
  un réseau reste réservé aux administrateurs.
- Les points de vente signés et potentiels d'un réseau ne se modifient que par un administrateur : un
  déclencheur de la base refuse le changement à tout autre membre, quel que soit le chemin. Un membre les
  saisit seulement à la création d'un réseau.
- Il reste toujours au moins un administrateur actif : la base refuse de retirer le dernier.
- Journal d'audit écrit par la base. Personne ne peut le modifier ni l'effacer, administrateurs compris.
- La fonction qui inscrit un événement au journal est hors de portée de l'API et réservée aux administrateurs.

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
- Cookie `__Host-crm-theme` : le thème d'affichage choisi (sombre ou clair), rien de sensible. Mêmes
  protections que le cookie de session. Seul un membre connecté peut le poser, deux valeurs sont admises,
  et toute autre valeur lue vaut « sombre » : rien de ce qu'il contient n'est recopié dans la page.
- Politique de contenu stricte avec jeton à usage unique, interdiction d'affichage dans un cadre,
  HSTS, aucune indexation.
- Les actions refusent toute requête venue d'un autre site (contrôle d'origine de Next.js).
- Les liens issus de fichiers importés (LinkedIn, email) ne sont affichés que s'ils ont la bonne forme.

### 8. Photos de profil
- Le fichier envoyé n'est jamais stocké tel quel. Le serveur n'accepte que JPEG, PNG et WebP, reconnus à
  leurs premiers octets, puis redessine l'image en carré de 256 px et la réencode en WebP. Un fichier qui
  n'est pas une vraie image est refusé, et les métadonnées (lieu, appareil) disparaissent.
- Limites : 2 Mo à l'envoi, 40 millions de pixels à la lecture, 100 Ko en base (contrainte de la table).
- Stockage dans la table `member_photos`, sous RLS et sous le verrou `mfa_required` comme le reste. Chacun
  gère sa photo, un administrateur peut gérer celle des autres. Aucun espace de stockage public.
- Les photos sont servies par l'application (`/membres/<id>/photo`), aux seuls membres connectés. Cache
  privé de sept jours dans le navigateur : c'est la seule réponse du CRM qui se met en cache.
- Chaque changement de photo est inscrit au journal d'audit, sans l'image.

## Réglages Supabase (menu Authentication du projet `crm-vitriin`)

| Réglage | État au 10 déc. 2026 |
| --- | --- |
| Site URL `https://crm.vitriin.com`, aucune autre adresse de redirection | Fait |
| Modèles « Magic link or OTP » et « Confirm sign up » : le code `{{ .Token }}` à la place du lien | Fait |
| Fournisseurs : Email seul actif (ni Téléphone, ni Anonyme, ni fournisseur externe) | Vérifié |
| SMTP propre (Brevo, par exemple) avec une adresse `@vitriin.com` | **À faire** |
| Sessions : durée maximale de 7 jours, déconnexion après 24 heures d'inactivité | À faire |

Le SMTP est obligatoire : sans lui, Supabase n'envoie de code qu'aux adresses membres de l'organisation
Supabase et refuse toutes les autres.

## Vérifications

| Contrôle | Moyen | État |
| --- | --- | --- |
| Types, lint, compilation | `npm run lint`, `npm run build` | Passé le 29 déc. 2026 |
| Redirections sans session, en-têtes, jeton sur chaque script | Serveur lancé en local | Passé le 29 déc. 2026 |
| Requête d'action venue d'un autre site | Serveur lancé en local | Refusée, le 29 déc. 2026 (action de thème) |
| Cookie de thème : valeur par défaut, valeur falsifiée, pose sans session | Serveur lancé en local | Passé le 29 déc. 2026 : sombre par défaut, valeur falsifiée ignorée, aucune pose sans session |
| Règles de la base, rôle par rôle | `supabase/tests/securite.sql` | 58 sur 58 le 29 déc. 2026 : second facteur suspendu, journal corrigeable, points de vente réservés aux administrateurs, photos de profil. Aucune trace laissée |
| Conseils de sécurité Supabase | Advisors | Le 29 déc. 2026 : une remarque, « Leaked Password Protection Disabled ». Sans effet ici, le CRM n'accepte aucun mot de passe (la base les efface et ferme les données aux sessions ouvertes par mot de passe). Réglage à activer dans Supabase si l'on veut zéro remarque |
| Connexion réelle, de bout en bout | Première connexion de Charles | Réussie le 10 déc. 2026 (code email puis application), avant la suspension |
| Fichiers de migration identiques à la base | Empreintes comparées une à une | Onze sur onze le 10 déc. 2026 |
| Traitement des photos : formats acceptés, faux fichier, métadonnées, poids | Script local sur des images d'essai | Passé le 10 déc. 2026 |
| Envoi et affichage réels d'une photo, de bout en bout | Premier envoi de Charles | **À faire** : non testable sans session réelle |
| Fiche réseau : clic, enregistrement, refus, annulation, date incomplète | Navigateur piloté en local sur des données d'exemple | Passé le 10 déc. 2026 |

Le script d'essais ne laisse aucune trace : il se termine par une erreur volontaire qui annule tout,
et son rapport est dans le message d'erreur. Chaque ligne commence par « ok » ou « KO ».

## Risques qui restent

- **Boîte mail.** Second facteur suspendu : la boîte mail d'un membre est la seule clé d'entrée.
  Parades : double authentification sur la messagerie, durée de session limitée, retrait immédiat de
  l'accès en cas de doute (Réglages, Équipe).
- **Lecture d'un fichier Excel.** L'import ouvre un fichier fourni par un administrateur, limité à 3 Mo
  et 5 000 lignes. Un fichier piégé pourrait ralentir le serveur, pas lire la base.
- **Lecture d'une image.** Une photo de profil est décodée par la bibliothèque `sharp`. Une image piégée
  pourrait ralentir ou faire échouer la requête, pas lire la base. Garder `sharp` à jour.
- **Photos dans le cache du navigateur.** Une photo déjà affichée reste jusqu'à sept jours dans le cache
  du poste, même après déconnexion. Elle n'y est lisible que depuis ce poste.
- **Compte Supabase et compte Vercel.** Qui tient ces deux comptes tient tout. Double authentification
  à activer sur les deux, ainsi que sur GitHub.
- **Sauvegardes.** Sauvegarde quotidienne incluse dans l'offre Pro. Restauration à l'instant près en option.
