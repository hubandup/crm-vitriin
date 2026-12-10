"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { SECOND_FACTOR_REQUIRED } from "@/lib/auth-config";
import { createClient } from "@/lib/supabase/server";

export type LoginState = {
  step: "email" | "code";
  email: string;
  error?: string;
  info?: string;
};

const emailSchema = z.email().max(200);
const codeSchema = z.string().regex(/^\d{6,8}$/);

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const intent = formData.get("intent");
  const email = emailSchema.safeParse(String(formData.get("email") ?? "").trim().toLowerCase());

  if (!email.success) {
    return { step: "email", email: "", error: "Adresse email invalide." };
  }

  const supabase = await createClient();

  if (intent === "verify") {
    const code = codeSchema.safeParse(String(formData.get("code") ?? "").replace(/\s/g, ""));
    if (!code.success) {
      return { step: "code", email: email.data, error: "Le code est composé de chiffres uniquement." };
    }
    const { error } = await supabase.auth.verifyOtp({ email: email.data, token: code.data, type: "email" });
    if (error) {
      return { step: "code", email: email.data, error: "Code incorrect ou expiré." };
    }
    redirect(SECOND_FACTOR_REQUIRED ? "/connexion/double-authentification" : "/reseaux");
  }

  // Même réponse que l'adresse soit invitée ou non : rien ne révèle qui a un accès.
  await supabase.auth.signInWithOtp({ email: email.data, options: { shouldCreateUser: true } });
  return {
    step: "code",
    email: email.data,
    info: "Si cette adresse est autorisée, un code vient de lui être envoyé.",
  };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/connexion");
}
