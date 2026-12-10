"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { IconDensity, IconGrid, IconRows, IconSearch } from "@/components/icons";
import { fmtEuros, fmtMonth, fmtNumber, initials } from "@/lib/format";
import { STATUS, type Network } from "@/lib/types";

type Group = "tous" | "client" | "cours" | "prospect";
const GROUPS: { key: Group; label: string }[] = [
  { key: "tous", label: "Tous" },
  { key: "client", label: "Clients" },
  { key: "cours", label: "En cours" },
  { key: "prospect", label: "À prospecter" },
];
const PAGE = 100;

function deadline(n: Network) {
  if (n.free_until) return { date: fmtMonth(n.free_until), label: "Fin de gratuité" };
  if (n.price_guaranteed_until) return { date: fmtMonth(n.price_guaranteed_until), label: "Prix garanti" };
  return { date: "—", label: "" };
}

function posLabel(n: Network) {
  if (n.pos_potential) return `${fmtNumber(n.pos_signed)} / ${fmtNumber(n.pos_potential)}`;
  if (n.pos_signed) return fmtNumber(n.pos_signed);
  return "À qualifier";
}

function posPercent(n: Network) {
  if (n.pos_potential) return Math.min(100, Math.round((n.pos_signed / n.pos_potential) * 100));
  return n.pos_signed ? 100 : 0;
}

function subscription(n: Network) {
  if (n.status !== "client" || n.catalog_monthly_cents === 0) return { value: "—", sub: "" };
  if (n.billed_monthly_cents === 0) return { value: "0 €", sub: `valeur ${fmtEuros(n.catalog_monthly_cents)}` };
  return { value: fmtEuros(n.billed_monthly_cents), sub: "HT par mois" };
}

export function NetworksView({ networks }: { networks: Network[] }) {
  const [view, setView] = useState<"table" | "cards">("table");
  const [dense, setDense] = useState(false);
  const [group, setGroup] = useState<Group>("tous");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);

  const counts = useMemo(() => {
    const c: Record<Group, number> = { tous: networks.length, client: 0, cours: 0, prospect: 0 };
    for (const n of networks) {
      const g = STATUS[n.status].group;
      if (g !== "perdu") c[g] += 1;
    }
    return c;
  }, [networks]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return networks.filter((n) => {
      if (group !== "tous" && STATUS[n.status].group !== group) return false;
      if (!q) return true;
      return n.name.toLowerCase().includes(q) || (n.sector ?? "").toLowerCase().includes(q);
    });
  }, [networks, group, query]);

  const shown = filtered.slice(0, limit);

  return (
    <>
      <div className="toolbar">
        <div className="segmented" role="group" aria-label="Filtrer par statut">
          {GROUPS.map((g) => (
            <button
              key={g.key}
              type="button"
              className={group === g.key ? "seg on" : "seg"}
              aria-pressed={group === g.key}
              onClick={() => {
                setGroup(g.key);
                setLimit(PAGE);
              }}
            >
              {g.label}
              <small>{fmtNumber(counts[g.key])}</small>
            </button>
          ))}
        </div>
        <label className="search">
          <IconSearch />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE);
            }}
            placeholder="Rechercher un réseau"
            aria-label="Rechercher un réseau"
          />
        </label>
        <Link className="cap primary push" href="/reseaux?nouveau=1" scroll={false}>
          Nouveau réseau
        </Link>
      </div>

      <div className="section-head">
        <h2>Réseaux</h2>
        <span className="muted">
          {fmtNumber(shown.length)} affichés sur {fmtNumber(filtered.length)}
        </span>
        <button
          type="button"
          className={dense ? "seg on" : "seg"}
          aria-label="Lignes compactes"
          aria-pressed={dense}
          onClick={() => setDense((d) => !d)}
          style={{ border: "1px solid rgba(255,255,255,.14)", padding: "0 11px" }}
        >
          <IconDensity />
        </button>
        <div className="segmented" role="group" aria-label="Affichage">
          <button type="button" className={view === "table" ? "seg on" : "seg"} aria-pressed={view === "table"} onClick={() => setView("table")}>
            <IconRows />
            Tableau
          </button>
          <button type="button" className={view === "cards" ? "seg on" : "seg"} aria-pressed={view === "cards"} onClick={() => setView("cards")}>
            <IconGrid />
            Cartes
          </button>
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="card empty">Aucun réseau ne correspond.</div>
      ) : view === "table" ? (
        <div className={dense ? "table-wrap rise dense" : "table-wrap rise"}>
          <table className="t">
            <thead>
              <tr>
                <th scope="col" style={{ width: "24%" }}>Réseau</th>
                <th scope="col" style={{ width: "12%" }}>Formule</th>
                <th scope="col" style={{ width: "13%" }}>Statut</th>
                <th scope="col" style={{ width: "17%" }}>Points de vente</th>
                <th scope="col" style={{ width: "14%" }}>Abonnement</th>
                <th scope="col" style={{ width: "11%" }}>Échéance</th>
                <th scope="col" style={{ width: "9%" }}>Contacts</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((n) => {
                const status = STATUS[n.status];
                const sub = subscription(n);
                const due = deadline(n);
                return (
                  <tr key={n.id}>
                    <th scope="row">
                      <Link className="rowlink" href={`/reseaux?fiche=${n.id}`} scroll={false}>
                        <span className={n.status === "client" ? "avatar grad" : "avatar"} aria-hidden="true">
                          {initials(n.name)}
                        </span>
                        <span>
                          <span className="nm">{n.name}</span>
                          <span className="sub">{n.sector ?? ""}</span>
                        </span>
                      </Link>
                    </th>
                    <td>{n.formule ? <span className="pill">{n.formule}</span> : <span className="muted">—</span>}</td>
                    <td>
                      <span className="status">
                        <span className="dot" style={{ background: status.dot }} aria-hidden="true" />
                        {status.label}
                      </span>
                    </td>
                    <td>
                      <span className="status">
                        <span className="meter" style={{ flex: "0 0 70px", height: 5 }} aria-hidden="true">
                          <span style={{ width: `${posPercent(n)}%` }} />
                        </span>
                        <span className={n.pos_signed || n.pos_potential ? undefined : "muted"}>{posLabel(n)}</span>
                      </span>
                    </td>
                    <td className="nowrap">
                      <div className="strong">{sub.value}</div>
                      <div className="sub">{sub.sub}</div>
                    </td>
                    <td className="nowrap">
                      <div>{due.date}</div>
                      <div className="sub">{due.label}</div>
                    </td>
                    <td className="nowrap">
                      <div>{n.contacts_total ? fmtNumber(n.contacts_total) : "—"}</div>
                      <div className="sub">{n.contacts_total ? `${fmtNumber(n.contacts_en_poste)} en poste` : ""}</div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="cards">
          {shown.map((n) => {
            const status = STATUS[n.status];
            const sub = subscription(n);
            const due = deadline(n);
            return (
              <article className="card rise" key={n.id}>
                <Link className="rowlink" href={`/reseaux?fiche=${n.id}`} scroll={false}>
                  <span className={n.status === "client" ? "avatar grad" : "avatar"} aria-hidden="true">
                    {initials(n.name)}
                  </span>
                  <span>
                    <span className="nm">{n.name}</span>
                    <span className="sub">{n.sector ?? ""}</span>
                  </span>
                </Link>
                <div className="toolbar">
                  {n.formule ? <span className="pill">{n.formule}</span> : null}
                  <span className="status">
                    <span className="dot" style={{ background: status.dot }} aria-hidden="true" />
                    {status.label}
                  </span>
                </div>
                <div className="kv">
                  <div>
                    <span className="sub">Abonnement</span>
                    <span className="strong">{sub.value}</span>
                  </div>
                  <div>
                    <span className="sub">Échéance</span>
                    <span>{due.date}</span>
                  </div>
                  <div>
                    <span className="sub">Contacts</span>
                    <span>{n.contacts_total ? fmtNumber(n.contacts_total) : "—"}</span>
                  </div>
                </div>
                <div className="bar-row">
                  <span className="sub">Points de vente</span>
                  <span className="sub">{posLabel(n)}</span>
                  <span className="meter" style={{ height: 5 }} aria-hidden="true">
                    <span style={{ width: `${posPercent(n)}%` }} />
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {filtered.length > shown.length ? (
        <div>
          <button type="button" className="cap" onClick={() => setLimit((l) => l + PAGE)}>
            Afficher {Math.min(PAGE, filtered.length - shown.length)} réseaux de plus
          </button>
        </div>
      ) : null}
    </>
  );
}
