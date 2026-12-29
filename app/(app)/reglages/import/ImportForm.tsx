"use client";

import { useActionState } from "react";
import { fmtNumber } from "@/lib/format";
import { importContacts, type ImportState } from "./actions";

export function ImportForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(importContacts, {});
  const s = state.summary;

  return (
    <form action={action} className="form">
      {state.error ? <div className="notice error" role="alert">{state.error}</div> : null}
      {state.result ? (
        <div className="notice ok" role="status">
          Import terminé : {fmtNumber(state.result.contacts_created)} contacts créés, {fmtNumber(state.result.contacts_updated)} mis à
          jour, {fmtNumber(state.result.networks_created)} sociétés ajoutées.
        </div>
      ) : null}

      <div className="form-grid">
        <label className="field wide">
          Fichier Excel (.xlsx, 3 Mo au maximum)
          <input className="input" name="file" type="file" accept=".xlsx" required />
        </label>
        <label className="field">
          Date de la vérification LinkedIn (facultatif)
          <input className="input" name="checked_on" type="date" />
        </label>
      </div>

      <div className="toolbar">
        <button className="cap" type="submit" name="intent" value="analyse" disabled={pending}>
          {pending ? "Lecture…" : "Analyser sans rien écrire"}
        </button>
        <button className="cap primary" type="submit" name="intent" value="import" disabled={pending}>
          {pending ? "Import…" : "Importer"}
        </button>
      </div>

      {s ? (
        <div className="card">
          <h3>{state.result ? "Ce qui a été importé" : "Ce que contient le fichier"}</h3>
          <div className="figs screen">
            <div className="fig">
              <span className="sub">Lignes lues</span>
              <b>{fmtNumber(s.read)}</b>
              <span className="sub">feuille « {s.sheet} »</span>
            </div>
            <div className="fig">
              <span className="sub">Contacts retenus</span>
              <b>{fmtNumber(s.kept)}</b>
              <span className="sub">{fmtNumber(s.merged)} doublons fusionnés</span>
            </div>
            <div className="fig">
              <span className="sub">Sociétés</span>
              <b>{fmtNumber(s.companies)}</b>
              <span className="sub">variantes d&apos;accents regroupées</span>
            </div>
            <div className="fig">
              <span className="sub">Sans email</span>
              <b>{fmtNumber(s.withoutEmail)}</b>
              <span className="sub">{fmtNumber(s.withoutName)} sans nom de contact</span>
            </div>
          </div>
          {!state.result ? (
            <p className="sub">Rien n&apos;a été écrit. Sélectionne de nouveau le fichier puis clique sur Importer.</p>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}
