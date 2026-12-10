import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { IconClose } from "@/components/icons";
import { requireMember } from "@/lib/auth";
import { fmtNumber } from "@/lib/format";
import { NETWORK_COLUMNS, STATUS, type LinkedinBucket, type Network } from "@/lib/types";
import { Fiche } from "./Fiche";
import { NetworkForm } from "./NetworkForm";
import { NetworksView } from "./NetworksView";
import { Overview } from "./Overview";

export const metadata: Metadata = { title: "Réseaux" };

export default async function NetworksPage({
  searchParams,
}: {
  searchParams: Promise<{ fiche?: string; nouveau?: string }>;
}) {
  const params = await searchParams;
  const { supabase, member, userId } = await requireMember();

  const [networksRes, statsRes] = await Promise.all([
    supabase.from("network_overview").select(NETWORK_COLUMNS).order("name", { ascending: true }).returns<Network[]>(),
    supabase.from("contact_stats").select("linkedin_bucket, total").returns<{ linkedin_bucket: LinkedinBucket; total: number }[]>(),
  ]);

  const networks = [...(networksRes.data ?? [])].sort(
    (a, b) =>
      STATUS[a.status].rank - STATUS[b.status].rank || b.contacts_total - a.contacts_total || a.name.localeCompare(b.name, "fr"),
  );
  const stats = statsRes.data ?? [];
  const contactsTotal = stats.reduce((sum, s) => sum + s.total, 0);
  const posSigned = networks
    .filter((n) => n.status === "client" || n.status === "test_en_cours")
    .reduce((sum, n) => sum + n.pos_signed, 0);
  const ficheId = z.uuid().safeParse(params.fiche);

  return (
    <>
      <div className="topbar">
        <div className="crumbs">
          <span>CRM</span>
          <span aria-hidden="true">/</span>
          <b>Réseaux</b>
        </div>
      </div>

      <div className="page-title">
        <h1>Réseaux</h1>
        <p>
          {fmtNumber(networks.length)} sociétés · {fmtNumber(contactsTotal)} contacts · {fmtNumber(posSigned)} points de vente
        </p>
      </div>

      {networksRes.error ? <div className="notice error">Les réseaux n&apos;ont pas pu être chargés.</div> : null}

      <Overview networks={networks} stats={stats} />
      <NetworksView networks={networks} />

      {ficheId.success ? (
        <Fiche supabase={supabase} id={ficheId.data} viewer={{ userId, isAdmin: member.role === "admin" }} />
      ) : null}

      {params.nouveau === "1" && !ficheId.success ? (
        <>
          <Link className="veil" href="/reseaux" scroll={false} aria-label="Fermer" />
          <div className="drawer glass" role="dialog" aria-label="Nouveau réseau">
            <div className="drawer-head">
              <h2>Nouveau réseau</h2>
              <Link className="cap icon" href="/reseaux" scroll={false} aria-label="Fermer">
                <IconClose />
              </Link>
            </div>
            <NetworkForm cancelHref="/reseaux" />
          </div>
        </>
      ) : null}
    </>
  );
}
