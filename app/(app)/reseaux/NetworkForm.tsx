"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { FormState } from "@/lib/forms";
import { STATUS, type Network, type NetworkStatus } from "@/lib/types";
import { saveNetwork } from "./actions";

const euros = (cents: number | undefined) => (cents ? String(cents / 100).replace(".", ",") : "");

export function NetworkForm({ network, cancelHref }: { network?: Network; cancelHref: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveNetwork, {});

  return (
    <form action={action} className="form">
      {state.error ? <div className="notice error" role="alert">{state.error}</div> : null}
      <input type="hidden" name="id" value={network?.id ?? ""} />

      <div className="form-grid">
        <label className="field wide">
          Nom du réseau
          <input className="input" name="name" defaultValue={network?.name ?? ""} maxLength={160} required />
        </label>
        <label className="field">
          Secteur
          <input className="input" name="sector" defaultValue={network?.sector ?? ""} maxLength={120} />
        </label>
        <label className="field">
          Statut
          <select className="input" name="status" defaultValue={network?.status ?? "a_prospecter"}>
            {(Object.keys(STATUS) as NetworkStatus[]).map((key) => (
              <option key={key} value={key}>
                {STATUS[key].label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Formule
          <input className="input" name="formule" defaultValue={network?.formule ?? ""} maxLength={60} placeholder="Lancement, Offert 1 an…" />
        </label>
        <label className="field">
          Points de vente signés
          <input className="input" name="pos_signed" type="number" min={0} defaultValue={network?.pos_signed ?? 0} />
        </label>
        <label className="field">
          Points de vente potentiels
          <input className="input" name="pos_potential" type="number" min={0} defaultValue={network?.pos_potential ?? ""} />
        </label>
        <label className="field">
          Abonnement centrale (€ HT / mois)
          <input className="input" name="central_fee" inputMode="decimal" defaultValue={euros(network?.central_fee_cents)} />
        </label>
        <label className="field">
          Par point de vente (€ HT / mois)
          <input className="input" name="pos_fee" inputMode="decimal" defaultValue={euros(network?.pos_fee_cents)} />
        </label>
        <label className="field">
          Fin de gratuité
          <input className="input" name="free_until" type="date" defaultValue={network?.free_until ?? ""} />
        </label>
        <label className="field">
          Fin du prix garanti
          <input className="input" name="price_guaranteed_until" type="date" defaultValue={network?.price_guaranteed_until ?? ""} />
        </label>
        <label className="field">
          Dernière action
          <input className="input" name="last_action" defaultValue={network?.last_action ?? ""} maxLength={200} />
        </label>
        <label className="field">
          Date de la dernière action
          <input className="input" name="last_action_on" type="date" defaultValue={network?.last_action_on ?? ""} />
        </label>
        <label className="field">
          Prochaine étape
          <input className="input" name="next_step" defaultValue={network?.next_step ?? ""} maxLength={200} />
        </label>
        <label className="field">
          Date de la prochaine étape
          <input className="input" name="next_step_on" type="date" defaultValue={network?.next_step_on ?? ""} />
        </label>
        <label className="field wide">
          Parrainage
          <input className="input" name="sponsorship" defaultValue={network?.sponsorship ?? ""} maxLength={300} />
        </label>
        <label className="field wide">
          Notes
          <textarea className="input" name="notes" defaultValue={network?.notes ?? ""} maxLength={4000} />
        </label>
      </div>

      <div className="toolbar">
        <button className="cap primary" type="submit" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </button>
        <Link className="cap" href={cancelHref} scroll={false}>
          Annuler
        </Link>
      </div>
    </form>
  );
}
