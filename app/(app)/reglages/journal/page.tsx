import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { one, withParams } from "@/lib/url";

export const metadata: Metadata = { title: "Journal" };

type Row = {
  id: number;
  at: string;
  actor_email: string | null;
  action: string;
  table_name: string;
  changes: Record<string, unknown> | null;
};

const TABLES: Record<string, string> = {
  members: "Équipe",
  networks: "Réseaux",
  contacts: "Contacts",
  points_of_sale: "Points de vente",
  deployments: "Déploiements",
  journal_entries: "Notes",
  application: "Application",
};
const ACTIONS: Record<string, string> = {
  insert: "Création",
  update: "Modification",
  delete: "Suppression",
  import_contacts: "Import de contacts",
};

function summary(row: Row) {
  if (!row.changes) return "";
  if (row.action === "update") return `Champs modifiés : ${Object.keys(row.changes).join(", ")}`;
  if (row.action === "delete") {
    const label = row.changes.name ?? row.changes.email ?? row.changes.label ?? row.changes.last_name;
    return typeof label === "string" ? label : "";
  }
  return Object.entries(row.changes)
    .filter(([, v]) => typeof v === "number" || typeof v === "string")
    .map(([k, v]) => `${k.replaceAll("_", " ")} : ${v}`)
    .join(" · ");
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { supabase } = await requireAdmin();
  const table = Object.keys(TABLES).find((t) => t === one(params.table));

  let query = supabase.from("audit_log").select("id, at, actor_email, action, table_name, changes");
  if (table) query = query.eq("table_name", table);
  const { data, error } = await query.order("at", { ascending: false }).order("id", { ascending: false }).limit(200).returns<Row[]>();
  const rows = data ?? [];

  return (
    <>
      <div className="topbar">
        <div className="crumbs">
          <span>Réglages</span>
          <span aria-hidden="true">/</span>
          <b>Journal</b>
        </div>
      </div>

      <div className="page-title">
        <h1>Journal</h1>
        <p>Qui a créé, modifié ou supprimé quoi. Écrit par la base elle-même : personne ne peut le corriger ni l&apos;effacer.</p>
      </div>

      {error ? <div className="notice error">Le journal n&apos;a pas pu être chargé.</div> : null}

      <div className="toolbar">
        <div className="segmented" role="group" aria-label="Filtrer le journal">
          <Link className={table ? "seg" : "seg on"} href={withParams("/reglages/journal", params, { table: undefined })} scroll={false}>
            Tout
          </Link>
          {Object.entries(TABLES).map(([key, label]) => (
            <Link key={key} className={table === key ? "seg on" : "seg"} href={withParams("/reglages/journal", params, { table: key })} scroll={false}>
              {label}
            </Link>
          ))}
        </div>
      </div>

      <div className="card table-wrap">
        {rows.length === 0 ? (
          <div className="empty">Rien à signaler pour l&apos;instant.</div>
        ) : (
          <table className="t">
            <thead>
              <tr>
                <th scope="col" style={{ width: "15%" }}>Quand</th>
                <th scope="col" style={{ width: "22%" }}>Qui</th>
                <th scope="col" style={{ width: "16%" }}>Quoi</th>
                <th scope="col" style={{ width: "13%" }}>Où</th>
                <th scope="col" style={{ width: "34%" }}>Détail</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <th scope="row" className="nowrap">{fmtDateTime(row.at)}</th>
                  <td>{row.actor_email ?? "Système"}</td>
                  <td>{ACTIONS[row.action] ?? row.action}</td>
                  <td>{TABLES[row.table_name] ?? row.table_name}</td>
                  <td className="muted" style={{ overflowWrap: "anywhere" }}>{summary(row)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="sub">Les 200 dernières lignes sont affichées.</div>
    </>
  );
}
