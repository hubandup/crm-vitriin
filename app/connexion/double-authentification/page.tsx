import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../actions";
import { MfaForm } from "./MfaForm";

export const metadata: Metadata = { title: "Double authentification" };

export default async function MfaPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/connexion");

  const { data: factors } = await supabase.auth.mfa.listFactors();
  const factorId = factors?.totp?.[0]?.id ?? null;

  return (
    <div className="wallpaper auth">
      <main className="auth-card">
        <div className="auth-ring" aria-hidden="true">
          <span>
            <Image src="/ico_vitriin.png" alt="" width={46} height={46} />
          </span>
        </div>
        <div className="auth-head">
          <span className="mono">Vitriin CRM · Espace commercial</span>
          <h1>Double authentification</h1>
          <p>{factorId ? "Saisis le code de ton application." : "Une étape de sécurité, à faire une seule fois."}</p>
        </div>
        <MfaForm factorId={factorId} />
        <form action={signOut}>
          <button className="link" type="submit" style={{ background: "none", border: 0, padding: 0 }}>
            Se déconnecter
          </button>
        </form>
      </main>
    </div>
  );
}
