import "server-only";
import { cookies } from "next/headers";

export type Theme = "sombre" | "clair";

/** Préférence d'affichage, rien de sensible. Préfixe __Host- : le cookie ne vaut que pour crm.vitriin.com, en HTTPS. */
export const THEME_COOKIE = "__Host-crm-theme";

/** Thème à afficher : sombre par défaut, clair si la personne l'a choisi. Toute autre valeur vaut sombre. */
export async function readTheme(): Promise<Theme> {
  return (await cookies()).get(THEME_COOKIE)?.value === "clair" ? "clair" : "sombre";
}
