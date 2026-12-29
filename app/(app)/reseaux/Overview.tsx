import { Gauge } from "@/components/Gauge";
import { fmtDate, fmtEuros, fmtNumber } from "@/lib/format";
import { LINKEDIN, POS_TARGET, STATUS, type LinkedinBucket, type Network } from "@/lib/types";

const BUCKET_ORDER: LinkedinBucket[] = ["en_poste", "non_retrouve", "parti", "a_confirmer", "non_verifie"];

const plural = (n: number, one: string, many: string) => `${fmtNumber(n)} ${n > 1 ? many : one}`;

/** Les trois « écrans » en tête de la page Réseaux : points de vente et objectif, abonnements et échéances, contacts. */
export function Overview({ networks, stats }: { networks: Network[]; stats: { linkedin_bucket: LinkedinBucket; total: number }[] }) {
  const active = networks.filter((n) => n.status === "client" || n.status === "test_en_cours");
  const posSigned = active.reduce((sum, n) => sum + n.pos_signed, 0);
  const top = [...active].sort((a, b) => b.pos_signed - a.pos_signed).slice(0, 3);
  const clients = networks.filter((n) => n.status === "client");
  const inProgress = networks.filter((n) => STATUS[n.status].group === "cours").length;
  const progress = Math.min(100, Math.round((posSigned / POS_TARGET) * 100));

  const billed = clients.reduce((sum, n) => sum + n.billed_monthly_cents, 0);
  const offered = clients.reduce((sum, n) => sum + (n.catalog_monthly_cents - n.billed_monthly_cents), 0);
  const billedNames = clients.filter((n) => n.billed_monthly_cents > 0).map((n) => n.name);

  const deadlines = networks
    .flatMap((n) => [
      n.free_until ? { name: n.name, date: n.free_until, kind: "Fin de gratuité" } : null,
      n.price_guaranteed_until ? { name: n.name, date: n.price_guaranteed_until, kind: "Prix garanti" } : null,
    ])
    .filter((d): d is { name: string; date: string; kind: string } => d !== null)
    .sort((a, b) => a.date.localeCompare(b.date));

  const contactsTotal = stats.reduce((sum, s) => sum + s.total, 0);
  const buckets = BUCKET_ORDER.map((key) => ({ key, total: stats.find((s) => s.linkedin_bucket === key)?.total ?? 0 })).filter(
    (b) => b.total > 0,
  );

  return (
    <div className="bento">
      <section className="device wide" aria-label="Points de vente signés ou en test">
        <div className="screen">
          <span className="mono">Points de vente · signés ou en test</span>
          <div className="big">{fmtNumber(posSigned)}</div>
          <div className="strong">
            {top.length > 0 ? top.map((n) => `${n.name} ${fmtNumber(n.pos_signed)}`).join(" · ") : "Aucun réseau signé pour l'instant"}
          </div>
          <div className="sub">
            {plural(clients.length, "réseau client", "réseaux clients")}, {fmtNumber(inProgress)} en cours
          </div>
        </div>
        <div className="gauge-block">
          <div className="device-head">
            <span className="mono">Objectif 2027</span>
            <span className="mono">
              {fmtNumber(posSigned)} / {fmtNumber(POS_TARGET)} · {progress} %
            </span>
          </div>
          <Gauge
            percent={progress}
            label={`${fmtNumber(posSigned)} points de vente sur ${fmtNumber(POS_TARGET)}, soit ${progress} % de l'objectif 2027`}
          />
        </div>
      </section>

      <section className="device" aria-label="Abonnements mensuels">
        <div className="screen">
          <span className="mono">Abonnements · HT par mois</span>
          <div className="stat-value">{fmtEuros(billed)}</div>
          <div className="strong">
            Facturés chaque mois{billedNames.length > 0 && billedNames.length <= 2 ? ` · ${billedNames.join(", ")}` : ""}
          </div>
          <div className="split">
            <span className="muted">Offerts en ce moment</span>
            <span className="strong">{fmtEuros(offered)}</span>
          </div>
        </div>
        {deadlines.length > 0 ? (
          <div className="chips">
            {deadlines.slice(0, 2).map((d) => (
              <div className="chip" key={`${d.kind}-${d.name}`}>
                <span className="mono">{d.kind}</span>
                <span>
                  {d.name} · {fmtDate(d.date)}
                </span>
              </div>
            ))}
            {deadlines.length > 2 ? <span className="sub">{plural(deadlines.length - 2, "autre échéance", "autres échéances")} à surveiller</span> : null}
          </div>
        ) : null}
      </section>

      <section className="device" aria-label="Contacts par statut LinkedIn">
        <div className="screen">
          <div className="device-head">
            <span className="mono">Contacts · statut LinkedIn</span>
            <span className="mono">{fmtNumber(contactsTotal)}</span>
          </div>
          {contactsTotal === 0 ? (
            <div className="muted">Aucun contact importé pour l&apos;instant.</div>
          ) : (
            <div className="bars">
              {buckets.map((b) => (
                <div className="bar-row" key={b.key}>
                  <span>{LINKEDIN[b.key].label}</span>
                  <b>{fmtNumber(b.total)}</b>
                  <span className="meter" aria-hidden="true">
                    <span style={{ width: `${Math.max(1, Math.round((b.total / contactsTotal) * 100))}%` }} />
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
