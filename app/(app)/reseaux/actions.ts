"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMember } from "@/lib/auth";
import { eurosToCents, optionalDate, optionalText, optionalWholeNumber, wholeNumber, type FormState } from "@/lib/forms";

const networkSchema = z.object({
  id: z.preprocess((v) => (typeof v === "string" && v !== "" ? v : undefined), z.uuid().optional()),
  name: z.string().trim().min(1, "Le nom est obligatoire.").max(160),
  sector: optionalText(120),
  status: z.enum(["a_prospecter", "en_discussion", "demo_faite", "test_en_cours", "client", "sans_suite"]),
  formule: optionalText(60),
  pos_signed: wholeNumber(),
  pos_potential: optionalWholeNumber(),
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
});

export async function saveNetwork(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember();

  const parsed = networkSchema.safeParse({
    id: formData.get("id"),
    name: formData.get("name"),
    sector: formData.get("sector"),
    status: formData.get("status"),
    formule: formData.get("formule"),
    pos_signed: formData.get("pos_signed"),
    pos_potential: formData.get("pos_potential"),
    central_fee_cents: formData.get("central_fee"),
    pos_fee_cents: formData.get("pos_fee"),
    free_until: formData.get("free_until"),
    price_guaranteed_until: formData.get("price_guaranteed_until"),
    last_action: formData.get("last_action"),
    last_action_on: formData.get("last_action_on"),
    next_step: formData.get("next_step"),
    next_step_on: formData.get("next_step_on"),
    sponsorship: formData.get("sponsorship"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Vérifie les champs saisis." };
  }

  const { id, ...values } = parsed.data;
  let networkId = id;

  if (id) {
    const { error } = await supabase.from("networks").update(values).eq("id", id);
    if (error) return { error: error.code === "23505" ? "Un réseau porte déjà ce nom." : "L'enregistrement a échoué." };
  } else {
    // name_key est calculée par la base ; la valeur envoyée ici est remplacée.
    const { data, error } = await supabase
      .from("networks")
      .insert({ ...values, name_key: values.name })
      .select("id")
      .single<{ id: string }>();
    if (error || !data) {
      return { error: error?.code === "23505" ? "Un réseau porte déjà ce nom." : "La création a échoué." };
    }
    networkId = data.id;
  }

  revalidatePath("/reseaux");
  redirect(`/reseaux?fiche=${networkId}`);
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
