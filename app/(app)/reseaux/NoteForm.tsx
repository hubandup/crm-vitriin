"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/forms";
import { addNote } from "./actions";

export function NoteForm({ networkId }: { networkId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addNote, {});

  return (
    <form action={action} className="form">
      {state.error ? <div className="notice error" role="alert">{state.error}</div> : null}
      <input type="hidden" name="network_id" value={networkId} />
      <div className="inline-form">
        <label className="field">
          Nouvelle note
          <input className="input" name="label" maxLength={500} required placeholder="Appel, rendez-vous, décision…" />
        </label>
        <label className="field" style={{ flex: "0 1 160px" }}>
          Date
          <input className="input" name="happened_on" type="date" />
        </label>
        <button className="cap" type="submit" disabled={pending}>
          {pending ? "Ajout…" : "Ajouter"}
        </button>
      </div>
    </form>
  );
}
