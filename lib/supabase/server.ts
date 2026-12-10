import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { COOKIE_NAME, hardenCookie, supabaseEnv } from "./shared";

/** Client Supabase côté serveur, porté par la session de la personne connectée (la RLS s'applique). */
export async function createClient() {
  const cookieStore = await cookies();
  const { url, key } = supabaseEnv();

  return createServerClient(url, key, {
    cookieOptions: { name: COOKIE_NAME },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, hardenCookie(options)),
          );
        } catch {
          // Appel depuis un composant serveur : le proxy rafraîchit déjà la session.
        }
      },
    },
  });
}
