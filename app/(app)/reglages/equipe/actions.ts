"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import type { FormState } from "@/lib/forms";

const inviteSchema = z.object({
  email: z.preprocess((v) => (typeof v === "string" ? v.trim().toLowerCase() : v), z.email("Adresse email invalide.").max(200)),
  full_name: z.string().trim().max(120),
  role: z.enum(["admin", "membre"]),
});

export async function inviteMember(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const parsed = inviteSchema.safeParse({
    email: formData.get("email"),
    full_name: formData.get("full_name") ?? "",
    role: formData.get("role"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Vérifie les champs saisis." };

  const { error } = await supabase.from("members").insert(parsed.data);
  if (error) return { error: error.code === "23505" ? "Cette adresse est déjà dans la liste." : "L'invitation a échoué." };

  revalidatePath("/reglages/equipe");
  return { ok: `${parsed.data.email} peut maintenant se connecter.` };
}

const updateSchema = z.object({
  id: z.uuid(),
  op: z.enum(["activer", "desactiver", "admin", "membre"]),
});

export async function updateMember(formData: FormData): Promise<void> {
  const { supabase, member } = await requireAdmin();
  const parsed = updateSchema.safeParse({ id: formData.get("id"), op: formData.get("op") });
  if (!parsed.success) redirect("/reglages/equipe");

  const { id, op } = parsed.data;
  // On ne se retire pas soi-même ses droits : il faut un autre administrateur pour le faire.
  if (id === member.id && (op === "desactiver" || op === "membre")) redirect("/reglages/equipe?erreur=soi-meme");

  const values = op === "activer" ? { active: true } : op === "desactiver" ? { active: false } : { role: op };
  const { error } = await supabase.from("members").update(values).eq("id", id);
  if (error) redirect(`/reglages/equipe?erreur=${error.code === "23514" ? "dernier-admin" : "echec"}`);

  revalidatePath("/reglages/equipe");
  redirect("/reglages/equipe");
}
