"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMember } from "@/lib/auth";
import { optionalText, type FormState } from "@/lib/forms";

const schema = z
  .object({
    id: z.preprocess((v) => (typeof v === "string" && v !== "" ? v : undefined), z.uuid().optional()),
    network_id: z.preprocess((v) => (typeof v === "string" && v !== "" ? v : null), z.uuid().nullable()),
    first_name: optionalText(80),
    last_name: optionalText(80),
    job_title: optionalText(200),
    email: z.preprocess(
      (v) => {
        const s = typeof v === "string" ? v.trim().toLowerCase() : "";
        return s === "" ? null : s;
      },
      z.email("Adresse email invalide.").max(200).nullable(),
    ),
    phone: optionalText(40),
    mobile: optionalText(40),
    notes: optionalText(6000),
  })
  .refine((v) => v.first_name || v.last_name || v.email, { message: "Indique au moins un nom ou un email." });

export async function saveContact(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember();

  const parsed = schema.safeParse({
    id: formData.get("id"),
    network_id: formData.get("network_id"),
    first_name: formData.get("first_name"),
    last_name: formData.get("last_name"),
    job_title: formData.get("job_title"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    mobile: formData.get("mobile"),
    notes: formData.get("notes"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Vérifie les champs saisis." };

  const { id, ...values } = parsed.data;

  // Le nom de société suit le réseau choisi, pour rester cohérent avec les contacts importés.
  let company: { company_name: string } | Record<string, never> = {};
  if (values.network_id) {
    const { data: network } = await supabase.from("networks").select("name").eq("id", values.network_id).maybeSingle<{ name: string }>();
    if (!network) return { error: "Ce réseau n'existe plus." };
    company = { company_name: network.name };
  }

  let contactId = id;
  if (id) {
    const { error } = await supabase.from("contacts").update({ ...values, ...company }).eq("id", id);
    if (error) return { error: "L'enregistrement a échoué." };
  } else {
    const { data, error } = await supabase
      .from("contacts")
      .insert({ ...values, ...company })
      .select("id")
      .single<{ id: string }>();
    if (error || !data) return { error: "La création a échoué." };
    contactId = data.id;
  }

  revalidatePath("/contacts");
  revalidatePath("/reseaux");
  redirect(`/contacts?fiche=${contactId}`);
}
