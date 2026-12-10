"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { FormState } from "@/lib/forms";
import { FORMULES, STATUS, type NetworkStatus } from "@/lib/types";
import { createNetwork } from "./actions";

/** Création d'un réseau : l'essentiel ici, le reste se renseigne d'un clic dans la fiche. */
export function NetworkForm({ cancelHref }: { cancelHref: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createNetwork, {});

  return (
    <form action={action} className="form">
      {state.error ? <div className="notice error" role="alert">{state.error}</div> : null}

      <div className="form-grid">
        <label className="field wide">
          Nom du réseau
          <input className="input" name="name" maxLength={160} required />
        </label>
        <label className="field">
          Secteur
          <input className="input" name="sector" maxLength={120} />
        </label>
        <label className="field">
          Statut
          <select className="input" name="status" defaultValue="a_prospecter">
            {(Object.keys(STATUS) as NetworkStatus[]).map((key) => (
              <option key={key} value={key}>
                {STATUS[key].label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Formule
          <input className="input" name="formule" maxLength={60} list="formules" placeholder="Lancement, Offert 1 an…" />
          <datalist id="formules">
            {FORMULES.map((formule) => (
              <option key={formule} value={formule} />
            ))}
          </datalist>
        </label>
        <label className="field">
          Points de vente signés
          <input className="input" name="pos_signed" type="number" min={0} defaultValue={0} />
        </label>
        <label className="field">
          Points de vente potentiels
          <input className="input" name="pos_potential" type="number" min={0} />
        </label>
        <label className="field">
          Abonnement centrale (€ HT / mois)
          <input className="input" name="central_fee" inputMode="decimal" />
        </label>
        <label className="field">
          Par point de vente (€ HT / mois)
          <input className="input" name="pos_fee" inputMode="decimal" />
        </label>
      </div>

      <div className="toolbar">
        <button className="cap primary" type="submit" disabled={pending}>
          {pending ? "Création…" : "Créer le réseau"}
        </button>
        <Link className="cap" href={cancelHref} scroll={false}>
          Annuler
        </Link>
      </div>
    </form>
  );
}
