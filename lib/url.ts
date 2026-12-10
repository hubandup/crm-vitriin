type Params = Record<string, string | string[] | undefined>;

/** Première valeur d'un paramètre d'URL, ou undefined. */
export const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) || undefined;

/** Adresse de la même page avec quelques paramètres remplacés (une valeur vide retire le paramètre). */
export function withParams(path: string, current: Params, patch: Record<string, string | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(current)) {
    const v = one(value);
    if (v) search.set(key, v);
  }
  for (const [key, value] of Object.entries(patch)) {
    if (value) search.set(key, value);
    else search.delete(key);
  }
  const s = search.toString();
  return s ? `${path}?${s}` : path;
}

/** Liens sortants : on n'affiche un lien que s'il pointe vraiment là où il prétend. */
export const safeLinkedin = (url: string | null) =>
  url && /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\//i.test(url) ? url : null;
export const safeEmail = (email: string | null) =>
  email && /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email) ? email : null;
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/** Adresse de la photo de profil d'un membre. La date de dernière modification sert de version pour le cache du navigateur. */
export const photoUrl = (memberId: string, updatedAt: string) => `/membres/${memberId}/photo?v=${Date.parse(updatedAt) || 0}`;
