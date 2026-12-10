import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { fmtDate, initials } from "@/lib/format";
import { one } from "@/lib/url";
import { updateMember } from "./actions";
import { InviteForm } from "./InviteForm";

export const metadata: Metadata = { title: "Équipe" };

type Row = {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "membre";
  active: boolean;
  user_id: string | null;
  created_at: string;
};

const ERRORS: Record<string, string> = {
  "dernier-admin": "Il faut garder au moins un administrateur actif.",
  "soi-meme": "Tu ne peux pas te retirer tes propres droits : demande à un autre administrateur.",
  echec: "La modification a échoué.",
};

function Action({ id, op, label }: { id: string; op: string; label: string }) {
  return (
    <form action={updateMember}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="op" value={op} />
      <button className="cap small" type="submit">
        {label}
      </button>
    </form>
  );
}

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { supabase, member } = await requireAdmin();
  const { data, error } = await supabase
    .from("members")
    .select("id, email, full_name, role, active, user_id, created_at")
    .order("created_at", { ascending: true })
    .returns<Row[]>();
  const members = data ?? [];
  const message = ERRORS[one(params.erreur) ?? ""];

  return (
    <>
      <div className="topbar">
        <div className="crumbs">
          <span>Réglages</span>
          <span aria-hidden="true">/</span>
          <b>Équipe</b>
        </div>
      </div>

      <div className="page-title">
        <h1>Équipe</h1>
        <p>Seules les adresses de cette liste peuvent se connecter. Retirer l&apos;accès coupe la lecture immédiatement.</p>
      </div>

      {error ? <div className="notice error">La liste n&apos;a pas pu être chargée.</div> : null}
      {message ? <div className="notice error" role="alert">{message}</div> : null}

      <section className="card" aria-label="Donner l'accès">
        <InviteForm />
        <p className="sub">
          La personne se connecte avec un code reçu par email, puis installe sa double authentification à la première connexion.
        </p>
      </section>

      <div className="card table-wrap">
        <table className="t">
          <thead>
            <tr>
              <th scope="col" style={{ width: "34%" }}>Personne</th>
              <th scope="col" style={{ width: "14%" }}>Rôle</th>
              <th scope="col" style={{ width: "18%" }}>État</th>
              <th scope="col" style={{ width: "12%" }}>Depuis</th>
              <th scope="col" style={{ width: "22%" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id}>
                <th scope="row">
                  <span className="rowlink">
                    <span className={m.active ? "avatar grad" : "avatar"} aria-hidden="true">{initials(m.full_name || m.email)}</span>
                    <span>
                      <span className="strong">{m.full_name || m.email}</span>
                      <span className="sub" style={{ display: "block" }}>{m.email}</span>
                    </span>
                  </span>
                </th>
                <td>{m.role === "admin" ? "Administrateur" : "Membre"}</td>
                <td>
                  <span className={m.active ? "pill" : "pill ghost"}>
                    {!m.active ? "Accès retiré" : m.user_id ? "Compte actif" : "Jamais connecté"}
                  </span>
                </td>
                <td className="nowrap">{fmtDate(m.created_at)}</td>
                <td>
                  {m.id === member.id ? (
                    <span className="sub">C&apos;est toi</span>
                  ) : (
                    <span className="toolbar">
                      {m.active ? <Action id={m.id} op="desactiver" label="Retirer l'accès" /> : <Action id={m.id} op="activer" label="Rendre l'accès" />}
                      {m.role === "admin" ? <Action id={m.id} op="membre" label="Passer membre" /> : <Action id={m.id} op="admin" label="Passer admin" />}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
