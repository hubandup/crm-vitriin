import "server-only";
import { createHash } from "node:crypto";
import readExcelFile from "read-excel-file/node";

export const MAX_FILE_BYTES = 3 * 1024 * 1024;
const MAX_ROWS = 5000;

/** Une ligne prête pour public.import_contacts (mêmes noms que dans la fonction SQL). */
export type ImportRow = {
  external_id: string;
  company: string | null;
  first_name: string | null;
  last_name: string | null;
  job_title: string | null;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  street: string | null;
  city: string | null;
  postal_code: string | null;
  country: string | null;
  notes: string | null;
  linkedin_url: string | null;
  linkedin_status: string | null;
  linkedin_title: string | null;
  linkedin_company: string | null;
  still_marketing: boolean | null;
  left_company: string | null;
  reliability: string | null;
  source: string | null;
  remark: string | null;
};

export type ImportSummary = {
  sheet: string;
  read: number;
  kept: number;
  merged: number;
  companies: number;
  withoutEmail: number;
  withoutName: number;
  verified: number;
};

type TextField = Exclude<keyof ImportRow, "still_marketing">;

/** Longueur maximale de chaque champ, alignée sur les contraintes de la base. */
const LIMITS: Record<TextField, number> = {
  external_id: 40,
  company: 160,
  first_name: 80,
  last_name: 80,
  job_title: 200,
  email: 200,
  phone: 40,
  mobile: 40,
  street: 200,
  city: 120,
  postal_code: 12,
  country: 80,
  notes: 6000,
  linkedin_url: 300,
  linkedin_status: 120,
  linkedin_title: 300,
  linkedin_company: 200,
  left_company: 80,
  reliability: 120,
  source: 120,
  remark: 600,
};

/** En-têtes reconnus (comparés sans accents ni majuscules). */
const HEADERS: [string, TextField | "still_marketing"][] = [
  ["external id", "external_id"],
  ["company name", "company"],
  ["first name", "first_name"],
  ["name.1", "last_name"],
  ["last name", "last_name"],
  ["email", "email"],
  ["job position", "job_title"],
  ["phone", "phone"],
  ["mobile", "mobile"],
  ["street", "street"],
  ["city", "city"],
  ["zip", "postal_code"],
  ["country", "country"],
  ["notes", "notes"],
  ["statut linkedin", "linkedin_status"],
  ["poste actuel", "linkedin_title"],
  ["entreprise actuelle", "linkedin_company"],
  ["toujours en marketing", "still_marketing"],
  ["fin de poste", "left_company"],
  ["fiabilite", "reliability"],
  ["source", "source"],
  ["profil linkedin", "linkedin_url"],
  ["remarque", "remark"],
];

const fold = (value: unknown) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

function text(value: unknown, max: number): string | null {
  if (value === null || value === undefined) return null;
  const s = (value instanceof Date ? value.toISOString().slice(0, 10) : String(value)).replace(/\u0000/g, "").trim();
  return s === "" ? null : s.slice(0, max);
}

function emptyRow(): ImportRow {
  return {
    external_id: "",
    company: null,
    first_name: null,
    last_name: null,
    job_title: null,
    email: null,
    phone: null,
    mobile: null,
    street: null,
    city: null,
    postal_code: null,
    country: null,
    notes: null,
    linkedin_url: null,
    linkedin_status: null,
    linkedin_title: null,
    linkedin_company: null,
    still_marketing: null,
    left_company: null,
    reliability: null,
    source: null,
    remark: null,
  };
}

const filled = (row: ImportRow) => Object.values(row).filter((v) => v !== null && v !== "").length;

/** Fusionne plusieurs lignes décrivant la même personne dans la même société, sans rien perdre. */
function merge(group: ImportRow[]): ImportRow {
  const [base, ...others] = [...group].sort((a, b) => filled(b) - filled(a));
  const result = { ...base };
  const extra: string[] = [];

  for (const other of others) {
    for (const key of Object.keys(LIMITS) as TextField[]) {
      if (key === "external_id" || key === "notes") continue;
      if (result[key] === null && other[key] !== null) result[key] = other[key];
    }
    if (result.still_marketing === null) result.still_marketing = other.still_marketing;
    if (other.notes && fold(other.notes) !== fold(result.notes) && !extra.includes(other.notes)) extra.push(other.notes);
    if (other.email && fold(other.email) !== fold(result.email)) extra.push(`Autre email : ${other.email}`);
    for (const phone of [other.phone, other.mobile]) {
      const digits = (v: string | null) => (v ?? "").replace(/\D/g, "");
      if (phone && digits(phone) !== digits(result.phone) && digits(phone) !== digits(result.mobile)) {
        extra.push(`Autre téléphone : ${phone}`);
      }
    }
  }

  if (extra.length > 0) {
    result.notes = [result.notes, ...new Set(extra)].filter(Boolean).join("\n").slice(0, LIMITS.notes);
  }
  return result;
}

/** Lit le classeur, nettoie chaque champ et fusionne les doublons. N'écrit rien. */
export async function analyseWorkbook(buffer: Buffer): Promise<{ rows: ImportRow[]; summary: ImportSummary }> {
  const sheets = await readExcelFile(buffer);

  const headerIndex = (data: unknown[][]) => {
    const head = (data[0] ?? []).map(fold);
    const index = new Map<TextField | "still_marketing", number>();
    for (const [label, field] of HEADERS) {
      if (index.has(field)) continue;
      const at = head.findIndex((h) => h === label || h.startsWith(label));
      if (at >= 0) index.set(field, at);
    }
    return index;
  };

  const sheet = sheets.find((s) => headerIndex(s.data).has("company"));
  if (!sheet) throw new Error("colonnes");
  const index = headerIndex(sheet.data);
  const body = sheet.data.slice(1).filter((row) => row.some((cell) => cell !== null && String(cell).trim() !== ""));
  if (body.length > MAX_ROWS) throw new Error("lignes");

  const cleaned: ImportRow[] = body.map((cells) => {
    const row = emptyRow();
    for (const key of Object.keys(LIMITS) as TextField[]) {
      const at = index.get(key);
      if (at !== undefined) row[key] = text(cells[at], LIMITS[key]) as never;
    }
    const marketing = fold(index.has("still_marketing") ? cells[index.get("still_marketing") as number] : null);
    row.still_marketing = marketing === "oui" ? true : marketing === "non" ? false : null;

    row.external_id = row.external_id ?? "";
    row.email = row.email ? row.email.toLowerCase() : null;
    if (row.postal_code && /^\d{1,4}$/.test(row.postal_code)) row.postal_code = row.postal_code.padStart(5, "0");
    if (row.linkedin_url && !/^https:\/\//i.test(row.linkedin_url)) row.linkedin_url = null;
    if (!row.external_id) {
      const digest = createHash("sha256")
        .update([fold(row.company), fold(row.first_name), fold(row.last_name), fold(row.email)].join("|"))
        .digest("hex");
      row.external_id = `H${digest.slice(0, 20)}`;
    }
    return row;
  });

  // Même société, même prénom, même nom : une seule fiche. Les lignes sans nom de contact ne sont pas fusionnées.
  const groups = new Map<string, ImportRow[]>();
  for (const row of cleaned) {
    const named = row.first_name || row.last_name;
    const key = named ? [fold(row.company), fold(row.first_name), fold(row.last_name)].join("|") : `seul|${row.external_id}`;
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  const rows = [...groups.values()].map((group) => (group.length > 1 ? merge(group) : group[0]));

  // Deux lignes différentes ne doivent jamais partager un identifiant.
  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.external_id)) throw new Error("identifiants");
    seen.add(row.external_id);
  }

  return {
    rows,
    summary: {
      sheet: sheet.sheet,
      read: cleaned.length,
      kept: rows.length,
      merged: cleaned.length - rows.length,
      companies: new Set(rows.map((r) => fold(r.company)).filter(Boolean)).size,
      withoutEmail: rows.filter((r) => !r.email).length,
      withoutName: rows.filter((r) => !r.first_name && !r.last_name).length,
      verified: rows.filter((r) => r.linkedin_status).length,
    },
  };
}
