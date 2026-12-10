const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const eurosCents = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2 });
const number = new Intl.NumberFormat("fr-FR");
const dayMonthYear = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const monthYear = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "numeric", timeZone: "UTC" });
const dateTime = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" });

/** Montant en euros : sans décimales quand il est rond, avec les centimes sinon. */
export const fmtEuros = (cents: number) => (cents % 100 === 0 ? euros : eurosCents).format(cents / 100);
/** Montant tel qu'on le saisit dans un champ : « 19,5 », vide pour zéro. */
export const eurosInput = (cents: number) => (cents ? String(cents / 100).replace(".", ",") : "");
export const fmtNumber = (n: number) => number.format(n);
export const fmtDate = (iso: string | null) => (iso ? dayMonthYear.format(new Date(iso)) : "—");
export const fmtMonth = (iso: string | null) => (iso ? monthYear.format(new Date(iso)) : "—");
export const fmtDateTime = (iso: string) => dateTime.format(new Date(iso));

export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}
