import type { Metadata } from "next";
import Image from "next/image";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Connexion" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ motif?: string }>;
}) {
  const { motif } = await searchParams;
  const notice = motif === "acces" ? "Ce compte n'a pas accès au CRM." : undefined;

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
          <h1>Connexion</h1>
          <p>Accès réservé, sur invitation.</p>
        </div>
        <LoginForm notice={notice} />
        <span className="mono">Code par email · sans mot de passe</span>
      </main>
    </div>
  );
}
