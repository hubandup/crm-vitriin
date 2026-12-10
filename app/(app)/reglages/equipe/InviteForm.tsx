"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/forms";
import { inviteMember } from "./actions";

export function InviteForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(inviteMember, {});

  return (
    <form action={action} className="form">
      {state.error ? <div className="notice error" role="alert">{state.error}</div> : null}
      {state.ok ? <div className="notice ok" role="status">{state.ok}</div> : null}
      <div className="inline-form">
        <label className="field">
          Adresse email
          <input className="input" name="email" type="email" maxLength={200} required autoComplete="off" />
        </label>
        <label className="field">
          Nom
          <input className="input" name="full_name" maxLength={120} autoComplete="off" />
        </label>
        <label className="field">
          Rôle
          <select className="input" name="role" defaultValue="membre">
            <option value="membre">Membre</option>
            <option value="admin">Administrateur</option>
          </select>
        </label>
        <button className="cap primary" type="submit" disabled={pending}>
          {pending ? "Ajout…" : "Donner l'accès"}
        </button>
      </div>
    </form>
  );
}
