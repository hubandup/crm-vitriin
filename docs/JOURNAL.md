# Journal du CRM Vitriin

Les changements, les corrections et les incidents, du plus récent au plus ancien.

## 10 décembre 2026 · second facteur suspendu

- Décision de Charles : la connexion se fait avec le seul code reçu par email, sans application
  d'authentification, « pour le moment ».
- Base : `app.mfa_ok()` n'exige plus le niveau `aal2` (migration `second_facteur_suspendu`). Elle exige
  toujours une session ouverte par un code ou un lien reçu par email.
- Application : un seul interrupteur, `SECOND_FACTOR_REQUIRED` dans `lib/auth-config.ts`, lu par le contrôle
  d'entrée, la garde des pages et l'action de connexion. Les écrans de double authentification restent en place.
- Essais de sécurité mis à jour (noms préfixés « ZZTest », indépendants des données). À rejouer : la
  confirmation demandée par Supabase est restée sans réponse.
- Première connexion réelle réussie plus tôt dans la journée, avec code email puis application.

## 10 décembre 2026 · création

**Mis en place**
- Projet Supabase `crm-vitriin` (Paris), séparé de la base de l'application Vitriin.
- Schéma : équipe, journal d'audit, réseaux, points de vente, contacts, déploiements, notes.
- Application : connexion par code reçu par email puis double authentification, Réseaux (vue d'ensemble,
  tableau ou cartes, fiche latérale), Contacts (recherche, filtre LinkedIn, fiche latérale, création et modification),
  Points de vente (filtres payeur et état), Déploiements (parcours en cinq étapes),
  Réglages (équipe, import Excel, journal d'audit).

**Corrigé avant mise en ligne**
- *Casse des adresses à l'inscription.* Une adresse invitée saisie avec des majuscules était refusée.
  Dans une fonction à chemin de recherche vide, l'égalité insensible à la casse n'est pas visible et la
  comparaison retombait sur du texte strict. Trouvé par l'essai 04. Correctif : comparaison en minuscules
  (`correctif_casse_email`).
- *Import trop lent.* La clé de rapprochement était recalculée pour chaque couple ligne et réseau, de quoi
  dépasser le délai maximal d'une requête sur le fichier de 1 095 contacts. Correctif : clé calculée une
  fois par ligne (`import_contacts_rapide`).
- *Sessions par mot de passe.* Par défaut, Supabase accepte la connexion par mot de passe. Quelqu'un aurait
  pu déposer un mot de passe sur une adresse invitée avant sa première connexion. Correctif : la base efface
  tout mot de passe, et les données exigent une session ouverte par un code reçu par email
  (`durcissement_sessions`).
- *Préchargements.* Le contrôle d'entrée ne passait pas sur les requêtes de préchargement. Il passe
  maintenant sur toutes les requêtes. La garde de chaque page couvrait déjà ce cas.
- *Journal exposé par l'API.* Tout membre connecté pouvait ajouter de fausses lignes « application » au
  journal, signées de son nom. Signalé par le conseiller de sécurité Supabase. Correctif : la fonction
  quitte l'API et devient réservée aux administrateurs (`journal_hors_api`).

**Vérifié**
- Essais de sécurité en base : 41 sur 41, aucune trace laissée.
- Conseiller de sécurité Supabase : aucune alerte.
- Les sept fichiers de migration du dépôt sont identiques à ce qui est appliqué en base.

**Données de départ**
- Liste d'accès : Charles (administrateur), Vincent (membre).
- Liste d'accès, ajout : `charles@hubandup.com` (administrateur), pour une première connexion sans attendre le SMTP.
  Le service d'envoi intégré de Supabase n'écrit qu'aux membres de l'organisation, dont cette adresse est la seule.
- Réseaux : Brisach, Jardival, Groupama, Master Pro (alias COFAQ), Utile, Coopérative U (alias Système U).
  Dates de fin de gratuité (Jardival) et de prix garanti (Brisach) reprises de la maquette, à confirmer.

**Réglages hors dépôt**
- DNS : `crm.vitriin.com` pointe sur Vercel (CNAME posé chez OVH).
- Supabase, Authentication : Site URL passée à `https://crm.vitriin.com` ; modèles « Magic link or OTP » et
  « Confirm sign up » réécrits en français avec le code à six chiffres, objet « Votre code de connexion au
  CRM Vitriin ».
- Restent à faire avant la première connexion : la variable `SUPABASE_PUBLISHABLE_KEY` dans Vercel et le
  SMTP dans Supabase.

**Pas encore fait**
- Synchronisation des points de vente depuis l'application Vitriin et Stripe.
- Vue calendrier des déploiements, présente sur la maquette.
- Suppression d'un contact depuis l'écran (possible en base pour un administrateur).
