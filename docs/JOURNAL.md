# Journal du CRM Vitriin

Les changements, les corrections et les incidents, du plus récent au plus ancien.

## 29 décembre 2026 · typographie alignée sur le Manager

Remarque de Charles, une fois le Manager passé au même habillage : « les typos ne sont pas les mêmes ».

**Constat** (site réel)
- Les polices sont les mêmes des deux côtés (DM Sans, DM Mono) et se chargent bien. L'écart venait des
  réglages : texte de base à 14 px contre 15, titre de page en 600 contre 500, libellés DM Mono en 400
  contre 500, grand chiffre à 104 px contre 76, et un lissage forcé (`antialiased`) qui amincit les lettres.

**Changé** (`app/globals.css` : 45 réglages modifiés, aucune règle ajoutée)
- Texte de base 15 px, lissage laissé au navigateur comme dans le Manager.
- Titre de page 34 px en 500, titres de bloc 19 px, nom d'une fiche en 500.
- Libellés DM Mono en 500. Menu, boutons, champs et cellules à 15 px, textes secondaires à 13 et 14 px.
- Grands chiffres : 76 px, puis 46 px et 36 px. Plus de taille au demi-pixel.

**Vérifié**
- Réglages essayés sur le site réel avant la mise en ligne, dans un onglet et sans rien enregistrer :
  page Réseaux et fiche d'un réseau en thème sombre, aucun débordement.
- Une fois en ligne : titre en 500 à 34 px, base 15 px, libellés DM Mono en 500 ; pages Réseaux, Contacts,
  Déploiements et Équipe sans débordement.
- Lint, types, compilation. Essais de sécurité en base : 58 sur 58 (voir l'entrée suivante).

**Pas vérifié**
- Thème clair et écran de téléphone sous ces réglages (seuls des tailles et des graisses changent, pas les couleurs).

## 29 décembre 2026 · lenteur : serveur déplacé à Paris

Signalement de Charles : le CRM est « très lent à l'utilisation ».

**Mesuré avant** (site réel, session de Charles)
- Ouvrir une fiche réseau : 1,1 à 2,0 s. Fermer une fiche : 0,6 à 1,1 s. Changer de page : 0,7 à 1,1 s.
- Page Réseaux côté serveur : 0,9 à 1,3 s avant le premier octet, sur quatre appels.
- Trajet des requêtes : entrée à Paris, exécution à Washington (`cdg1 -> iad1`). La base est à Paris.
- Requête principale de la liste : 3 ms dans la base. Défilement du tableau : 60 images par seconde, aucune
  tâche de plus de 50 ms. L'habillage n'est pas en cause.

**Mesuré après** (site réel, session de Charles, une fois en ligne)
- Ouvrir une fiche réseau : 0,2 à 0,3 s. Fermer une fiche : 0,2 s. Changer de page : 0,2 à 0,25 s
  (Contacts, Déploiements, Équipe, Réseaux).
- Page Réseaux côté serveur : 0,22 à 0,47 s avant le premier octet, sur quatre appels.
- Trajet des requêtes : entrée et exécution à Paris (`cdg1 -> cdg1`).
- Flou sous la fiche : appliqué dans Chrome (`blur(10px)`).

**Cause**
- Région par défaut de Vercel (`iad1`) laissée à la création du projet, le 10 décembre. Chaque page enchaîne
  au moins trois échanges avec la base, et chacun traversait l'Atlantique.

**Changé**
- `vercel.json` (nouveau) : le code serveur s'exécute à Paris (`cdg1`), dans la région de la base. Les
  données sont donc traitées en France.
- `lib/auth.ts` : `requireMember()` passe par `cache()` de React. Pendant l'affichage d'une page, le gabarit
  et la page partagent le même contrôle au lieu de le faire deux fois. Une action ou une route refait
  toujours le contrôle, et rien n'est gardé d'une requête à l'autre (modèle du guide d'authentification de
  Next, `node_modules/next/dist/docs/app/guides/authentication.md`).

**Corrigé**
- *Page non floutée sous la fiche, dans Chrome.* Cause : à la compilation, seule la ligne préfixée
  `-webkit-backdrop-filter` était gardée quand elle suivait la ligne standard, et Chrome ne lit pas la ligne
  préfixée. Correctif : ligne préfixée d'abord dans `app/globals.css`. L'ancien fichier avait la même
  écriture, le défaut date donc vraisemblablement de la première version. Il ne se voyait pas en local, où
  la feuille n'est pas compilée de la même façon. Essayé en direct sur le site réel : le flou ne change pas
  la cadence d'affichage.

**Vérifié**
- Lint, types, compilation.
- Serveur de production lancé en local, sans session : dix routes renvoyées vers la connexion, action de
  thème refusée, six en-têtes de sécurité sur six, jeton sur chaque script.
- Feuille compilée : la règle du voile contient bien les deux lignes de flou.

- Essais de sécurité en base rejoués l'après-midi, avec la validation de Charles dans Supabase : 58 sur 58.
  Rien n'est resté en base (aucune ligne d'essai, 2 administrateurs actifs, 3 membres, 677 réseaux,
  1 066 contacts, 11 migrations). La mise en ligne a attendu ce rejeu.

**Pas vérifié**
- Cadence d'affichage : Chrome plafonnait à 30 images par seconde pendant la seconde moitié des mesures, page
  au repos comprise (60 quelques minutes plus tôt). Cause extérieure au CRM, non identifiée.

## 29 décembre 2026 · habillage « soft UI », sombre par défaut

Demande de Charles, à partir de trois vidéos de référence puis d'une maquette qu'il a validée : refaire
l'habillage du CRM dans ce style, thème sombre par défaut, thème clair au choix. Seul l'habillage change :
ni les données, ni les droits, ni les parcours.

**Changé**
- Toute l'interface : une seule matière (fond et surfaces de la même couleur), relief par ombres doubles,
  « écrans » en creux pour les chiffres, grands chiffres fins, petits libellés en capitales (DM Mono),
  un seul accent, le magenta Vitriin.
- Thème sombre par défaut. Interrupteur « Thème » en bas du menu pour passer en clair. Le choix est mémorisé
  un an sur le poste, et la page de connexion suit le même thème.
- Page Réseaux : trois blocs en tête (points de vente et objectif 2027, abonnements et échéances, contacts
  par statut LinkedIn).
- L'objectif 2027 quitte le menu. Il est dans le premier bloc de la page Réseaux, sous forme de jauge.
- Déploiements (page et fiche réseau) : jauge à cinq étapes à la place de la frise, prochain jalon dans une
  étiquette.
- Statuts : pastilles en creux, couleurs propres à chaque thème.

**Écarts voulus par rapport aux vidéos de référence**
- Textes plus contrastés, pour rester lisibles sur un écran de travail.
- Lignes des tableaux à plat, séparées par un filet : un tableau de 677 réseaux en relief serait illisible.
- Bouton principal en magenta plein, pour qu'une seule action ressorte par écran.

**Remplacé** (ancien code retiré)
- Styles `.glass`, `.hero*`, `.bub*`, `.bubbles`, `.target*`, `.stack`, `.stat`, `.timeline`.
- Bloc « Objectif 2027 » du menu, avec sa requête.

**Ajouté**
- `lib/theme.ts`, `app/(app)/actions.ts` (action `setTheme`), `components/ThemeToggle.tsx`,
  `components/Gauge.tsx`.

**Dépendance**
- `@fontsource/dm-mono`. La police est servie par le CRM lui-même, comme DM Sans : aucun appel vers l'extérieur.

**Sécurité**
- Nouveau cookie `__Host-crm-theme` : une préférence d'affichage, rien de sensible. Détail dans
  `docs/SECURITE.md`, porte 7.
- Aucune migration, aucun changement en base.

**Corrigé**
- *Bas du menu hors d'atteinte sur les longues listes.* Le menu prenait toute la hauteur de la page : sur
  la liste des réseaux (100 lignes), le thème, le profil et la déconnexion se retrouvaient tout en bas,
  après 7 000 pixels de défilement. Défaut présent depuis la première version, passé inaperçu parce que les
  contrôles locaux utilisaient sept réseaux d'exemple. Vu en ouvrant le site réel juste après la mise en
  ligne de l'habillage, et corrigé dans la foulée : sur ordinateur, le menu reste à l'écran pendant que la
  page défile, et défile sur lui-même si la fenêtre est trop basse. Sur téléphone, rien ne change.

**Vérifié**
- Lint, types, compilation.
- Site réel, avec la session ouverte de Charles, en lecture seule : Réseaux, fiche Jardival, Contacts,
  Déploiements, Équipe. Thème sombre, polices chargées, données réelles en place, aucun bloc écrasé,
  champ de saisie de la fiche lisible une fois ouvert.
- Menu mesuré à quatre tailles de fenêtre (portable, fenêtre basse, fenêtre étroite, téléphone).
- Serveur de production lancé en local, sans session : six routes renvoyées vers la connexion, en-têtes de
  sécurité présents, jeton sur chaque script (12 sur 12), thème sombre par défaut, cookie « clair » pris en
  compte, cookie falsifié ignoré, action de thème refusée sans session et depuis un autre site, aucune
  adresse externe dans la page ni dans la feuille de styles.
- Navigateur piloté en local sur des données d'exemple : onze écrans regardés en thème sombre ; Réseaux,
  fiche réseau et profil regardés en thème clair ; vue téléphone ; bascule de thème (effet immédiat,
  conservée après rechargement).
- Contraste des textes secondaires mesuré : 7,2 pour 1 en sombre, 5,4 pour 1 en clair (seuil AA : 4,5).
- Essais de sécurité en base : 58 sur 58, aucune trace laissée. Conseils Supabase inchangés.

**Pas vérifié**
- Aucun enregistrement n'a été rejoué sous le nouvel habillage : ni la modification d'un champ, ni l'ajout
  d'une note, ni l'envoi d'une photo. Sur le site réel, un champ de la fiche a été ouvert puis annulé, sans
  rien écrire. Le code de saisie n'a pas changé, seul son style.
- En thème clair, seuls Réseaux, la fiche et le profil ont été regardés. Les autres écrans utilisent les
  mêmes composants et les mêmes couleurs.

## 10 décembre 2026 · photos de profil, points de vente réservés aux administrateurs

Deux décisions de Charles, à la suite de la fiche modifiable d'un clic.

**Ajouté**
- Photo de profil par membre. Page « Mon profil » (clic sur son nom, en bas du menu) pour choisir, changer
  ou retirer sa photo. Un administrateur peut faire de même pour chacun depuis Réglages, Équipe.
  La photo remplace les initiales sur les notes du journal, dans le menu et dans la liste de l'équipe.
- Points de vente signés et potentiels : modifiables d'un clic dans la fiche réseau, par les administrateurs
  seulement. Les autres membres les voient sans pouvoir les changer.

**Base**
- Migration `points_de_vente_reserves_aux_admins` : déclencheur `networks_guard_pos`.
- Migration `photos_de_profil` : table `member_photos` (RLS, verrou `mfa_required`, trace d'audit sans l'image).

**Dépendance**
- `sharp`, pour redessiner et réencoder chaque photo côté serveur. Déjà présente comme dépendance de Next,
  désormais déclarée.

**Corrigé**
- *Bloc « Dernière action / Prochaine étape » écrasé.* Quand la fiche était plus haute que la fenêtre, ce
  bloc tombait à zéro de hauteur et disparaissait. Défaut présent depuis la création de la fiche, vu lors du
  contrôle à hauteur d'écran d'ordinateur portable. Correctif : chaque bloc de la fiche garde sa hauteur de contenu.
- Le contrôle d'entrée imposait « aucun cache » à toutes les réponses. Il laisse maintenant la route des
  photos fixer son propre cache privé.

**Vérifié**
- Lint, types, compilation.
- Essais de sécurité en base : 58 sur 58 (neuf nouveaux), aucune trace laissée.
- Les onze fichiers de migration du dépôt sont identiques à ce qui est appliqué en base.
- Traitement des photos sur des images d'essai : JPEG, PNG et WebP acceptés, SVG, GIF et faux JPEG refusés,
  métadonnées retirées, sortie en WebP 256 px.
- Navigateur piloté en local : recadrage et envoi d'une photo de 1600 × 1200, message sur fichier illisible,
  points de vente modifiables en vue administrateur et figés en vue membre.

**Pas vérifié**
- L'envoi réel d'une photo jusqu'à la base, puis son affichage, faute de session réelle pendant les essais.
  À contrôler au premier envoi.

## 10 décembre 2026 · fiche réseau modifiable d'un clic

Demande de Charles : tout se passe dans la fiche du réseau, sans bouton « Modifier » ni renvoi vers une autre page.

**Changé**
- Fiche réseau : chaque texte se modifie en cliquant dessus (nom, secteur, raison sociale, dernière action,
  prochaine étape, tarifs, échéances, parrainage, notes). Les pastilles Statut et Formule ouvrent une liste ;
  la formule accepte aussi une saisie libre. Entrée ou sortie du champ enregistre, Échap annule.
- Restent en lecture seule : les montants calculés par la base (abonnement facturé, valeur catalogue,
  compteurs de contacts). Les points de vente, d'abord figés, sont devenus modifiables par les administrateurs
  le soir même (entrée ci-dessus).
- Contacts : gérés dans la fiche. Ajout, modification champ par champ, champs LinkedIn (profil, constat,
  poste actuel, entreprise actuelle, toujours en marketing ou communication), suppression pour les administrateurs.
  Le bouton « Voir les contacts » disparaît.
- Journal : chaque note affiche son auteur (pastille aux initiales, prénom et nom). L'auteur d'une note et les
  administrateurs peuvent la corriger et la supprimer.
- Un montant avec centimes s'affiche avec ses centimes (39,50 €) au lieu d'être arrondi.

**Remplacé**
- Le formulaire complet de modification d'un réseau et son action `saveNetwork` : le formulaire ne sert plus
  qu'à la création (`createNetwork`), avec l'essentiel. Les modifications passent par `updateNetworkField`,
  qui n'accepte qu'une liste fermée de champs.

**Base**
- Migration `journal_corrigeable` : droit de modifier le texte et la date d'une note, pour son auteur ou un
  administrateur ; suppression ouverte à l'auteur. L'auteur et le réseau d'une note restent intouchables.

**Corrigé en cours de route**
- Une date à moitié tapée vaut « vide » pour le navigateur : sortir du champ aurait effacé la date en place.
  Le champ refuse maintenant d'enregistrer une saisie incomplète.
- Après un refus d'enregistrement, le champ perdait la main et Échap ne répondait plus. La main lui est rendue.

**Vérifié**
- Lint, types, compilation.
- Essais de sécurité en base : 49 sur 49 (sept nouveaux, sur le journal), aucune trace laissée.
- Les neuf fichiers de migration du dépôt sont identiques à ce qui est appliqué en base.
- Fiche pilotée dans un navigateur en local, sur des données d'exemple : ouverture des champs, listes,
  enregistrement, refus, annulation, vue membre sans les suppressions réservées.

**Pas fait**
- Photo de profil : ajoutée le soir même, voir l'entrée ci-dessus.
- Le conseiller Supabase signale la protection contre les mots de passe compromis comme désactivée. Sans effet
  ici (aucun mot de passe accepté), réglage à activer dans Supabase pour revenir à zéro remarque.

## 10 décembre 2026 · second facteur suspendu

- Décision de Charles : la connexion se fait avec le seul code reçu par email, sans application
  d'authentification, « pour le moment ».
- Base : `app.mfa_ok()` n'exige plus le niveau `aal2` (migration `second_facteur_suspendu`). Elle exige
  toujours une session ouverte par un code ou un lien reçu par email.
- Application : un seul interrupteur, `SECOND_FACTOR_REQUIRED` dans `lib/auth-config.ts`, lu par le contrôle
  d'entrée, la garde des pages et l'action de connexion. Les écrans de double authentification restent en place.
- Essais de sécurité mis à jour (noms préfixés « ZZTest », indépendants des données). Rejoués le soir même
  avec la fiche modifiable d'un clic : voir l'entrée ci-dessus.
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
