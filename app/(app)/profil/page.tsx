import type { Metadata } from "next";
import { MemberAvatar } from "@/components/MemberAvatar";
import { PhotoButtons } from "@/components/PhotoButtons";
import { requireMember } from "@/lib/auth";
import { photoUrl } from "@/lib/url";

export const metadata: Metadata = { title: "Mon profil" };

export default async function ProfilePage() {
  const { supabase, member } = await requireMember();
  const { data: photo } = await supabase
    .from("member_photos")
    .select("updated_at")
    .eq("member_id", member.id)
    .maybeSingle<{ updated_at: string }>();
  const name = member.full_name || member.email;

  return (
    <>
      <div className="topbar">
        <div className="crumbs">
          <span>CRM</span>
          <span aria-hidden="true">/</span>
          <b>Mon profil</b>
        </div>
      </div>

      <div className="page-title">
        <h1>Mon profil</h1>
        <p>Ta photo apparaît à côté de ton nom sur les notes du journal et dans l&apos;équipe.</p>
      </div>

      <section className="card profile" aria-label="Photo de profil">
        <MemberAvatar name={name} photo={photo ? photoUrl(member.id, photo.updated_at) : null} size="xl" highlight />
        <div className="profile-id">
          <span className="strong">{name}</span>
          <span className="sub">
            {member.email} · {member.role === "admin" ? "Administrateur" : "Membre"}
          </span>
          <PhotoButtons memberId={member.id} hasPhoto={Boolean(photo)} />
          <span className="sub">JPEG, PNG ou WebP. La photo est recadrée en carré et visible des seuls membres du CRM.</span>
        </div>
      </section>
    </>
  );
}
