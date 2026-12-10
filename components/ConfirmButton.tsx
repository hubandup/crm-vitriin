"use client";

import { useState, useTransition } from "react";
import { IconTrash } from "@/components/icons";
import type { SaveResult } from "@/components/Editable";

/** Suppression en deux temps : un premier clic demande confirmation, le second supprime. */
export function ConfirmButton({
  label,
  compact,
  onConfirm,
}: {
  label: string;
  /** Corbeille seule, le libellé reste lu par les lecteurs d'écran. */
  compact?: boolean;
  onConfirm: () => Promise<SaveResult>;
}) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!asking) {
    return (
      <button
        type="button"
        className={compact ? "cap small icon ghost" : "cap small ghost"}
        onClick={() => setAsking(true)}
        aria-label={compact ? label : undefined}
        title={compact ? label : undefined}
      >
        <IconTrash />
        {compact ? null : label}
      </button>
    );
  }

  return (
    <span className="toolbar">
      <button
        type="button"
        className="cap small danger"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            try {
              const result = await onConfirm();
              if (result && result.error) setError(result.error);
            } catch {
              setError("La suppression a échoué.");
            }
          })
        }
      >
        {pending ? "Suppression…" : "Confirmer la suppression"}
      </button>
      <button type="button" className="cap small" disabled={pending} onClick={() => setAsking(false)}>
        Annuler
      </button>
      {error ? (
        <span className="editable-error" role="alert">
          {error}
        </span>
      ) : null}
    </span>
  );
}
