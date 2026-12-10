import type { SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import { IconClose } from "@/components/icons";
import { fmtDate, fmtEuros, fmtNumber, initials } from "@/lib/format";
import {
  DEPLOY_STEPS,
  LINKEDIN,
  NETWORK_COLUMNS,
  STATUS,
  type Contact,
  type Deployment,
  type JournalEntry,
  type Network,
} from "@/lib/types";
import { NetworkForm } from "./NetworkForm";
import { NoteForm } from "./NoteForm";

type FicheContact = Pick<Contact, "id" | "first_name" | "last_name" | "job_title" | "linkedin_bucket">;

function minusDays(iso: string, days: number) {
  const d = new Date(iso);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

export async function Fiche({ supabase, id, editing }: { supabase: SupabaseClient; id: string; editing: boolean }) {
  const [networkRes, contactsRes, journalRes, deploymentRes] = await Promise.all([
    supabase.from("network_overview").select(NETWORK_COLUMNS).eq("id", id).maybeSingle<Network>(),
    supabase
      .from("contacts")
      .select("id, first_name, last_name, job_title, linkedin_bucket")
      .eq("network_id", id)
      .order("last_name", { ascending: true })
      .limit(60)
      .returns<FicheContact[]>(),
    supabase
      .from("journal_entries")
      .select("id, happened_on, label")
      .eq("network_id", id)
      .order("happened_on", { ascending: false })
      .limit(40)
      .returns<JournalEntry[]>(),
    supabase
      .from("deployments")
      .select("id, network_id, current_step, completed, step_note, next_milestone, next_milestone_on, stores_connected")
      .eq("network_id", id)
      .maybeSingle<Deployment>(),
  ]);

  const network = networkRes.data;
  if (!network) return null;

  const contacts = contactsRes.data ?? [];
  const journal = journalRes.data ?? [];
  const deployment = deploymentRes.data;
  const status = STATUS[network.status];
  const today = new Date().toISOString().slice(0, 10);
  const closeHref = "/reseaux";
  const ficheHref = `/reseaux?fiche=${network.id}`;
  const billed =
    network.status === "client" ? fmtEuros(network.billed_monthly_cents) : network.catalog_monthly_cents ? fmtEuros(0) : "—";

  return (
    <>
      <Link className="veil" href={closeHref} scroll={false} aria-label="Fermer la fiche" />
      <div className="drawer glass" role="dialog" aria-label={`Fiche réseau ${network.name}`}>
        <div className="drawer-head">
          <div className="drawer-id">
            <span className={network.status === "client" ? "avatar lg grad" : "avatar lg"} aria-hidden="true">
              {initials(network.name)}
            </span>
            <div>
              <h2>{network.name}</h2>
              <span className="sub" style={{ fontSize: 13.5 }}>
                {[network.sector, network.legal_name].filter(Boolean).join(" · ") || "Secteur à renseigner"}
              </span>
              <div className="toolbar">
                <span className="pill">
                  <span className="dot" style={{ background: status.dot, width: 7, height: 7 }} aria-hidden="true" />
                  {status.label}
                </span>
                {network.formule ? <span className="pill">{network.formule}</span> : null}
              </div>
            </div>
          </div>
          <Link className="cap icon" href={closeHref} scroll={false} aria-label="Fermer la fiche">
            <IconClose />
          </Link>
        </div>

        {editing ? (
          <NetworkForm network={network} cancelHref={ficheHref} />
        ) : (
          <>
            <div className="toolbar">
              <Link className="cap" href={`${ficheHref}&edition=1`} scroll={false}>
                Modifier
              </Link>
              <Link className="cap" href="/deploiements">
                Voir les déploiements
              </Link>
              <Link className="cap" href={`/contacts?reseau=${network.id}`}>
                Voir les contacts
              </Link>
            </div>

            <section className="row-list" aria-label="Suivi">
              <div>
                <span>Statut</span>
                <span>{status.label}</span>
              </div>
              <div>
                <span>Dernière action</span>
                <span>
                  {network.last_action ?? "—"}
                  {network.last_action_on ? ` · ${fmtDate(network.last_action_on)}` : ""}
                </span>
              </div>
              <div className="next">
                <span>Prochaine étape</span>
                <span>
                  {network.next_step ?? "À définir"}
                  {network.next_step_on ? ` · ${fmtDate(network.next_step_on)}` : ""}
                </span>
              </div>
            </section>

            <section className="card" aria-label="Abonnement">
              <h3>Abonnement</h3>
              <div className="figs">
                <div className="fig">
                  <span className="sub">Points de vente</span>
                  <b>
                    {fmtNumber(network.pos_signed)}
                    {network.pos_potential ? ` / ${fmtNumber(network.pos_potential)}` : ""}
                  </b>
                  <span className="sub">{network.pos_potential ? "signés / potentiels" : "signés"}</span>
                </div>
                <div className="fig">
                  <span className="sub">Abonnement facturé</span>
                  <b>{billed}</b>
                  <span className="sub">HT par mois</span>
                </div>
                <div className="fig">
                  <span className="sub">Valeur catalogue</span>
                  <b>{network.catalog_monthly_cents ? fmtEuros(network.catalog_monthly_cents) : "—"}</b>
                  <span className="sub">
                    {network.catalog_monthly_cents
                      ? `${fmtEuros(network.central_fee_cents)} + ${fmtNumber(network.pos_signed)} × ${fmtEuros(network.pos_fee_cents)}`
                      : "Tarifs à renseigner"}
                  </span>
                </div>
                <div className="fig">
                  <span className="sub">Contacts</span>
                  <b>{fmtNumber(network.contacts_total)}</b>
                  <span className="sub">{fmtNumber(network.contacts_en_poste)} en poste</span>
                </div>
              </div>
              {network.free_until || network.price_guaranteed_until ? (
                <div className="row-list">
                  {network.free_until ? (
                    <div>
                      <span>Fin de gratuité</span>
                      <span>
                        {fmtDate(network.free_until)} · relance le {fmtDate(minusDays(network.free_until, 90))}
                      </span>
                    </div>
                  ) : null}
                  {network.price_guaranteed_until ? (
                    <div>
                      <span>Fin du prix garanti</span>
                      <span>
                        {fmtDate(network.price_guaranteed_until)} · relance le {fmtDate(minusDays(network.price_guaranteed_until, 90))}
                      </span>
                    </div>
                  ) : null}
                </div>
              ) : null}
              {network.sponsorship ? <div className="sub" style={{ fontSize: 13.5 }}>Parrainage : {network.sponsorship}</div> : null}
              {network.notes ? <div style={{ whiteSpace: "pre-line", color: "var(--soft)" }}>{network.notes}</div> : null}
            </section>

            {deployment ? (
              <section className="card" aria-label="Déploiement">
                <div className="section-head" style={{ justifyContent: "space-between" }}>
                  <h3>Déploiement</h3>
                  <span className="sub">
                    {deployment.completed ? "Terminé" : `Étape ${deployment.current_step} sur ${DEPLOY_STEPS.length}`}
                  </span>
                </div>
                <div className="steps">
                  {DEPLOY_STEPS.map((label, i) => {
                    const n = i + 1;
                    const state = deployment.completed || n < deployment.current_step ? "done" : n === deployment.current_step ? "now" : "";
                    return (
                      <div className={`step ${state}`} key={label}>
                        <i aria-hidden="true" />
                        {label}
                      </div>
                    );
                  })}
                </div>
                {deployment.step_note ? <div className="sub" style={{ fontSize: 13 }}>{deployment.step_note}</div> : null}
              </section>
            ) : null}

            <section className="card" aria-label="Contacts">
              <div className="section-head" style={{ justifyContent: "space-between" }}>
                <h3>Contacts</h3>
                <span className="sub">{fmtNumber(network.contacts_total)} au total</span>
              </div>
              {contacts.length === 0 ? (
                <div className="sub">Aucun contact rattaché.</div>
              ) : (
                <table className="t narrow">
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: "64%" }}>Contact</th>
                      <th scope="col" style={{ width: "36%" }}>LinkedIn</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contacts.map((c) => (
                      <tr key={c.id}>
                        <th scope="row">
                          <div className="strong">{[c.first_name, c.last_name].filter(Boolean).join(" ") || "Sans nom"}</div>
                          <div className="sub">{c.job_title ?? ""}</div>
                        </th>
                        <td>
                          <span className="pill">
                            <span className="dot" style={{ background: LINKEDIN[c.linkedin_bucket].dot, width: 7, height: 7 }} aria-hidden="true" />
                            {LINKEDIN[c.linkedin_bucket].label}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="card" aria-label="Journal">
              <h3>Journal</h3>
              {journal.length === 0 ? (
                <div className="sub">Aucune action enregistrée pour ce réseau.</div>
              ) : (
                <div className="timeline">
                  {journal.map((entry) => (
                    <div key={entry.id} className={entry.happened_on > today ? "upcoming" : undefined}>
                      <i aria-hidden="true" />
                      <div>
                        <small>
                          {fmtDate(entry.happened_on)}
                          {entry.happened_on > today ? " · à venir" : ""}
                        </small>
                        {entry.label}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <NoteForm networkId={network.id} />
            </section>
          </>
        )}
      </div>
    </>
  );
}
