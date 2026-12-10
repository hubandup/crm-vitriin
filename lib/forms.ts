import { z } from "zod";

/** Champ texte facultatif : vide devient null. */
export const optionalText = (max: number) =>
  z.preprocess((v) => {
    const s = typeof v === "string" ? v.trim() : "";
    return s === "" ? null : s;
  }, z.string().max(max).nullable());

export const optionalDate = z.preprocess((v) => (typeof v === "string" && v !== "" ? v : null), z.iso.date().nullable());

export const wholeNumber = (max = 1_000_000) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() !== "" ? Number(v) : 0), z.number().int().min(0).max(max));

export const optionalWholeNumber = (max = 1_000_000) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() !== "" ? Number(v) : null),
    z.number().int().min(0).max(max).nullable(),
  );

/** Montant saisi en euros (virgule ou point), stocké en centimes. */
export const eurosToCents = z.preprocess(
  (v) => {
    const s = typeof v === "string" ? v.trim().replace(/\s/g, "").replace(",", ".") : "";
    return s === "" ? 0 : Math.round(Number(s) * 100);
  },
  z.number().int().min(0).max(100_000_000),
);

export type FormState = { error?: string; ok?: string };
