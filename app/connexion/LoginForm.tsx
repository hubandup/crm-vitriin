"use client";

import { useActionState } from "react";
import { login, type LoginState } from "./actions";

const initial: LoginState = { step: "email", email: "" };

export function LoginForm({ notice }: { notice?: string }) {
  const [state, action, pending] = useActionState(login, initial);

  return (
    <form action={action} className="form">
      {notice && !state.error && !state.info ? <div className="notice error">{notice}</div> : null}
      {state.error ? <div className="notice error" role="alert">{state.error}</div> : null}
      {state.info ? <div className="notice">{state.info}</div> : null}

      <div className="dots" role="img" aria-label={state.step === "email" ? "Étape 1 sur 2" : "Étape 2 sur 2"}>
        <i className={state.step === "email" ? "on" : undefined} />
        <i className={state.step === "email" ? undefined : "on"} />
      </div>

      {state.step === "email" ? (
        <>
          <input type="hidden" name="intent" value="request" />
          <label className="field">
            Adresse email
            <input className="input" type="email" name="email" autoComplete="email" required autoFocus />
          </label>
          <button className="cap primary" type="submit" disabled={pending}>
            {pending ? "Envoi…" : "Recevoir un code"}
          </button>
        </>
      ) : (
        <>
          <input type="hidden" name="intent" value="verify" />
          <input type="hidden" name="email" value={state.email} />
          <label className="field">
            Code reçu par email
            <input
              className="input code-input"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9 ]{6,10}"
              maxLength={10}
              required
              autoFocus
            />
          </label>
          <button className="cap primary" type="submit" disabled={pending}>
            {pending ? "Vérification…" : "Continuer"}
          </button>
        </>
      )}
    </form>
  );
}
