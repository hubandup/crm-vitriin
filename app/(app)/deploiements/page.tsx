import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { fmtDate, fmtNumber, initials } from "@/lib/format";
import { DEPLOY_STEPS, STATUS, type Deployment, type NetworkStatus } from "@/lib/types";
import { createDeployment } from "./actions";
import { DeploymentForm } from "./DeploymentForm";

export const metadata: Metadata = { title: "Déploiements" };

type Row = Deployment & { networks: { name: string; pos_signed: number; status: NetworkStatus } | null };

export default async function DeploymentsPage() {
  const { supabase } = await requireMember();

  const [deploymentsRes, networksRes] = await Promise.all([
    supabase
      .from("deployments")
      .select(
        "id, network_id, current_step, completed, step_note, next_milestone, next_milestone_on, stores_connected, networks(name, pos_signed, status)",
      )
      .order("completed", { ascending: true })
      .order("next_milestone_on", { ascending: true, nullsFirst: false })
      .returns<Row[]>(),
    supabase
      .from("networks")
      .select("id, name, status")
      .in("status", ["client", "test_en_cours", "demo_faite", "en_discussion"])
      .order("name", { ascending: true })
      .returns<{ id: string; name: string; status: NetworkStatus }[]>(),
  ]);

  const deployments = deploymentsRes.data ?? [];
  const taken = new Set(deployments.map((d) => d.network_id));
  const candidates = (networksRes.data ?? []).filter((n) => !taken.has(n.id));
  const running = deployments.filter((d) => !d.completed).length;

  return (
    <>
      <div className="topbar">
        <div className="crumbs">
          <span>Projets</span>
          <span aria-hidden="true">/</span>
          <b>Déploiements</b>
        </div>
      </div>

      <div className="page-title">
        <h1>Déploiements</h1>
        <p>
          {fmtNumber(running)} en cours · {fmtNumber(deployments.length - running)} terminés · le même parcours en cinq étapes pour chaque réseau
        </p>
      </div>

      {deploymentsRes.error ? <div className="notice error">Les déploiements n&apos;ont pas pu être chargés.</div> : null}

      {candidates.length > 0 ? (
        <form action={createDeployment} className="card inline-form">
          <label className="field">
            Lancer le déploiement d&apos;un réseau
            <select className="input" name="network_id" required defaultValue="">
              <option value="" disabled>
                Choisir un réseau
              </option>
              {candidates.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name} ({STATUS[n.status].label.toLowerCase()})
                </option>
              ))}
            </select>
          </label>
          <button className="cap primary" type="submit">
            Lancer
          </button>
        </form>
      ) : null}

      {deployments.length === 0 ? (
        <div className="card empty">
          Aucun déploiement pour l&apos;instant. Dès qu&apos;un réseau signe ou démarre un test, lance son parcours ici : cadrage, set-up
          centrale, import des magasins, connexion des comptes, première campagne.
        </div>
      ) : (
        <div className="stack-list">
          {deployments.map((d) => {
            const signed = d.networks?.pos_signed ?? 0;
            return (
              <section className="card deploy" key={d.id} aria-label={`Déploiement ${d.networks?.name ?? ""}`}>
                <div className="section-head" style={{ justifyContent: "space-between" }}>
                  <Link className="rowlink" href={`/reseaux?fiche=${d.network_id}`}>
                    <span className={d.completed ? "avatar" : "avatar grad"} aria-hidden="true">
                      {initials(d.networks?.name ?? "?")}
                    </span>
                    <span>
                      <span className="nm">{d.networks?.name ?? "Réseau supprimé"}</span>
                      <span className="sub" style={{ display: "block" }}>
                        {d.completed ? "Terminé" : `Étape ${d.current_step} sur ${DEPLOY_STEPS.length} · ${DEPLOY_STEPS[d.current_step - 1]}`}
                      </span>
                    </span>
                  </Link>
                  <span className="sub">
                    {fmtNumber(d.stores_connected)}
                    {signed ? ` sur ${fmtNumber(signed)}` : ""} magasins connectés
                  </span>
                </div>

                <div className="steps">
                  {DEPLOY_STEPS.map((label, i) => {
                    const n = i + 1;
                    const state = d.completed || n < d.current_step ? "done" : n === d.current_step ? "now" : "";
                    return (
                      <div className={`step ${state}`} key={label}>
                        <i aria-hidden="true" />
                        {label}
                        {state === "now" && d.step_note ? <small>{d.step_note}</small> : null}
                      </div>
                    );
                  })}
                </div>

                {d.next_milestone ? (
                  <div className="sub" style={{ fontSize: 13.5 }}>
                    Prochain jalon : {d.next_milestone}
                    {d.next_milestone_on ? ` · ${fmtDate(d.next_milestone_on)}` : ""}
                  </div>
                ) : null}

                <details>
                  <summary className="link">Mettre à jour</summary>
                  <DeploymentForm deployment={d} />
                </details>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
