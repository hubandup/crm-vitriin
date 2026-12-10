import { fmtEuros, fmtMonth, fmtNumber, initials } from "@/lib/format";
import { LINKEDIN, POS_TARGET, type LinkedinBucket, type Network } from "@/lib/types";

const BUBBLE_SPOTS = [
  { left: 78, top: 40, size: 92, font: 24, tone: "white" },
  { left: 176, top: 56, size: 64, font: 17, tone: "white" },
  { left: 20, top: 62, size: 52, font: 14.5, tone: "white" },
  { left: 52, top: 128, size: 44, font: 13, tone: "clear" },
  { left: 130, top: 140, size: 44, font: 13, tone: "clear" },
] as const;

const BUCKET_ORDER: LinkedinBucket[] = ["en_poste", "non_retrouve", "parti", "a_confirmer", "non_verifie"];

export function Overview({ networks, stats }: { networks: Network[]; stats: { linkedin_bucket: LinkedinBucket; total: number }[] }) {
  const active = networks.filter((n) => n.status === "client" || n.status === "test_en_cours");
  const posSigned = active.reduce((sum, n) => sum + n.pos_signed, 0);
  const top = [...active].sort((a, b) => b.pos_signed - a.pos_signed).slice(0, BUBBLE_SPOTS.length);
  const others = networks.length - top.length;
  const clients = networks.filter((n) => n.status === "client");

  const billed = clients.reduce((sum, n) => sum + n.billed_monthly_cents, 0);
  const offered = clients.reduce((sum, n) => sum + (n.catalog_monthly_cents - n.billed_monthly_cents), 0);

  const deadlines = networks
    .flatMap((n) => [
      n.free_until ? { name: n.name, date: n.free_until } : null,
      n.price_guaranteed_until ? { name: n.name, date: n.price_guaranteed_until } : null,
    ])
    .filter((d): d is { name: string; date: string } => d !== null)
    .sort((a, b) => a.date.localeCompare(b.date));

  const contactsTotal = stats.reduce((sum, s) => sum + s.total, 0);
  const buckets = BUCKET_ORDER.map((key) => ({ key, total: stats.find((s) => s.linkedin_bucket === key)?.total ?? 0 })).filter(
    (b) => b.total > 0,
  );

  return (
    <div className="bento">
      <section className="hero" aria-label="Points de vente signés ou en test">
        <div className="hero-text">
          <div>Points de vente signés ou en test</div>
          <div>
            <div className="hero-number">{fmtNumber(posSigned)}</div>
            <div style={{ marginTop: 6 }}>
              {top.length > 0 ? top.map((n) => `${n.name} ${fmtNumber(n.pos_signed)}`).join(" · ") : "Aucun réseau signé pour l'instant"}
            </div>
            <div style={{ marginTop: 6, fontSize: 13.5, fontWeight: 400 }}>Objectif 2027 : {fmtNumber(POS_TARGET)} points de vente</div>
          </div>
        </div>
        <div className="bubbles" aria-hidden="true">
          <span className="hero-badge">
            <span className="dot" style={{ background: "#5ebca3", width: 7, height: 7 }} />
            {fmtNumber(clients.length)} {clients.length > 1 ? "réseaux clients" : "réseau client"}
          </span>
          {top.map((n, i) => {
            const spot = BUBBLE_SPOTS[i];
            return (
              <span
                key={n.id}
                className={`bub ${spot.tone}`}
                style={{ left: spot.left, top: spot.top, width: spot.size, height: spot.size, fontSize: spot.font }}
              >
                {initials(n.name)}
              </span>
            );
          })}
          {others > 0 ? (
            <span className="bub dark" style={{ left: 190, top: 132, width: 52, height: 52, fontSize: 12.5 }}>
              +{fmtNumber(others)}
            </span>
          ) : null}
        </div>
      </section>

      <section className="card stat" aria-label="Contacts par statut LinkedIn" style={{ flex: "1 1 276px" }}>
        <div className="stat-label">Contacts par statut LinkedIn</div>
        {contactsTotal === 0 ? (
          <div className="muted">Aucun contact importé pour l&apos;instant.</div>
        ) : (
          <div className="bars">
            {buckets.map((b) => (
              <div className="bar-row" key={b.key}>
                <span>{LINKEDIN[b.key].label}</span>
                <span className="strong">{fmtNumber(b.total)}</span>
                <span className="meter" aria-hidden="true">
                  <span style={{ width: `${Math.round((b.total / contactsTotal) * 100)}%`, background: LINKEDIN[b.key].dot }} />
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="stack">
        <section className="card stat" aria-label="Abonnements mensuels">
          <div className="stat-label">Abonnements mensuels</div>
          <div>
            <span className="stat-value">{fmtEuros(billed)}</span> <span className="sub">HT</span>
          </div>
          <div className="sub">{offered > 0 ? `${fmtEuros(offered)} offerts en ce moment` : "Aucune remise en cours"}</div>
        </section>
        <section className="card stat" aria-label="Échéances à surveiller">
          <div className="stat-label">Échéances à surveiller</div>
          <div className="stat-value">{fmtNumber(deadlines.length)}</div>
          <div>
            {deadlines[0] ? (
              <span className="pill late">
                {deadlines[0].name} · {fmtMonth(deadlines[0].date)}
              </span>
            ) : (
              <span className="sub">Aucune date saisie</span>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
