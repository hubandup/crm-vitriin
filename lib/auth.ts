import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { SECOND_FACTOR_REQUIRED } from "@/lib/auth-config";
import { createClient } from "@/lib/supabase/server";

export type Member = {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "membre";
};

/**
 * Garde de chaque page et de chaque action : session vérifiée, second facteur validé s'il est exigé,
 * personne présente et active dans la liste d'accès. La base refait ces contrôles (RLS).
 *
 * Pendant l'affichage d'une page, le gabarit et la page partagent le même contrôle (une seule lecture de la
 * liste d'accès par requête). Une action ou une route refait toujours le contrôle : rien n'est gardé d'une
 * requête à l'autre.
 */
export const requireMember = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (!claims) redirect("/connexion");
  if (SECOND_FACTOR_REQUIRED && claims.aal !== "aal2") redirect("/connexion/double-authentification");

  const { data: member } = await supabase
    .from("members")
    .select("id, email, full_name, role")
    .eq("user_id", claims.sub)
    .eq("active", true)
    .maybeSingle<Member>();

  if (!member) {
    await supabase.auth.signOut();
    redirect("/connexion?motif=acces");
  }

  return { supabase, member, userId: claims.sub as string };
});

export async function requireAdmin() {
  const context = await requireMember();
  if (context.member.role !== "admin") redirect("/reseaux");
  return context;
}
