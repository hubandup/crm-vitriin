"use client";

import { useRef, useState, useTransition, type ChangeEvent } from "react";
import { ConfirmButton } from "@/components/ConfirmButton";
import { removeMemberPhoto, setMemberPhoto } from "@/app/(app)/membres/actions";

const SIDE = 512;

/** Recadre l'image en carré centré et la réduit dans le navigateur : l'envoi reste léger, même depuis une photo de téléphone. */
async function squareJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const target = Math.min(SIDE, side);
    const canvas = document.createElement("canvas");
    canvas.width = target;
    canvas.height = target;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas");
    context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, target, target);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("blob"))), "image/jpeg", 0.9),
    );
  } finally {
    bitmap.close();
  }
}

/** Choisir, changer ou retirer la photo de profil d'un membre. */
export function PhotoButtons({ memberId, hasPhoto, small }: { memberId: string; hasPhoto: boolean; small?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);
    startTransition(async () => {
      let photo: Blob;
      try {
        photo = await squareJpeg(file);
      } catch {
        setError("Cette image n'a pas pu être lue. Essaie avec un JPEG ou un PNG.");
        return;
      }
      try {
        const data = new FormData();
        data.set("photo", photo, "photo.jpg");
        const result = await setMemberPhoto(memberId, data);
        setError(result.error ?? null);
      } catch {
        setError("L'envoi a échoué. Réessaie.");
      }
    });
  };

  return (
    <span className="toolbar">
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onPick} aria-label="Fichier de la photo de profil" />
      <button type="button" className={small ? "cap small" : "cap"} disabled={pending} onClick={() => input.current?.click()}>
        {pending ? "Envoi…" : hasPhoto ? "Changer la photo" : "Choisir une photo"}
      </button>
      {hasPhoto && !pending ? <ConfirmButton compact label="Retirer la photo" onConfirm={() => removeMemberPhoto(memberId)} /> : null}
      {error ? (
        <span className="editable-error" role="alert">
          {error}
        </span>
      ) : null}
    </span>
  );
}
