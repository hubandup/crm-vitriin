"use client";

import { useActionState, useState, type ReactNode } from "react";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Editable } from "@/components/Editable";
import { IconChevron } from "@/components/icons";
import type { FormState } from "@/lib/forms";
import { fmtNumber, initials } from "@/lib/format";
import { LINKEDIN, LINKEDIN_STATUSES, type CardContact } from "@/lib/types";
import { safeLinkedin } from "@/lib/url";
import { addNetworkContact, deleteContact, updateContactField } from "../contacts/actions";

const LINKEDIN_OPTIONS = [{ value: "", label: "Non vérifié" }, ...LINKEDIN_STATUSES.map((s) => ({ value: s, label: s }))];
const YES_NO = [
  { value: "", label: "Non renseigné" },
  { value: "oui", label: "Oui" },
  { value: "non", label: "Non" },
];

const fullName = (c: CardContact) => [c.first_name, c.last_name].filter(Boolean).join(" ") || c.email || "Sans nom";

/** Contacts d'un réseau, gérés dans la fiche : ajout, modification d'un clic, suppression. */
export function FicheContacts({
  networkId,
  contacts,
  total,
  isAdmin,
}: {
  networkId: string;
  contacts: CardContact[];
  total: number;
  isAdmin: boolean;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(addNetworkContact, {});

  return (
    <section className="card" aria-label="Contacts">
      <div className="section-head" style={{ justifyContent: "space-between" }}>
        <h3>Contacts</h3>
        <span className="toolbar">
          <span className="sub">
            {total > contacts.length ? `${fmtNumber(contacts.length)} affichés sur ${fmtNumber(total)}` : `${fmtNumber(total)} au total`}
          </span>
          <button type="button" className="cap small" onClick={() => setAdding((v) => !v)} aria-expanded={adding}>
            {adding ? "Fermer" : "Ajouter un contact"}
          </button>
        </span>
      </div>

      {adding ? (
        <form action={action} className="form">
          {state.error ? <div className="notice error" role="alert">{state.error}</div> : null}
          {state.ok ? <div className="notice ok" role="status">{state.ok}</div> : null}
          <input type="hidden" name="network_id" value={networkId} />
          <div className="form-grid">
            <label className="field">
              Prénom
              <input className="input" name="first_name" maxLength={80} autoFocus />
            </label>
            <label className="field">
              Nom
              <input className="input" name="last_name" maxLength={80} />
            </label>
            <label className="field wide">
              Fonction
              <input className="input" name="job_title" maxLength={200} />
            </label>
            <label className="field">
              Email
              <input className="input" name="email" type="email" maxLength={200} />
            </label>
            <label className="field">
              Mobile
              <input className="input" name="mobile" type="tel" maxLength={40} />
            </label>
            <label className="field wide">
              Profil LinkedIn
              <input className="input" name="linkedin_url" maxLength={300} placeholder="https://www.linkedin.com/in/…" />
            </label>
          </div>
          <div className="toolbar">
            <button className="cap primary small" type="submit" disabled={pending}>
              {pending ? "Ajout…" : "Ajouter"}
            </button>
          </div>
        </form>
      ) : null}

      {contacts.length === 0 ? (
        <div className="sub">Aucun contact rattaché à ce réseau pour l&apos;instant.</div>
      ) : (
        <div className="people">
          {contacts.map((c) => {
            const open = openId === c.id;
            return (
              <div className={open ? "person open" : "person"} key={c.id}>
                <button type="button" className="person-head" onClick={() => setOpenId(open ? null : c.id)} aria-expanded={open}>
                  <span className="avatar sm" aria-hidden="true">
                    {initials(fullName(c))}
                  </span>
                  <span className="person-id">
                    <span className="strong">{fullName(c)}</span>
                    <span className="sub">{c.job_title ?? "Fonction à renseigner"}</span>
                  </span>
                  <span className="pill">
                    <span className="dot" style={{ background: LINKEDIN[c.linkedin_bucket].dot, width: 7, height: 7 }} aria-hidden="true" />
                    {LINKEDIN[c.linkedin_bucket].label}
                  </span>
                  <IconChevron />
                </button>
                {open ? <ContactDetails contact={c} isAdmin={isAdmin} /> : null}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  );
}

function ContactDetails({ contact: c, isAdmin }: { contact: CardContact; isAdmin: boolean }) {
  const save = (field: string) => (value: string) => updateContactField(c.id, field, value);
  const profile = safeLinkedin(c.linkedin_url);

  return (
    <div className="person-body">
      <dl className="fields">
        <Field label="Prénom">
          <Editable label="Prénom" value={c.first_name ?? ""} maxLength={80} onSave={save("first_name")} />
        </Field>
        <Field label="Nom">
          <Editable label="Nom" value={c.last_name ?? ""} maxLength={80} onSave={save("last_name")} />
        </Field>
        <Field label="Fonction">
          <Editable label="Fonction" value={c.job_title ?? ""} maxLength={200} onSave={save("job_title")} />
        </Field>
        <Field label="Email">
          <Editable label="Email" kind="email" value={c.email ?? ""} maxLength={200} onSave={save("email")} />
        </Field>
        <Field label="Téléphone">
          <Editable label="Téléphone" kind="tel" value={c.phone ?? ""} maxLength={40} onSave={save("phone")} />
        </Field>
        <Field label="Mobile">
          <Editable label="Mobile" kind="tel" value={c.mobile ?? ""} maxLength={40} onSave={save("mobile")} />
        </Field>
        <Field label="Notes">
          <Editable block label="Notes sur le contact" kind="textarea" value={c.notes ?? ""} maxLength={6000} onSave={save("notes")} />
        </Field>
      </dl>

      <h4>LinkedIn</h4>
      <dl className="fields">
        <Field label="Profil">
          <span className="edit-pair start">
            <Editable
              label="Lien du profil LinkedIn"
              kind="url"
              value={c.linkedin_url ?? ""}
              display={c.linkedin_url ? c.linkedin_url.replace(/^https:\/\/([a-z]{2,3}\.)?linkedin\.com\//i, "").replace(/\/$/, "") : undefined}
              placeholder="Coller le lien du profil"
              maxLength={300}
              onSave={save("linkedin_url")}
            />
            {profile ? (
              <a className="link" href={profile} target="_blank" rel="noopener noreferrer">
                Ouvrir
              </a>
            ) : null}
          </span>
        </Field>
        <Field label="Constat">
          <Editable
            label="Constat LinkedIn"
            kind="select"
            value={c.linkedin_status ?? ""}
            options={LINKEDIN_OPTIONS}
            placeholder="Non vérifié"
            onSave={save("linkedin_status")}
          />
        </Field>
        <Field label="Poste actuel">
          <Editable label="Poste actuel sur LinkedIn" value={c.linkedin_title ?? ""} maxLength={300} onSave={save("linkedin_title")} />
        </Field>
        <Field label="Entreprise actuelle">
          <Editable
            label="Entreprise actuelle sur LinkedIn"
            value={c.linkedin_company ?? ""}
            maxLength={200}
            onSave={save("linkedin_company")}
          />
        </Field>
        <Field label="Toujours en marketing / com">
          <Editable
            label="Toujours en marketing ou communication"
            kind="select"
            value={c.still_marketing === null ? "" : c.still_marketing ? "oui" : "non"}
            options={YES_NO}
            placeholder="Non renseigné"
            onSave={save("still_marketing")}
          />
        </Field>
      </dl>

      {isAdmin ? (
        <div className="toolbar">
          <ConfirmButton label="Supprimer ce contact" onConfirm={() => deleteContact(c.id)} />
        </div>
      ) : null}
    </div>
  );
}
