const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const number = new Intl.NumberFormat("fr-FR");
const dayMonthYear = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const monthYear = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "numeric", timeZone: "UTC" });
const dateTime = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" });

export const fmtEuros = (cents: number) => euros.format(cents / 100);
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
