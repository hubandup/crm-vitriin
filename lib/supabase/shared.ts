import type { CookieOptions } from "@supabase/ssr";

const isProd = process.env.NODE_ENV === "production";

/** Préfixe __Host- : cookie lié à crm.vitriin.com seul, jamais partagé avec un autre sous-domaine. */
export const COOKIE_NAME = isProd ? "__Host-crm-vitriin" : "crm-vitriin-dev";

export function supabaseEnv() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Configuration manquante : SUPABASE_URL et SUPABASE_PUBLISHABLE_KEY.");
  }
  return { url, key };
}

/** La session n'est lisible que par le serveur : httpOnly, Secure, sans attribut Domain. */
export function hardenCookie(options: CookieOptions): CookieOptions {
  const { domain: _domain, ...rest } = options;
  void _domain;
  return { ...rest, httpOnly: true, secure: isProd, sameSite: "lax", path: "/" };
}
