import type { SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import { Editable } from "@/components/Editable";
import { StepGauge } from "@/components/Gauge";
import { IconClose } from "@/components/icons";
import { eurosInput, fmtDate, fmtEuros, fmtNumber, initials } from "@/lib/format";
import {
  DEPLOY_STEPS,
  FORMULES,
  NETWORK_COLUMNS,
  STATUS,
  type CardContact,
  type CardNote,
  type Deployment,
  type Network,
  type NetworkStatus,
} from "@/lib/types";
import { photoUrl } from "@/lib/url";
import { updateNetworkField } from "./actions";
import { FicheContacts } from "./FicheContacts";
import { FicheJournal } from "./FicheJournal";

const CONTACT_COLUMNS =
  "id, first_name, last_name, job_title, email, phone, mobile, notes, linkedin_url, linkedin_status, linkedin_bucket, linkedin_title, linkedin_company, still_marketing";

const STATUS_OPTIONS = (Object.keys(STATUS) as NetworkStatus[]).map((key) => ({ value: key, label: STATUS[key].label }));
const FORMULE_OPTIONS = FORMULES.map((formule) => ({ value: formule, label: formule }));

function minusDays(iso: string, days: number) {
  const d = new Date(iso);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/**
 * Fiche d'un réseau. Tout ce qui se saisit se modifie d'un clic, sur place.
 * Les points de vente ne se modifient que par un administrateur ; les montants que la base calcule restent en lecture seule.
 */
export async function Fiche({
  supabase,
  id,
  viewer,
}: {
  supabase: SupabaseClient;
  id: string;
  viewer: { userId: string; isAdmin: boolean };
}) {
  const [networkRes, contactsRes, journalRes, deploymentRes, membersRes, photosRes] = await Promise.all([
    supabase.from("network_overview").select(NETWORK_COLUMNS).eq("id", id).maybeSingle<Network>(),
    supabase
      .from("contacts")
      .select(CONTACT_COLUMNS)
      .eq("network_id", id)
      .order("last_name", { ascending: true })
      .order("first_name", { ascending: true })
      .limit(200)
      .returns<CardContact[]>(),
    supabase
      .from("journal_entries")
      .select("id, happened_on, label, author_id")
      .eq("network_id", id)
      .order("happened_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(60)
      .returns<Omit<CardNote, "author_name" | "author_photo">[]>(),
    supabase
      .from("deployments")
      .select("id, network_id, current_step, completed, step_note, next_milestone, next_milestone_on, stores_connected")
      .eq("network_id", id)
      .maybeSingle<Deployment>(),
    supabase
      .from("members")
      .select("id, user_id, full_name, email")
      .returns<{ id: string; user_id: string | null; full_name: string; email: string }[]>(),
    supabase.from("member_photos").select("member_id, updated_at").returns<{ member_id: string; updated_at: string }[]>(),
  ]);

  const network = networkRes.data;
  if (!network) return null;

  const photos = new Map((photosRes.data ?? []).map((photo) => [photo.member_id, photoUrl(photo.member_id, photo.updated_at)]));
  const authors = new Map(
    (membersRes.data ?? [])
      .filter((m) => m.user_id)
      .map((m) => [m.user_id as string, { name: m.full_name.trim() || m.email, photo: photos.get(m.id) ?? null }]),
  );
  const notes: CardNote[] = (journalRes.data ?? []).map((note) => {
    const author = note.author_id ? authors.get(note.author_id) : undefined;
    return { ...note, author_name: author?.name ?? null, author_photo: author?.photo ?? null };
  });
  const contacts = contactsRes.data ?? [];
  const deployment = deploymentRes.data;
  const status = STATUS[network.status];
  const today = new Date().toISOString().slice(0, 10);
  const closeHref = "/reseaux";
  const billed =
    network.status === "client" ? fmtEuros(network.billed_monthly_cents) : network.catalog_monthly_cents ? fmtEuros(0) : "—";
  const save = (field: string) => updateNetworkField.bind(null, network.id, field);

  return (
    <>
      <Link className="veil" href={closeHref} scroll={false} aria-label="Fermer la fiche" />
      <div className="drawer" role="dialog" aria-label={`Fiche réseau ${network.name}`}>
        <div className="drawer-head">
          <div className="drawer-id">
            <span className={network.status === "client" ? "avatar lg grad" : "avatar lg"} aria-hidden="true">
              {initials(network.name)}
            </span>
            <div>
              <h2>
                <Editable block label="Nom du réseau" value={network.name} maxLength={160} required onSave={save("name")} />
              </h2>
              <span className="sub edit-line" style={{ fontSize: 13.5 }}>
                <Editable
                  label="Secteur"
                  value={network.sector ?? ""}
                  placeholder="Secteur à renseigner"
                  maxLength={120}
                  onSave={save("sector")}
                />
                <span aria-hidden="true">·</span>
                <Editable
                  label="Raison sociale"
                  value={network.legal_name ?? ""}
                  placeholder="Raison sociale"
                  maxLength={160}
                  onSave={save("legal_name")}
                />
              </span>
              <div className="toolbar">
                <Editable
                  label="Statut"
                  kind="select"
                  className="pill inset"
                  value={network.status}
                  options={STATUS_OPTIONS}
                  display={
                    <>
                      <span className="dot" style={{ background: status.dot, width: 7, height: 7 }} aria-hidden="true" />
                      {status.label}
                    </>
                  }
                  onSave={save("status")}
                />
                <Editable
                  label="Formule"
                  kind="combo"
                  className={network.formule ? "pill" : "pill ghost"}
                  value={network.formule ?? ""}
                  placeholder="Formule à choisir"
                  options={FORMULE_OPTIONS}
                  maxLength={60}
                  onSave={save("formule")}
                />
              </div>
            </div>
          </div>
          <Link className="cap icon" href={closeHref} scroll={false} aria-label="Fermer la fiche">
            <IconClose />
          </Link>
        </div>

        <section className="row-list" aria-label="Suivi">
          <div>
            <span>Dernière action</span>
            <span className="edit-pair">
              <Editable
                label="Dernière action"
                value={network.last_action ?? ""}
                placeholder="À renseigner"
                maxLength={200}
                onSave={save("last_action")}
              />
              <Editable
                label="Date de la dernière action"
                kind="date"
                value={network.last_action_on ?? ""}
                display={network.last_action_on ? fmtDate(network.last_action_on) : undefined}
                placeholder="Date"
                onSave={save("last_action_on")}
              />
            </span>
          </div>
          <div className="next">
            <span>Prochaine étape</span>
            <span className="edit-pair">
              <Editable
                label="Prochaine étape"
                value={network.next_step ?? ""}
                placeholder="À définir"
                maxLength={200}
                onSave={save("next_step")}
              />
              <Editable
                label="Date de la prochaine étape"
                kind="date"
                value={network.next_step_on ?? ""}
                display={network.next_step_on ? fmtDate(network.next_step_on) : undefined}
                placeholder="Date"
                onSave={save("next_step_on")}
              />
            </span>
          </div>
        </section>

        <section className="card" aria-label="Abonnement">
          <h3>Abonnement</h3>
          <div className="figs screen">
            <div className="fig">
              <span className="sub">Points de vente</span>
              {viewer.isAdmin ? (
                <b>
                  <Editable
                    label="Points de vente signés"
                    kind="number"
                    value={String(network.pos_signed)}
                    display={fmtNumber(network.pos_signed)}
                    required
                    onSave={save("pos_signed")}
                  />
                  {" / "}
                  <Editable
                    label="Points de vente potentiels"
                    kind="number"
                    value={network.pos_potential === null ? "" : String(network.pos_potential)}
                    display={network.pos_potential === null ? undefined : fmtNumber(network.pos_potential)}
                    placeholder="?"
                    onSave={save("pos_potential")}
                  />
                </b>
              ) : (
                <b>
                  {fmtNumber(network.pos_signed)}
                  {network.pos_potential ? ` / ${fmtNumber(network.pos_potential)}` : ""}
                </b>
              )}
              <span className="sub">{viewer.isAdmin || network.pos_potential ? "signés / potentiels" : "signés"}</span>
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
          <div className="row-list">
            <div>
              <span>Abonnement centrale</span>
              <Editable
                label="Abonnement centrale, en euros hors taxes par mois"
                kind="money"
                value={eurosInput(network.central_fee_cents)}
                display={network.central_fee_cents ? `${fmtEuros(network.central_fee_cents)} HT / mois` : undefined}
                placeholder="À renseigner"
                onSave={save("central_fee_cents")}
              />
            </div>
            <div>
              <span>Par point de vente</span>
              <Editable
                label="Abonnement par point de vente, en euros hors taxes par mois"
                kind="money"
                value={eurosInput(network.pos_fee_cents)}
                display={network.pos_fee_cents ? `${fmtEuros(network.pos_fee_cents)} HT / mois` : undefined}
                placeholder="À renseigner"
                onSave={save("pos_fee_cents")}
              />
            </div>
            <div>
              <span>Fin de gratuité</span>
              <span className="edit-pair">
                <Editable
                  label="Fin de gratuité"
                  kind="date"
                  value={network.free_until ?? ""}
                  display={network.free_until ? fmtDate(network.free_until) : undefined}
                  placeholder="Aucune"
                  onSave={save("free_until")}
                />
                {network.free_until ? <span className="sub">relance le {fmtDate(minusDays(network.free_until, 90))}</span> : null}
              </span>
            </div>
            <div>
              <span>Fin du prix garanti</span>
              <span className="edit-pair">
                <Editable
                  label="Fin du prix garanti"
                  kind="date"
                  value={network.price_guaranteed_until ?? ""}
                  display={network.price_guaranteed_until ? fmtDate(network.price_guaranteed_until) : undefined}
                  placeholder="Aucune"
                  onSave={save("price_guaranteed_until")}
                />
                {network.price_guaranteed_until ? (
                  <span className="sub">relance le {fmtDate(minusDays(network.price_guaranteed_until, 90))}</span>
                ) : null}
              </span>
            </div>
            <div>
              <span>Parrainage</span>
              <Editable
                label="Parrainage"
                value={network.sponsorship ?? ""}
                placeholder="Aucun"
                maxLength={300}
                onSave={save("sponsorship")}
              />
            </div>
          </div>
          <Editable
            block
            label="Notes sur le réseau"
            kind="textarea"
            className="soft"
            value={network.notes ?? ""}
            placeholder="Ajouter une note sur ce réseau"
            maxLength={4000}
            onSave={save("notes")}
          />
        </section>

        <section className="card" aria-label="Déploiement">
          <div className="section-head" style={{ justifyContent: "space-between" }}>
            <h3>Déploiement</h3>
            <span className="toolbar">
              {deployment ? (
                <span className="mono">
                  {deployment.completed ? "Terminé" : `Étape ${deployment.current_step} sur ${DEPLOY_STEPS.length}`}
                </span>
              ) : null}
              <Link className="cap small" href="/deploiements">
                Voir les déploiements
              </Link>
            </span>
          </div>
          {deployment ? (
            <>
              <StepGauge labels={DEPLOY_STEPS} current={deployment.current_step} completed={deployment.completed} />
              {deployment.step_note ? <div className="muted">{deployment.step_note}</div> : null}
              {deployment.next_milestone ? (
                <div className="chip">
                  <span className="mono">
                    Prochain jalon{deployment.next_milestone_on ? ` · ${fmtDate(deployment.next_milestone_on)}` : ""}
                  </span>
                  <span>{deployment.next_milestone}</span>
                </div>
              ) : null}
            </>
          ) : (
            <div className="sub">Aucun déploiement lancé pour ce réseau.</div>
          )}
        </section>

        <FicheContacts networkId={network.id} contacts={contacts} total={network.contacts_total} isAdmin={viewer.isAdmin} />

        <FicheJournal networkId={network.id} notes={notes} userId={viewer.userId} isAdmin={viewer.isAdmin} today={today} />
      </div>
    </>
  );
}
