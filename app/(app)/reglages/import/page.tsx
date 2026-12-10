import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { ImportForm } from "./ImportForm";

export const metadata: Metadata = { title: "Import" };

export default async function ImportPage() {
  await requireAdmin();

  return (
    <>
      <div className="topbar">
        <div className="crumbs">
          <span>Réglages</span>
          <span aria-hidden="true">/</span>
          <b>Import</b>
        </div>
      </div>

      <div className="page-title">
        <h1>Importer des contacts</h1>
        <p>Un fichier Excel de contacts, avec ou sans vérification LinkedIn. Relancer le même fichier ne crée aucun doublon.</p>
      </div>

      <section className="card" aria-label="Import">
        <ImportForm />
      </section>

      <section className="card" aria-label="Règles de l'import">
        <h3>Ce que fait l&apos;import</h3>
        <ul className="plain">
          <li>Chaque société absente du CRM est créée en « à prospecter ». Les sociétés déjà présentes ne sont pas modifiées.</li>
          <li>Une même personne citée plusieurs fois dans la même société devient une seule fiche, sans perte d&apos;information.</li>
          <li>À la relance, la vérification LinkedIn est rafraîchie et les champs déjà remplis dans le CRM sont conservés.</li>
          <li>Tout passe ou rien ne passe : en cas d&apos;erreur, la base reste dans l&apos;état précédent. L&apos;opération est tracée au journal.</li>
        </ul>
      </section>
    </>
  );
}
