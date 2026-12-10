"use client";

import { useActionState } from "react";
import { mfa, type MfaState } from "./actions";

export function MfaForm({ factorId }: { factorId: string | null }) {
  const initial: MfaState = factorId ? { phase: "verify", factorId } : { phase: "start" };
  const [state, action, pending] = useActionState(mfa, initial);

  if (state.phase === "start") {
    return (
      <form action={action} className="form">
        {state.error ? <div className="notice error" role="alert">{state.error}</div> : null}
        <p>
          Installe une application d&apos;authentification sur ton téléphone (Google Authenticator, Microsoft
          Authenticator, 1Password…), puis lance la configuration.
        </p>
        <input type="hidden" name="intent" value="enroll" />
        <button className="cap primary" type="submit" disabled={pending}>
          {pending ? "Préparation…" : "Configurer la double authentification"}
        </button>
      </form>
    );
  }

  return (
    <form action={action} className="form">
      {state.error ? <div className="notice error" role="alert">{state.error}</div> : null}
      {state.phase === "enroll" && state.qr ? (
        <div className="qr">
          {/* QR code fourni par le service d'authentification, sous forme d'image intégrée. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={state.qr} alt="QR code à scanner avec ton application d'authentification" />
          <div className="field">
            Ou saisis cette clé dans l&apos;application
            <span className="secret">{state.secret}</span>
          </div>
        </div>
      ) : null}
      <input type="hidden" name="intent" value="confirm" />
      <input type="hidden" name="factorId" value={state.factorId ?? ""} />
      <label className="field">
        Code à 6 chiffres affiché par l&apos;application
        <input
          className="input code-input"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]{6,7}"
          maxLength={7}
          required
          autoFocus
        />
      </label>
      <button className="cap primary" type="submit" disabled={pending}>
        {pending ? "Vérification…" : "Valider"}
      </button>
    </form>
  );
}
