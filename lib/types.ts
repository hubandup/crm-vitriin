export type NetworkStatus = "a_prospecter" | "en_discussion" | "demo_faite" | "test_en_cours" | "client" | "sans_suite";

export type Network = {
  id: string;
  name: string;
  sector: string | null;
  legal_name: string | null;
  siren: string | null;
  website: string | null;
  status: NetworkStatus;
  formule: string | null;
  pos_signed: number;
  pos_potential: number | null;
  central_fee_cents: number;
  pos_fee_cents: number;
  free_until: string | null;
  price_guaranteed_until: string | null;
  last_action: string | null;
  last_action_on: string | null;
  next_step: string | null;
  next_step_on: string | null;
  sponsorship: string | null;
  notes: string | null;
  catalog_monthly_cents: number;
  billed_monthly_cents: number;
  contacts_total: number;
  contacts_en_poste: number;
};

export type Contact = {
  id: string;
  network_id: string | null;
  company_name: string | null;
  first_name: string | null;
  last_name: string | null;
  job_title: string | null;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  linkedin_url: string | null;
  linkedin_status: string | null;
  linkedin_bucket: LinkedinBucket;
};

export type LinkedinBucket = "en_poste" | "parti" | "non_retrouve" | "a_confirmer" | "non_verifie";

export type PointOfSale = {
  id: string;
  network_id: string;
  name: string;
  banner: string | null;
  city: string | null;
  postal_code: string | null;
  kind: "franchise" | "independant" | "integre";
  payer: "centrale" | "magasin";
  payment_method: "sepa" | "carte" | null;
  payment_status: "a_jour" | "essai" | "en_retard" | "non_souscrit" | "resilie";
  next_due: string | null;
  activation: "invite" | "compte_cree" | "comptes_connectes" | "suspendu";
};

export type Deployment = {
  id: string;
  network_id: string;
  current_step: number;
  completed: boolean;
  step_note: string | null;
  next_milestone: string | null;
  next_milestone_on: string | null;
  stores_connected: number;
};

export type JournalEntry = {
  id: string;
  happened_on: string;
  label: string;
};

export const STATUS: Record<NetworkStatus, { label: string; dot: string; group: "client" | "cours" | "prospect" | "perdu"; rank: number }> = {
  client: { label: "Client", dot: "var(--st-client)", group: "client", rank: 0 },
  test_en_cours: { label: "Test en cours", dot: "var(--st-test)", group: "cours", rank: 1 },
  demo_faite: { label: "Démo faite", dot: "var(--st-demo)", group: "cours", rank: 2 },
  en_discussion: { label: "En discussion", dot: "var(--st-talk)", group: "cours", rank: 3 },
  a_prospecter: { label: "À prospecter", dot: "var(--st-prospect)", group: "prospect", rank: 4 },
  sans_suite: { label: "Sans suite", dot: "var(--st-lost)", group: "perdu", rank: 5 },
};

export const LINKEDIN: Record<LinkedinBucket, { label: string; dot: string }> = {
  en_poste: { label: "En poste", dot: "var(--st-client)" },
  parti: { label: "A quitté la société", dot: "var(--st-talk)" },
  non_retrouve: { label: "Non retrouvé", dot: "var(--st-prospect)" },
  a_confirmer: { label: "À confirmer", dot: "var(--st-demo)" },
  non_verifie: { label: "Non vérifié", dot: "var(--st-lost)" },
};

export const DEPLOY_STEPS = ["Cadrage", "Set-up centrale", "Import des magasins", "Connexion des comptes", "Première campagne"] as const;

/** Objectif 2027 en points de vente (lancement + 500). À rendre réglable plus tard. */
export const POS_TARGET = 607;

export const NETWORK_COLUMNS =
  "id, name, sector, legal_name, siren, website, status, formule, pos_signed, pos_potential, central_fee_cents, pos_fee_cents, free_until, price_guaranteed_until, last_action, last_action_on, next_step, next_step_on, sponsorship, notes, catalog_monthly_cents, billed_monthly_cents, contacts_total, contacts_en_poste";

export const POS_KIND: Record<PointOfSale["kind"], string> = {
  franchise: "Franchisé",
  independant: "Indépendant",
  integre: "Intégré",
};

export const POS_PAYER: Record<PointOfSale["payer"], string> = {
  centrale: "La centrale",
  magasin: "Le magasin",
};

export const POS_PAYMENT: Record<PointOfSale["payment_status"], { label: string; tone: "" | "late" | "ghost" }> = {
  a_jour: { label: "À jour", tone: "" },
  essai: { label: "Essai", tone: "" },
  en_retard: { label: "En retard", tone: "late" },
  non_souscrit: { label: "Non souscrit", tone: "ghost" },
  resilie: { label: "Résilié", tone: "ghost" },
};

export const POS_ACTIVATION: Record<PointOfSale["activation"], string> = {
  invite: "Invité",
  compte_cree: "Compte créé",
  comptes_connectes: "Comptes connectés",
  suspendu: "Suspendu",
};

/** Constats de la vérification LinkedIn, tels qu'écrits dans les fichiers importés (le statut résumé en découle). */
export const LINKEDIN_STATUSES = [
  "Toujours en poste (même entreprise, même fonction)",
  "Même entreprise, a changé de fonction",
  "A quitté l'entreprise, toujours en marketing/com",
  "A quitté l'entreprise, hors marketing/com",
  "A quitté l'entreprise, sans poste actuel affiché",
  "Autre entreprise, hors marketing/com",
  "Profil trouvé, situation à confirmer",
  "Non identifié (seulement des homonymes)",
  "Introuvable sur LinkedIn",
  "Pas de nom de contact dans le fichier",
] as const;

/** Formules proposées dans la fiche réseau. La saisie libre reste possible. */
export const FORMULES = ["Lancement", "Standard", "Offert 1 an", "Offert", "Test"] as const;

/** Contact tel qu'affiché et modifié dans la fiche réseau. */
export type CardContact = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  job_title: string | null;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  notes: string | null;
  linkedin_url: string | null;
  linkedin_status: string | null;
  linkedin_bucket: LinkedinBucket;
  linkedin_title: string | null;
  linkedin_company: string | null;
  still_marketing: boolean | null;
};

/** Note du journal, avec son auteur. */
export type CardNote = {
  id: string;
  happened_on: string;
  label: string;
  author_id: string | null;
  /** Nom complet de l'auteur, ou null si le compte n'existe plus ou si la note vient d'un import. */
  author_name: string | null;
  /** Adresse de sa photo de profil, ou null. */
  author_photo: string | null;
};
