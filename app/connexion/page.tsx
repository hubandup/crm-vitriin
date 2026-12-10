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
      <main className="auth-card glass">
        <div className="brand">
          <Image src="/ico_vitriin.png" alt="" width={38} height={38} />
          <div>
            <strong>Vitriin CRM</strong>
            <span>Espace commercial</span>
          </div>
        </div>
        <div>
          <h1>Connexion</h1>
          <p>Accès réservé, sur invitation.</p>
        </div>
        <LoginForm notice={notice} />
      </main>
    </div>
  );
}
