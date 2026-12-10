"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/forms";
import { DEPLOY_STEPS, type Deployment } from "@/lib/types";
import { saveDeployment } from "./actions";

export function DeploymentForm({ deployment }: { deployment: Deployment }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveDeployment, {});

  return (
    <form action={action} className="form">
      {state.error ? <div className="notice error" role="alert">{state.error}</div> : null}
      {state.ok ? <div className="notice ok" role="status">{state.ok}</div> : null}
      <input type="hidden" name="id" value={deployment.id} />
      <div className="form-grid">
        <label className="field">
          Étape en cours
          <select className="input" name="current_step" defaultValue={deployment.current_step}>
            {DEPLOY_STEPS.map((label, i) => (
              <option key={label} value={i + 1}>
                {i + 1}. {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Magasins connectés
          <input className="input" name="stores_connected" type="number" min={0} defaultValue={deployment.stores_connected} />
        </label>
        <label className="field wide">
          Où en est-on
          <input className="input" name="step_note" defaultValue={deployment.step_note ?? ""} maxLength={300} />
        </label>
        <label className="field">
          Prochain jalon
          <input className="input" name="next_milestone" defaultValue={deployment.next_milestone ?? ""} maxLength={200} />
        </label>
        <label className="field">
          Date du jalon
          <input className="input" name="next_milestone_on" type="date" defaultValue={deployment.next_milestone_on ?? ""} />
        </label>
        <label className="check wide">
          <input type="checkbox" name="completed" defaultChecked={deployment.completed} />
          Déploiement terminé
        </label>
      </div>
      <div className="toolbar">
        <button className="cap primary" type="submit" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}
