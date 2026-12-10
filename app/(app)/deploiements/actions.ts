"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth";
import { optionalDate, optionalText, wholeNumber, type FormState } from "@/lib/forms";

export async function createDeployment(formData: FormData): Promise<void> {
  const { supabase } = await requireMember();
  const networkId = z.uuid().safeParse(formData.get("network_id"));
  if (!networkId.success) return;
  // Un seul déploiement par réseau : la base refuse le doublon.
  await supabase.from("deployments").insert({ network_id: networkId.data });
  revalidatePath("/deploiements");
  revalidatePath("/reseaux");
}

const schema = z.object({
  id: z.uuid(),
  current_step: z.coerce.number().int().min(1).max(5),
  completed: z.boolean(),
  step_note: optionalText(300),
  next_milestone: optionalText(200),
  next_milestone_on: optionalDate,
  stores_connected: wholeNumber(),
});

export async function saveDeployment(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember();
  const parsed = schema.safeParse({
    id: formData.get("id"),
    current_step: formData.get("current_step"),
    completed: formData.get("completed") === "on",
    step_note: formData.get("step_note"),
    next_milestone: formData.get("next_milestone"),
    next_milestone_on: formData.get("next_milestone_on"),
    stores_connected: formData.get("stores_connected"),
  });
  if (!parsed.success) return { error: "Vérifie les champs saisis." };

  const { id, ...values } = parsed.data;
  const { error } = await supabase.from("deployments").update(values).eq("id", id);
  if (error) return { error: "L'enregistrement a échoué." };

  revalidatePath("/deploiements");
  revalidatePath("/reseaux");
  return { ok: "Enregistré." };
}
