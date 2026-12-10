"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMember } from "@/lib/auth";
import { eurosToCents, optionalDate, optionalText, optionalWholeNumber, wholeNumber, type FormState } from "@/lib/forms";

const statusSchema = z.enum(["a_prospecter", "en_discussion", "demo_faite", "test_en_cours", "client", "sans_suite"]);

const newNetworkSchema = z.object({
  name: z.string().trim().min(1, "Le nom est obligatoire.").max(160),
  sector: optionalText(120),
  status: statusSchema,
  formule: optionalText(60),
  pos_signed: wholeNumber(),
  pos_potential: optionalWholeNumber(),
  central_fee_cents: eurosToCents,
  pos_fee_cents: eurosToCents,
});

/** Création d'un réseau. Le reste de la fiche se renseigne ensuite d'un clic, champ par champ. */
export async function createNetwork(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember();

  const parsed = newNetworkSchema.safeParse({
    name: formData.get("name"),
    sector: formData.get("sector"),
    status: formData.get("status"),
    formule: formData.get("formule"),
    pos_signed: formData.get("pos_signed"),
    pos_potential: formData.get("pos_potential"),
    central_fee_cents: formData.get("central_fee"),
    pos_fee_cents: formData.get("pos_fee"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Vérifie les champs saisis." };
  }

  // name_key est calculée par la base ; la valeur envoyée ici est remplacée.
  const { data, error } = await supabase
    .from("networks")
    .insert({ ...parsed.data, name_key: parsed.data.name })
    .select("id")
    .single<{ id: string }>();
  if (error || !data) {
    return { error: error?.code === "23505" ? "Un réseau porte déjà ce nom." : "La création a échoué." };
  }

  revalidatePath("/reseaux");
  redirect(`/reseaux?fiche=${data.id}`);
}

const noteSchema = z.object({
  network_id: z.uuid(),
  label: z.string().trim().min(1, "La note est vide.").max(500),
  happened_on: optionalDate,
});

export async function addNote(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember();
  const parsed = noteSchema.safeParse({
    network_id: formData.get("network_id"),
    label: formData.get("label"),
    happened_on: formData.get("happened_on"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Note invalide." };

  const { network_id, label, happened_on } = parsed.data;
  const { error } = await supabase
    .from("journal_entries")
    .insert({ network_id, label, ...(happened_on ? { happened_on } : {}) });
  if (error) return { error: "La note n'a pas pu être enregistrée." };

  revalidatePath("/reseaux");
  return { ok: "Note ajoutée." };
}

/** Champs de la fiche réseau modifiables d'un clic. Tout autre nom de champ est refusé. */
const networkFields = {
  name: z.string().trim().min(1).max(160),
  sector: optionalText(120),
  legal_name: optionalText(160),
  status: statusSchema,
  formule: optionalText(60),
  central_fee_cents: eurosToCents,
  pos_fee_cents: eurosToCents,
  free_until: optionalDate,
  price_guaranteed_until: optionalDate,
  last_action: optionalText(200),
  last_action_on: optionalDate,
  next_step: optionalText(200),
  next_step_on: optionalDate,
  sponsorship: optionalText(300),
  notes: optionalText(4000),
  pos_signed: wholeNumber(),
  pos_potential: optionalWholeNumber(),
} as const;

/** Champs que seul un administrateur modifie. La base applique la même règle (déclencheur networks_guard_pos). */
const adminOnlyFields = new Set(["pos_signed", "pos_potential"]);
const ADMIN_ONLY = "Seul un administrateur modifie les points de vente.";

export async function updateNetworkField(id: string, field: string, value: string): Promise<FormState> {
  const { supabase, member } = await requireMember();

  const networkId = z.uuid().safeParse(id);
  if (!networkId.success || !Object.prototype.hasOwnProperty.call(networkFields, field)) {
    return { error: "Modification refusée." };
  }
  const adminOnly = adminOnlyFields.has(field);
  if (adminOnly && member.role !== "admin") return { error: ADMIN_ONLY };

  const parsed = networkFields[field as keyof typeof networkFields].safeParse(adminOnly ? value.replace(/\s/g, "") : value);
  if (!parsed.success) {
    return { error: field === "name" ? "Le nom est obligatoire (160 caractères au plus)." : "Valeur invalide." };
  }

  const { data, error } = await supabase
    .from("networks")
    .update({ [field]: parsed.data })
    .eq("id", networkId.data)
    .select("id");
  if (error) {
    return {
      error: error.code === "23505" ? "Un réseau porte déjà ce nom." : error.code === "42501" ? ADMIN_ONLY : "L'enregistrement a échoué.",
    };
  }
  if (!data || data.length === 0) return { error: "Ce réseau n'existe plus." };

  revalidatePath("/reseaux");
  return {};
}

const noteFields = {
  label: z.string().trim().min(1).max(500),
  happened_on: z.iso.date(),
} as const;

/** Une note se corrige par son auteur ou par un administrateur : la base en décide. */
export async function updateNote(id: string, field: string, value: string): Promise<FormState> {
  const { supabase } = await requireMember();

  const noteId = z.uuid().safeParse(id);
  if (!noteId.success || !Object.prototype.hasOwnProperty.call(noteFields, field)) {
    return { error: "Modification refusée." };
  }
  const parsed = noteFields[field as keyof typeof noteFields].safeParse(value);
  if (!parsed.success) return { error: field === "label" ? "La note est vide ou trop longue." : "Date invalide." };

  const { data, error } = await supabase
    .from("journal_entries")
    .update({ [field]: parsed.data })
    .eq("id", noteId.data)
    .select("id");
  if (error) return { error: "L'enregistrement a échoué." };
  if (!data || data.length === 0) return { error: "Seul l'auteur de la note ou un administrateur peut la modifier." };

  revalidatePath("/reseaux");
  return {};
}

export async function deleteNote(id: string): Promise<FormState> {
  const { supabase } = await requireMember();

  const noteId = z.uuid().safeParse(id);
  if (!noteId.success) return { error: "Suppression refusée." };

  const { data, error } = await supabase.from("journal_entries").delete().eq("id", noteId.data).select("id");
  if (error) return { error: "La suppression a échoué." };
  if (!data || data.length === 0) return { error: "Seul l'auteur de la note ou un administrateur peut la supprimer." };

  revalidatePath("/reseaux");
  return {};
}
