import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { requireMember } from "@/lib/auth";
import { fmtDate, fmtNumber } from "@/lib/format";
import { POS_ACTIVATION, POS_KIND, POS_PAYER, POS_PAYMENT, type PointOfSale } from "@/lib/types";
import { one, withParams } from "@/lib/url";

export const metadata: Metadata = { title: "Points de vente" };

const LIMIT = 500;
type Row = PointOfSale & { networks: { name: string } | null };
const PAYERS = Object.keys(POS_PAYER) as PointOfSale["payer"][];
const STATES = Object.keys(POS_PAYMENT) as PointOfSale["payment_status"][];

export default async function PointsOfSalePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { supabase } = await requireMember();

  const payer = PAYERS.find((p) => p === one(params.payeur));
  const state = STATES.find((s) => s === one(params.etat));
  const networkId = z.uuid().safeParse(one(params.reseau));

  let query = supabase
    .from("points_of_sale")
    .select(
      "id, network_id, name, banner, city, postal_code, kind, payer, payment_method, payment_status, next_due, activation, networks(name)",
      { count: "exact" },
    );
  if (payer) query = query.eq("payer", payer);
  if (state) query = query.eq("payment_status", state);
  if (networkId.success) query = query.eq("network_id", networkId.data);

  const [listRes, allRes, lateRes, storeRes] = await Promise.all([
    query.order("name", { ascending: true }).limit(LIMIT).returns<Row[]>(),
    supabase.from("points_of_sale").select("id", { count: "exact", head: true }),
    supabase.from("points_of_sale").select("id", { count: "exact", head: true }).eq("payment_status", "en_retard"),
    supabase.from("points_of_sale").select("id", { count: "exact", head: true }).eq("payer", "magasin"),
  ]);

  const rows = listRes.data ?? [];
  const all = allRes.count ?? 0;
  const href = (patch: Record<string, string | undefined>) => withParams("/points-de-vente", params, patch);

  return (
    <>
      <div className="topbar">
        <div className="crumbs">
          <span>CRM</span>
          <span aria-hidden="true">/</span>
          <b>Points de vente</b>
        </div>
      </div>

      <div className="page-title">
        <h1>Points de vente</h1>
        <p>
          {fmtNumber(all)} points de vente · {fmtNumber(storeRes.count ?? 0)} paient eux-mêmes · {fmtNumber(lateRes.count ?? 0)} en retard
        </p>
      </div>

      {listRes.error ? <div className="notice error">Les points de vente n&apos;ont pas pu être chargés.</div> : null}

      <div className="toolbar">
        <div className="segmented" role="group" aria-label="Qui paie l'abonnement">
          <Link className={payer ? "seg" : "seg on"} href={href({ payeur: undefined })} scroll={false}>
            Tous
          </Link>
          {PAYERS.map((p) => (
            <Link key={p} className={payer === p ? "seg on" : "seg"} href={href({ payeur: p })} scroll={false}>
              Payé par {POS_PAYER[p].toLowerCase()}
            </Link>
          ))}
        </div>
        <div className="segmented push" role="group" aria-label="État du paiement">
          <Link className={state ? "seg" : "seg on"} href={href({ etat: undefined })} scroll={false}>
            Tous les états
          </Link>
          {STATES.map((s) => (
            <Link key={s} className={state === s ? "seg on" : "seg"} href={href({ etat: s })} scroll={false}>
              {POS_PAYMENT[s].label}
            </Link>
          ))}
        </div>
      </div>

      <div className="card table-wrap">
        {rows.length === 0 ? (
          <div className="empty">
            {all === 0
              ? "Aucun point de vente pour l'instant. Ils arriveront de l'application Vitriin et de Stripe : ici, rien ne se saisit à la main et aucune donnée de carte n'est stockée."
              : "Aucun point de vente ne correspond à ces critères."}
          </div>
        ) : (
          <table className="t">
            <thead>
              <tr>
                <th scope="col" style={{ width: "24%" }}>Point de vente</th>
                <th scope="col" style={{ width: "16%" }}>Réseau</th>
                <th scope="col" style={{ width: "12%" }}>Type</th>
                <th scope="col" style={{ width: "12%" }}>Payeur</th>
                <th scope="col" style={{ width: "12%" }}>Paiement</th>
                <th scope="col" style={{ width: "11%" }}>Échéance</th>
                <th scope="col" style={{ width: "13%" }}>Activation</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <th scope="row">
                    <div className="strong">{p.name}</div>
                    <div className="sub">{[p.postal_code, p.city].filter(Boolean).join(" ") || "Ville inconnue"}</div>
                  </th>
                  <td>
                    <Link className="link" href={`/reseaux?fiche=${p.network_id}`}>
                      {p.networks?.name ?? "—"}
                    </Link>
                  </td>
                  <td>{POS_KIND[p.kind]}</td>
                  <td>
                    {POS_PAYER[p.payer]}
                    <div className="sub">{p.payment_method === "sepa" ? "Prélèvement SEPA" : p.payment_method === "carte" ? "Carte" : ""}</div>
                  </td>
                  <td>
                    <span className={`pill ${POS_PAYMENT[p.payment_status].tone}`}>{POS_PAYMENT[p.payment_status].label}</span>
                  </td>
                  <td className="nowrap">{fmtDate(p.next_due)}</td>
                  <td>{POS_ACTIVATION[p.activation]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {(listRes.count ?? 0) > LIMIT ? (
        <div className="sub">
          {fmtNumber(LIMIT)} premiers affichés sur {fmtNumber(listRes.count ?? 0)}. Affine avec les filtres ou ouvre un réseau.
        </div>
      ) : null}
    </>
  );
}
