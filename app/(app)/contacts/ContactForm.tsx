"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { FormState } from "@/lib/forms";
import { saveContact } from "./actions";

export type ContactFormValues = {
  id: string;
  network_id: string | null;
  first_name: string | null;
  last_name: string | null;
  job_title: string | null;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  notes: string | null;
};

export function ContactForm({
  contact,
  networks,
  defaultNetworkId,
  cancelHref,
}: {
  contact?: ContactFormValues;
  networks: { id: string; name: string }[];
  defaultNetworkId?: string;
  cancelHref: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveContact, {});

  return (
    <form action={action} className="form">
      {state.error ? <div className="notice error" role="alert">{state.error}</div> : null}
      <input type="hidden" name="id" value={contact?.id ?? ""} />

      <div className="form-grid">
        <label className="field">
          Prénom
          <input className="input" name="first_name" defaultValue={contact?.first_name ?? ""} maxLength={80} autoComplete="off" />
        </label>
        <label className="field">
          Nom
          <input className="input" name="last_name" defaultValue={contact?.last_name ?? ""} maxLength={80} autoComplete="off" />
        </label>
        <label className="field wide">
          Réseau
          <select className="input" name="network_id" defaultValue={contact?.network_id ?? defaultNetworkId ?? ""}>
            <option value="">Aucun réseau</option>
            {networks.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field wide">
          Fonction
          <input className="input" name="job_title" defaultValue={contact?.job_title ?? ""} maxLength={200} />
        </label>
        <label className="field wide">
          Email
          <input className="input" name="email" type="email" defaultValue={contact?.email ?? ""} maxLength={200} autoComplete="off" />
        </label>
        <label className="field">
          Téléphone
          <input className="input" name="phone" type="tel" defaultValue={contact?.phone ?? ""} maxLength={40} />
        </label>
        <label className="field">
          Mobile
          <input className="input" name="mobile" type="tel" defaultValue={contact?.mobile ?? ""} maxLength={40} />
        </label>
        <label className="field wide">
          Notes
          <textarea className="input" name="notes" defaultValue={contact?.notes ?? ""} maxLength={6000} />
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
