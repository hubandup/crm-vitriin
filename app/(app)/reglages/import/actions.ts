"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { optionalDate } from "@/lib/forms";
import { analyseWorkbook, MAX_FILE_BYTES, type ImportSummary } from "@/lib/import";

export type ImportState = {
  error?: string;
  summary?: ImportSummary;
  result?: { networks_created: number; contacts_created: number; contacts_updated: number };
};

const READ_ERRORS: Record<string, string> = {
  colonnes: "Aucune feuille ne contient de colonne « Company Name ».",
  lignes: "Le fichier dépasse 5 000 lignes : découpe-le.",
  identifiants: "Deux lignes différentes portent le même identifiant (colonne « External ID »).",
};

export async function importContacts(_prev: ImportState, formData: FormData): Promise<ImportState> {
  const { supabase } = await requireAdmin();

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choisis un fichier Excel (.xlsx)." };
  if (file.size > MAX_FILE_BYTES) return { error: "Fichier trop lourd : 3 Mo au maximum." };
  if (!file.name.toLowerCase().endsWith(".xlsx")) return { error: "Seuls les fichiers .xlsx sont acceptés." };

  const buffer = Buffer.from(await file.arrayBuffer());
  // Un .xlsx est une archive zip : on vérifie sa signature avant de l'ouvrir.
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b || buffer[2] !== 0x03 || buffer[3] !== 0x04) {
    return { error: "Ce fichier n'est pas un classeur Excel valide." };
  }

  let analysis: Awaited<ReturnType<typeof analyseWorkbook>>;
  try {
    analysis = await analyseWorkbook(buffer);
  } catch (cause) {
    const code = cause instanceof Error ? cause.message : "";
    return { error: READ_ERRORS[code] ?? "Le fichier n'a pas pu être lu." };
  }
  if (analysis.rows.length === 0) return { error: "Le fichier ne contient aucune ligne exploitable." };

  if (formData.get("intent") !== "import") return { summary: analysis.summary };

  const checkedOn = optionalDate.safeParse(formData.get("checked_on"));
  const { data, error } = await supabase.rpc("import_contacts", {
    p_rows: analysis.rows,
    p_checked_on: checkedOn.success ? checkedOn.data : null,
  });
  if (error || !data) return { summary: analysis.summary, error: "L'import a échoué. Rien n'a été écrit." };

  revalidatePath("/", "layout");
  return { summary: analysis.summary, result: data as ImportState["result"] };
}
