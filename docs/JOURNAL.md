# Journal du CRM Vitriin

Les changements, les corrections et les incidents, du plus récent au plus ancien.

## 10 décembre 2026 · création

**Mis en place**
- Projet Supabase `crm-vitriin` (Paris), séparé de la base de l'application Vitriin.
- Schéma : équipe, journal d'audit, réseaux, points de vente, contacts, déploiements, notes.
- Application : connexion par code reçu par email puis double authentification, Réseaux (vue d'ensemble,
  tableau ou cartes, fiche latérale), Contacts (recherche, filtre LinkedIn, fiche latérale),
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

**En attente de validation**
- *Journal hors de l'API.* Correctif prêt dans `supabase/en-attente/journal_hors_api.sql`, non appliqué :
  il supprime une fonction et Supabase demande une confirmation.
- *Essais de sécurité en base.* Première passe interrompue par le défaut de casse, depuis corrigé.
  Le script complet reste à rejouer.

**Pas encore fait**
- Synchronisation des points de vente depuis l'application Vitriin et Stripe.
- Vue calendrier des déploiements, présente sur la maquette.
- Création et modification d'un contact à la main.
