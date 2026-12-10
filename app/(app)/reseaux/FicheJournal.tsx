"use client";

import { ConfirmButton } from "@/components/ConfirmButton";
import { Editable } from "@/components/Editable";
import { fmtDate, initials } from "@/lib/format";
import type { CardNote } from "@/lib/types";
import { deleteNote, updateNote } from "./actions";
import { NoteForm } from "./NoteForm";

/**
 * Journal d'un réseau : chaque note porte son auteur. L'auteur d'une note et les administrateurs
 * peuvent la corriger ou la supprimer ; la base applique la même règle.
 */
export function FicheJournal({
  networkId,
  notes,
  userId,
  isAdmin,
  today,
}: {
  networkId: string;
  notes: CardNote[];
  userId: string;
  isAdmin: boolean;
  today: string;
}) {
  return (
    <section className="card" aria-label="Journal">
      <h3>Journal</h3>
      <NoteForm networkId={networkId} />
      {notes.length === 0 ? (
        <div className="sub">Aucune note pour ce réseau.</div>
      ) : (
        <div className="notes">
          {notes.map((note) => {
            const mine = note.author_id === userId;
            const canEdit = isAdmin || mine;
            const upcoming = note.happened_on > today;
            return (
              <article className="note" key={note.id}>
                <span className={mine ? "avatar sm grad" : "avatar sm"} aria-hidden="true">
                  {note.author_name ? initials(note.author_name) : "?"}
                </span>
                <div className="note-body">
                  <div className="note-meta">
                    <span className="strong">{note.author_name ?? "Auteur inconnu"}</span>
                    {canEdit ? (
                      <Editable
                        label="Date de la note"
                        kind="date"
                        value={note.happened_on}
                        display={fmtDate(note.happened_on)}
                        required
                        onSave={(value) => updateNote(note.id, "happened_on", value)}
                      />
                    ) : (
                      <span>{fmtDate(note.happened_on)}</span>
                    )}
                    {upcoming ? <span className="note-flag">à venir</span> : null}
                    {canEdit ? (
                      <span className="push">
                        <ConfirmButton compact label="Supprimer la note" onConfirm={() => deleteNote(note.id)} />
                      </span>
                    ) : null}
                  </div>
                  {canEdit ? (
                    <Editable
                      block
                      label="Note"
                      kind="textarea"
                      value={note.label}
                      maxLength={500}
                      required
                      onSave={(value) => updateNote(note.id, "label", value)}
                    />
                  ) : (
                    <div className="note-text">{note.label}</div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
