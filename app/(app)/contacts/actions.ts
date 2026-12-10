"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMember } from "@/lib/auth";
import { optionalText, type FormState } from "@/lib/forms";
import { LINKEDIN_STATUSES } from "@/lib/types";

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

const optionalEmail = z.preprocess(
  (v) => {
    const s = typeof v === "string" ? v.trim().toLowerCase() : "";
    return s === "" ? null : s;
  },
  z.email().max(200).nullable(),
);

/** Lien LinkedIn : « linkedin.com/in/… » collé sans https est complété, tout autre site est refusé. */
const optionalLinkedin = z.preprocess(
  (v) => {
    const s = typeof v === "string" ? v.trim() : "";
    if (s === "") return null;
    if (/^http:\/\//i.test(s)) return s.replace(/^http:/i, "https:");
    return /^https:\/\//i.test(s) ? s : `https://${s}`;
  },
  z
    .string()
    .max(300)
    .regex(/^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/\S+$/i)
    .nullable(),
);

/** Champs d'un contact modifiables d'un clic depuis la fiche réseau. Tout autre nom de champ est refusé. */
const contactFields = {
  first_name: optionalText(80),
  last_name: optionalText(80),
  job_title: optionalText(200),
  email: optionalEmail,
  phone: optionalText(40),
  mobile: optionalText(40),
  notes: optionalText(6000),
  linkedin_url: optionalLinkedin,
  linkedin_status: z.preprocess((v) => (v === "" ? null : v), z.enum(LINKEDIN_STATUSES).nullable()),
  linkedin_title: optionalText(300),
  linkedin_company: optionalText(200),
  still_marketing: z.preprocess((v) => (v === "oui" ? true : v === "non" ? false : null), z.boolean().nullable()),
} as const;

const contactErrors: Record<string, string> = {
  email: "Adresse email invalide.",
  linkedin_url: "Ce lien ne pointe pas vers un profil linkedin.com.",
};

export async function updateContactField(id: string, field: string, value: string): Promise<FormState> {
  const { supabase } = await requireMember();

  const contactId = z.uuid().safeParse(id);
  if (!contactId.success || !Object.prototype.hasOwnProperty.call(contactFields, field)) {
    return { error: "Modification refusée." };
  }
  const parsed = contactFields[field as keyof typeof contactFields].safeParse(value);
  if (!parsed.success) return { error: contactErrors[field] ?? "Valeur invalide." };

  // Un constat LinkedIn saisi à la main est daté du jour.
  const extra = field === "linkedin_status" ? { linkedin_checked_on: new Date().toISOString().slice(0, 10) } : {};
  const { data, error } = await supabase
    .from("contacts")
    .update({ [field]: parsed.data, ...extra })
    .eq("id", contactId.data)
    .select("id");
  if (error) return { error: "L'enregistrement a échoué." };
  if (!data || data.length === 0) return { error: "Ce contact n'existe plus." };

  revalidatePath("/reseaux");
  revalidatePath("/contacts");
  return {};
}

const newContactSchema = z
  .object({
    network_id: z.uuid(),
    first_name: optionalText(80),
    last_name: optionalText(80),
    job_title: optionalText(200),
    email: optionalEmail,
    mobile: optionalText(40),
    linkedin_url: optionalLinkedin,
  })
  .refine((v) => v.first_name || v.last_name || v.email, { message: "Indique au moins un nom ou un email." });

/** Ajout d'un contact depuis la fiche d'un réseau : on reste dans la fiche. */
export async function addNetworkContact(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember();

  const parsed = newContactSchema.safeParse({
    network_id: formData.get("network_id"),
    first_name: formData.get("first_name"),
    last_name: formData.get("last_name"),
    job_title: formData.get("job_title"),
    email: formData.get("email"),
    mobile: formData.get("mobile"),
    linkedin_url: formData.get("linkedin_url"),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = String(issue?.path[0] ?? "");
    return { error: contactErrors[field] ?? (field === "" ? issue?.message : undefined) ?? "Vérifie les champs saisis." };
  }

  const { data: network } = await supabase
    .from("networks")
    .select("name")
    .eq("id", parsed.data.network_id)
    .maybeSingle<{ name: string }>();
  if (!network) return { error: "Ce réseau n'existe plus." };

  const { error } = await supabase.from("contacts").insert({ ...parsed.data, company_name: network.name });
  if (error) return { error: "La création a échoué." };

  revalidatePath("/reseaux");
  revalidatePath("/contacts");
  return { ok: "Contact ajouté." };
}

/** La base réserve la suppression d'un contact aux administrateurs. */
export async function deleteContact(id: string): Promise<FormState> {
  const { supabase } = await requireMember();

  const contactId = z.uuid().safeParse(id);
  if (!contactId.success) return { error: "Suppression refusée." };

  const { data, error } = await supabase.from("contacts").delete().eq("id", contactId.data).select("id");
  if (error) return { error: "La suppression a échoué." };
  if (!data || data.length === 0) return { error: "Seul un administrateur peut supprimer un contact." };

  revalidatePath("/reseaux");
  revalidatePath("/contacts");
  return {};
}
