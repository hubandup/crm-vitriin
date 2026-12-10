import Image from "next/image";
import Link from "next/link";
import { signOut } from "@/app/connexion/actions";
import { IconFlow, IconLog, IconLogout, IconPeople, IconPin, IconStore, IconTeam, IconUpload } from "@/components/icons";
import { MemberAvatar } from "@/components/MemberAvatar";
import { NavLink } from "@/components/NavLink";
import { requireMember } from "@/lib/auth";
import { fmtNumber } from "@/lib/format";
import { POS_TARGET } from "@/lib/types";
import { photoUrl } from "@/lib/url";

export default async function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { supabase, member } = await requireMember();

  const [networks, contacts, pos, deployments, signed, photo] = await Promise.all([
    supabase.from("networks").select("id", { count: "exact", head: true }),
    supabase.from("contacts").select("id", { count: "exact", head: true }),
    supabase.from("points_of_sale").select("id", { count: "exact", head: true }),
    supabase.from("deployments").select("id", { count: "exact", head: true }).eq("completed", false),
    supabase.from("networks").select("pos_signed").in("status", ["client", "test_en_cours"]),
    supabase.from("member_photos").select("updated_at").eq("member_id", member.id).maybeSingle<{ updated_at: string }>(),
  ]);

  const posSigned = (signed.data ?? []).reduce((sum, row) => sum + (row.pos_signed ?? 0), 0);
  const progress = Math.min(100, Math.round((posSigned / POS_TARGET) * 100));

  return (
    <div className="wallpaper">
      <div className="window glass">
        <nav className="sidebar" aria-label="Navigation principale">
          <div className="brand">
            <Image src="/ico_vitriin.png" alt="" width={38} height={38} />
            <div>
              <strong>Vitriin CRM</strong>
              <span>Espace commercial</span>
            </div>
          </div>

          <div className="nav-group">
            <div className="nav-title">CRM</div>
            <NavLink href="/reseaux">
              <IconStore />
              <span className="grow">Réseaux</span>
              <span className="count">{fmtNumber(networks.count ?? 0)}</span>
            </NavLink>
            <NavLink href="/points-de-vente">
              <IconPin />
              <span className="grow">Points de vente</span>
              <span className="count">{fmtNumber(pos.count ?? 0)}</span>
            </NavLink>
            <NavLink href="/contacts">
              <IconPeople />
              <span className="grow">Contacts</span>
              <span className="count">{fmtNumber(contacts.count ?? 0)}</span>
            </NavLink>
          </div>

          <div className="nav-group">
            <div className="nav-title">PROJETS</div>
            <NavLink href="/deploiements">
              <IconFlow />
              <span className="grow">Déploiements</span>
              <span className="count">{fmtNumber(deployments.count ?? 0)}</span>
            </NavLink>
          </div>

          {member.role === "admin" ? (
            <div className="nav-group">
              <div className="nav-title">RÉGLAGES</div>
              <NavLink href="/reglages/equipe">
                <IconTeam />
                <span className="grow">Équipe</span>
              </NavLink>
              <NavLink href="/reglages/import">
                <IconUpload />
                <span className="grow">Import</span>
              </NavLink>
              <NavLink href="/reglages/journal">
                <IconLog />
                <span className="grow">Journal</span>
              </NavLink>
            </div>
          ) : null}

          <div className="sidebar-foot">
            <Link className="user" href="/profil" title="Mon profil et ma photo">
              <MemberAvatar
                name={member.full_name || member.email}
                photo={photo.data ? photoUrl(member.id, photo.data.updated_at) : null}
                highlight
              />
              <span>{member.full_name || member.email}</span>
            </Link>
            <form action={signOut}>
              <button className="nav" type="submit">
                <IconLogout />
                <span className="grow">Se déconnecter</span>
              </button>
            </form>
            <div className="target">
              <div className="target-head">
                <span>Objectif 2027</span>
                <span>{progress} %</span>
              </div>
              <span className="meter brand-fill" aria-hidden="true">
                <span style={{ width: `${progress}%` }} />
              </span>
              <span>
                {fmtNumber(posSigned)} sur {fmtNumber(POS_TARGET)} points de vente
              </span>
            </div>
          </div>
        </nav>

        <main className="main" id="contenu">
          {children}
        </main>
      </div>
    </div>
  );
}
