import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { IconClose, IconPlus, IconSearch } from "@/components/icons";
import { requireMember } from "@/lib/auth";
import { fmtDate, fmtNumber, initials } from "@/lib/format";
import { LINKEDIN, type LinkedinBucket } from "@/lib/types";
import { one, safeEmail, safeLinkedin, telHref, withParams } from "@/lib/url";
import { ContactForm } from "./ContactForm";

export const metadata: Metadata = { title: "Contacts" };

const PAGE = 50;
const BUCKETS = Object.keys(LINKEDIN) as LinkedinBucket[];

type Row = {
  id: string;
  network_id: string | null;
  company_name: string | null;
  first_name: string | null;
  last_name: string | null;
  job_title: string | null;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  linkedin_bucket: LinkedinBucket;
  networks: { name: string } | null;
};

type Detail = Row & {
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
  linkedin_checked_on: string | null;
};

const LIST = "id, network_id, company_name, first_name, last_name, job_title, email, phone, mobile, linkedin_bucket, networks(name)";
const DETAIL = `${LIST}, street, city, postal_code, country, notes, linkedin_url, linkedin_status, linkedin_title, linkedin_company, still_marketing, left_company, reliability, source, remark, linkedin_checked_on`;

const fullName = (c: Pick<Row, "first_name" | "last_name">) => [c.first_name, c.last_name].filter(Boolean).join(" ") || "Sans nom";

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { supabase } = await requireMember();

  // La recherche part dans un filtre d'API : on retire ce qui a un sens dans sa syntaxe.
  const q = (one(params.q) ?? "").replace(/["\\%*,()]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  const bucket = BUCKETS.find((b) => b === one(params.statut));
  const networkId = z.uuid().safeParse(one(params.reseau));
  const ficheId = z.uuid().safeParse(one(params.fiche));
  const creating = one(params.nouveau) === "1" && !ficheId.success;
  const editing = one(params.edition) === "1" && ficheId.success;
  const page = Math.max(1, Math.min(10_000, Number.parseInt(one(params.page) ?? "1", 10) || 1));
  const from = (page - 1) * PAGE;

  let query = supabase.from("contacts").select(LIST, { count: "exact" });
  if (bucket) query = query.eq("linkedin_bucket", bucket);
  if (networkId.success) query = query.eq("network_id", networkId.data);
  if (q) {
    const like = `"*${q}*"`;
    query = query.or(
      `last_name.ilike.${like},first_name.ilike.${like},company_name.ilike.${like},email.ilike.${like},job_title.ilike.${like}`,
    );
  }

  const [listRes, statsRes, networkRes, detailRes, choicesRes] = await Promise.all([
    query
      .order("company_name", { ascending: true, nullsFirst: false })
      .order("last_name", { ascending: true, nullsFirst: false })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1)
      .returns<Row[]>(),
    supabase.from("contact_stats").select("linkedin_bucket, total").returns<{ linkedin_bucket: LinkedinBucket; total: number }[]>(),
    networkId.success
      ? supabase.from("networks").select("name").eq("id", networkId.data).maybeSingle<{ name: string }>()
      : Promise.resolve({ data: null }),
    ficheId.success
      ? supabase.from("contacts").select(DETAIL).eq("id", ficheId.data).maybeSingle<Detail>()
      : Promise.resolve({ data: null }),
    creating || editing
      ? supabase.from("networks").select("id, name").order("name", { ascending: true }).returns<{ id: string; name: string }[]>()
      : Promise.resolve({ data: null }),
  ]);

  const rows = listRes.data ?? [];
  const total = listRes.count ?? 0;
  const stats = new Map((statsRes.data ?? []).map((s) => [s.linkedin_bucket, s.total]));
  const all = [...stats.values()].reduce((sum, n) => sum + n, 0);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const detail = detailRes.data;
  const choices = choicesRes.data ?? [];
  const href = (patch: Record<string, string | undefined>) => withParams("/contacts", params, patch);

  return (
    <>
      <div className="topbar">
        <div className="crumbs">
          <span>CRM</span>
          <span aria-hidden="true">/</span>
          <b>Contacts</b>
        </div>
      </div>

      <div className="page-title">
        <h1>Contacts</h1>
        <p>
          {fmtNumber(all)} contacts · {fmtNumber(stats.get("en_poste") ?? 0)} toujours en poste
        </p>
      </div>

      {listRes.error ? <div className="notice error">Les contacts n&apos;ont pas pu être chargés.</div> : null}

      <div className="toolbar">
        <div className="segmented" role="group" aria-label="Filtrer par statut LinkedIn">
          <Link className={bucket ? "seg" : "seg on"} href={href({ statut: undefined, page: undefined, fiche: undefined })} scroll={false}>
            Tous <small>{fmtNumber(all)}</small>
          </Link>
          {BUCKETS.filter((b) => (stats.get(b) ?? 0) > 0).map((b) => (
            <Link key={b} className={bucket === b ? "seg on" : "seg"} href={href({ statut: b, page: undefined, fiche: undefined })} scroll={false}>
              {LINKEDIN[b].label} <small>{fmtNumber(stats.get(b) ?? 0)}</small>
            </Link>
          ))}
        </div>
        <form className="search push" action="/contacts" role="search">
          <IconSearch />
          {bucket ? <input type="hidden" name="statut" value={bucket} /> : null}
          {networkId.success ? <input type="hidden" name="reseau" value={networkId.data} /> : null}
          <input name="q" defaultValue={q} placeholder="Nom, société, email, fonction" aria-label="Rechercher un contact" maxLength={80} />
        </form>
        <Link className="cap primary" href={href({ nouveau: "1", fiche: undefined, edition: undefined })} scroll={false}>
          <IconPlus />
          Nouveau contact
        </Link>
      </div>

      {networkRes.data || q ? (
        <div className="toolbar">
          {networkRes.data ? (
            <Link className="pill" href={href({ reseau: undefined, page: undefined })} scroll={false}>
              Réseau : {networkRes.data.name} ✕
            </Link>
          ) : null}
          {q ? (
            <Link className="pill" href={href({ q: undefined, page: undefined })} scroll={false}>
              Recherche : {q} ✕
            </Link>
          ) : null}
        </div>
      ) : null}

      <div className="card table-wrap">
        {rows.length === 0 ? (
          <div className="empty">
            {all === 0
              ? "Aucun contact pour l'instant. Un administrateur peut importer un fichier depuis Réglages, Import."
              : "Aucun contact ne correspond à ces critères."}
          </div>
        ) : (
          <table className="t">
            <thead>
              <tr>
                <th scope="col" style={{ width: "26%" }}>Contact</th>
                <th scope="col" style={{ width: "20%" }}>Société</th>
                <th scope="col" style={{ width: "24%" }}>Fonction</th>
                <th scope="col" style={{ width: "16%" }}>Téléphone</th>
                <th scope="col" style={{ width: "14%" }}>LinkedIn</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <th scope="row">
                    <Link className="rowlink" href={href({ fiche: c.id, nouveau: undefined, edition: undefined })} scroll={false}>
                      <span className="avatar" aria-hidden="true">{initials(fullName(c))}</span>
                      <span>
                        <span className="nm">{fullName(c)}</span>
                        <span className="sub" style={{ display: "block" }}>{c.email ?? "Email inconnu"}</span>
                      </span>
                    </Link>
                  </th>
                  <td>{c.networks?.name ?? c.company_name ?? "—"}</td>
                  <td className="muted">{c.job_title ?? "—"}</td>
                  <td className="nowrap">{c.mobile ?? c.phone ?? "—"}</td>
                  <td>
                    <span className="status">
                      <span className="dot" style={{ background: LINKEDIN[c.linkedin_bucket].dot }} aria-hidden="true" />
                      {LINKEDIN[c.linkedin_bucket].label}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {total > PAGE ? (
        <div className="pager">
          <span>
            {fmtNumber(from + 1)} à {fmtNumber(Math.min(total, from + PAGE))} sur {fmtNumber(total)}
          </span>
          <span className="toolbar">
            {page > 1 ? (
              <Link className="cap small" href={href({ page: String(page - 1), fiche: undefined })}>
                Précédents
              </Link>
            ) : null}
            {page < pages ? (
              <Link className="cap small" href={href({ page: String(page + 1), fiche: undefined })}>
                Suivants
              </Link>
            ) : null}
          </span>
        </div>
      ) : null}

      {detail ? (
        <>
          <Link className="veil" href={href({ fiche: undefined, edition: undefined })} scroll={false} aria-label="Fermer la fiche" />
          <div className="drawer glass" role="dialog" aria-label={`Fiche contact ${fullName(detail)}`}>
            <div className="drawer-head">
              <div className="drawer-id">
                <span className="avatar lg" aria-hidden="true">{initials(fullName(detail))}</span>
                <div>
                  <h2>{fullName(detail)}</h2>
                  <span className="sub" style={{ fontSize: 13.5 }}>
                    {[detail.job_title, detail.networks?.name ?? detail.company_name].filter(Boolean).join(" · ") || "Fonction inconnue"}
                  </span>
                  <div className="toolbar">
                    <span className="pill">
                      <span className="dot" style={{ background: LINKEDIN[detail.linkedin_bucket].dot, width: 7, height: 7 }} aria-hidden="true" />
                      {LINKEDIN[detail.linkedin_bucket].label}
                    </span>
                  </div>
                </div>
              </div>
              <Link className="cap icon" href={href({ fiche: undefined, edition: undefined })} scroll={false} aria-label="Fermer la fiche">
                <IconClose />
              </Link>
            </div>

            {editing ? (
              <ContactForm
                contact={{
                  id: detail.id,
                  network_id: detail.network_id,
                  first_name: detail.first_name,
                  last_name: detail.last_name,
                  job_title: detail.job_title,
                  email: detail.email,
                  phone: detail.phone,
                  mobile: detail.mobile,
                  notes: detail.notes,
                }}
                networks={choices}
                cancelHref={href({ edition: undefined })}
              />
            ) : (
              <>
                <div className="toolbar">
                  <Link className="cap" href={href({ edition: "1" })} scroll={false}>
                    Modifier
                  </Link>
                  {safeEmail(detail.email) ? (
                    <a className="cap" href={`mailto:${detail.email}`}>Écrire</a>
                  ) : null}
                  {safeLinkedin(detail.linkedin_url) ? (
                    <a className="cap" href={safeLinkedin(detail.linkedin_url) ?? undefined} target="_blank" rel="noopener noreferrer">
                      Profil LinkedIn
                    </a>
                  ) : null}
                  {detail.network_id ? (
                    <Link className="cap" href={`/reseaux?fiche=${detail.network_id}`}>Voir le réseau</Link>
                  ) : null}
                </div>

                <section className="row-list" aria-label="Coordonnées">
                  <div>
                    <span>Email</span>
                    <span>{detail.email ?? "—"}</span>
                  </div>
                  <div>
                    <span>Téléphone</span>
                    <span>{detail.phone ? <a className="link" href={telHref(detail.phone)}>{detail.phone}</a> : "—"}</span>
                  </div>
                  <div>
                    <span>Mobile</span>
                    <span>{detail.mobile ? <a className="link" href={telHref(detail.mobile)}>{detail.mobile}</a> : "—"}</span>
                  </div>
                  <div>
                    <span>Adresse</span>
                    <span>{[detail.street, [detail.postal_code, detail.city].filter(Boolean).join(" "), detail.country].filter(Boolean).join(", ") || "—"}</span>
                  </div>
                </section>

                <section className="card" aria-label="Vérification LinkedIn">
                  <h3>Vérification LinkedIn</h3>
                  <div className="row-list">
                    <div>
                      <span>Constat</span>
                      <span>{detail.linkedin_status ?? "Non vérifié"}</span>
                    </div>
                    <div>
                      <span>Poste actuel</span>
                      <span>{[detail.linkedin_title, detail.linkedin_company].filter(Boolean).join(" · ") || "—"}</span>
                    </div>
                    <div>
                      <span>Toujours en marketing ou communication</span>
                      <span>{detail.still_marketing === null ? "—" : detail.still_marketing ? "Oui" : "Non"}</span>
                    </div>
                    <div>
                      <span>Fin de poste dans la société</span>
                      <span>{detail.left_company ?? "—"}</span>
                    </div>
                    <div>
                      <span>Fiabilité</span>
                      <span>{[detail.reliability, detail.source].filter(Boolean).join(" · ") || "—"}</span>
                    </div>
                    <div>
                      <span>Vérifié le</span>
                      <span>{fmtDate(detail.linkedin_checked_on)}</span>
                    </div>
                  </div>
                  {detail.remark ? <div className="sub" style={{ fontSize: 13.5, overflowWrap: "anywhere" }}>{detail.remark}</div> : null}
                </section>

                {detail.notes ? (
                  <section className="card" aria-label="Notes">
                    <h3>Notes</h3>
                    <div style={{ whiteSpace: "pre-line", color: "var(--soft)", overflowWrap: "anywhere" }}>{detail.notes}</div>
                  </section>
                ) : null}
              </>
            )}
          </div>
        </>
      ) : null}

      {creating ? (
        <>
          <Link className="veil" href={href({ nouveau: undefined })} scroll={false} aria-label="Fermer" />
          <div className="drawer glass" role="dialog" aria-label="Nouveau contact">
            <div className="drawer-head">
              <h2>Nouveau contact</h2>
              <Link className="cap icon" href={href({ nouveau: undefined })} scroll={false} aria-label="Fermer">
                <IconClose />
              </Link>
            </div>
            <ContactForm
              networks={choices}
              defaultNetworkId={networkId.success ? networkId.data : undefined}
              cancelHref={href({ nouveau: undefined })}
            />
          </div>
        </>
      ) : null}
    </>
  );
}
