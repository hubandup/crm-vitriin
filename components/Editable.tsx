"use client";

import { useEffect, useRef, useState, useTransition, type FocusEvent, type KeyboardEvent, type ReactNode } from "react";

export type SaveResult = { error?: string; ok?: string } | void;

type Option = { value: string; label: string };

type Props = {
  /** Nom du champ, lu par les lecteurs d'écran. */
  label: string;
  /** Valeur brute, chaîne vide si rien n'est renseigné. */
  value: string;
  /** Rendu hors modification (date mise en forme, pastille…). Par défaut : la valeur. */
  display?: ReactNode;
  /** Texte affiché quand la valeur est vide. */
  placeholder?: string;
  /**
   * select : choix dans une liste fermée. combo : liste de suggestions, plus « Aucune » et une saisie libre.
   * textarea : Entrée enregistre, Maj+Entrée va à la ligne.
   */
  kind?: "text" | "textarea" | "date" | "money" | "number" | "email" | "tel" | "url" | "select" | "combo";
  options?: readonly Option[];
  maxLength?: number;
  required?: boolean;
  /** Occupe toute la largeur (titres, notes). */
  block?: boolean;
  /** Classes du déclencheur, par exemple « pill ». */
  className?: string;
  onSave: (value: string) => Promise<SaveResult>;
};

const OTHER = "__autre__";

/** Un texte ou une pastille qu'on modifie en cliquant dessus. Entrée ou sortie du champ enregistre, Échap annule. */
export function Editable({
  label,
  value,
  display,
  placeholder = "Ajouter",
  kind = "text",
  options = [],
  maxLength,
  required,
  block,
  className = "",
  onSave,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [free, setFree] = useState(false);
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const busy = useRef(false);
  const cancelled = useRef(false);
  const switching = useRef(false);
  const field = useRef<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null>(null);

  // Un champ désactivé pendant l'envoi perd la main : après un refus, on la lui rend pour qu'Échap et la correction marchent.
  useEffect(() => {
    if (editing && !pending && error) field.current?.focus();
  }, [editing, pending, error]);

  const open = () => {
    setDraft(value);
    setError(null);
    setFree(false);
    cancelled.current = false;
    switching.current = false;
    setEditing(true);
  };

  const commit = (next: string) => {
    if (busy.current) return;
    const clean = next.trim();
    if (clean === value.trim()) {
      setEditing(false);
      return;
    }
    if (required && clean === "") {
      setError("Ce champ ne peut pas rester vide.");
      return;
    }
    busy.current = true;
    startTransition(async () => {
      try {
        const result = await onSave(clean);
        if (result && result.error) {
          setError(result.error);
        } else {
          setError(null);
          setEditing(false);
        }
      } catch {
        setError("L'enregistrement a échoué.");
      } finally {
        busy.current = false;
      }
    });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      cancelled.current = true;
      setEditing(false);
      return;
    }
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (incomplete(event.currentTarget)) return;
      commit(draft);
    }
  };

  /** Une date à moitié tapée vaut « vide » pour le navigateur : on ne l'enregistre pas, sinon elle effacerait la date en place. */
  const incomplete = (field: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) => {
    if (!field.validity.badInput) return false;
    setError("Saisie incomplète.");
    return true;
  };

  const onBlur = (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (cancelled.current || busy.current) return;
    if (incomplete(event.currentTarget)) return;
    // Saisie libre laissée vide : on ne touche à rien (pour vider, choisir « Aucune »).
    if (free && draft.trim() === "") {
      setEditing(false);
      return;
    }
    commit(draft);
  };

  if (!editing) {
    // Pour une liste, on montre le libellé du choix (« Oui »), pas sa valeur technique (« oui »).
    const shown = options.find((option) => option.value === value)?.label ?? value;
    return (
      <button
        type="button"
        className={["editable", className, block ? "block" : "", value === "" ? "blank" : ""].filter(Boolean).join(" ")}
        onClick={open}
        aria-label={`${label} : ${value === "" ? "non renseigné" : shown}. Cliquer pour modifier.`}
      >
        {display ?? (value === "" ? placeholder : shown)}
      </button>
    );
  }

  const common = {
    className: "input editable-input",
    "aria-label": label,
    autoFocus: true,
    disabled: pending,
    onKeyDown,
    ref: (element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null) => {
      field.current = element;
    },
  };

  const listed = kind === "select" || (kind === "combo" && !free);
  const known = options.some((option) => option.value === value);
  const choices: Option[] = listed
    ? [
        ...(kind === "combo" ? [{ value: "", label: "Aucune" }] : []),
        ...options,
        ...(value !== "" && !known ? [{ value, label: value }] : []),
        ...(kind === "combo" ? [{ value: OTHER, label: "Autre, saisie libre…" }] : []),
      ]
    : [];

  return (
    <span className={["editable-wrap", kind, block ? "block" : ""].filter(Boolean).join(" ")}>
      {listed ? (
        <select
          {...common}
          value={draft}
          onChange={(event) => {
            const next = event.target.value;
            if (next === OTHER) {
              switching.current = true;
              setDraft("");
              setFree(true);
              return;
            }
            setDraft(next);
            commit(next);
          }}
          onBlur={() => {
            if (!busy.current && !switching.current) setEditing(false);
          }}
        >
          {choices.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : kind === "textarea" ? (
        <textarea {...common} value={draft} maxLength={maxLength} onChange={(event) => setDraft(event.target.value)} onBlur={onBlur} />
      ) : (
        <input
          {...common}
          type={kind === "date" ? "date" : kind === "email" ? "email" : kind === "tel" ? "tel" : kind === "url" ? "url" : "text"}
          inputMode={kind === "money" ? "decimal" : kind === "number" ? "numeric" : undefined}
          value={draft}
          maxLength={maxLength}
          onChange={(event) => setDraft(event.target.value)}
          onFocus={() => {
            switching.current = false;
          }}
          onBlur={onBlur}
        />
      )}
      {error ? (
        <span className="editable-error" role="alert">
          {error}
        </span>
      ) : null}
    </span>
  );
}
