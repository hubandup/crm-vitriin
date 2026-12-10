"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type MfaState = {
  phase: "start" | "enroll" | "verify";
  factorId?: string;
  qr?: string;
  secret?: string;
  error?: string;
};

const codeSchema = z.string().regex(/^\d{6}$/);
const factorSchema = z.uuid();

async function sessionClient() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/connexion");
  return supabase;
}

/** Première connexion : crée le facteur et renvoie le QR code à scanner. */
async function startEnrollment(): Promise<MfaState> {
  const supabase = await sessionClient();

  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const factor of factors?.all ?? []) {
    if (factor.factor_type === "totp" && factor.status !== "verified") {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "CRM Vitriin",
    issuer: "CRM Vitriin",
  });
  if (error || !data) {
    return { phase: "start", error: "La configuration n'a pas pu démarrer. Réessaie dans un instant." };
  }
  return { phase: "enroll", factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

async function confirmCode(prev: MfaState, formData: FormData): Promise<MfaState> {
  const supabase = await sessionClient();
  const factorId = factorSchema.safeParse(formData.get("factorId"));
  const code = codeSchema.safeParse(String(formData.get("code") ?? "").replace(/\s/g, ""));

  if (!factorId.success || !code.success) {
    return { ...prev, error: "Le code comporte 6 chiffres." };
  }

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factorId.data, code: code.data });
  if (error) {
    return { ...prev, error: "Code incorrect. Vérifie l'heure de ton téléphone et réessaie." };
  }
  redirect("/reseaux");
}

export async function mfa(prev: MfaState, formData: FormData): Promise<MfaState> {
  if (formData.get("intent") === "enroll") return startEnrollment();
  return confirmCode(prev, formData);
}
