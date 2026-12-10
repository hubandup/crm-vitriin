import { initials } from "@/lib/format";

/** Pastille d'une personne : sa photo de profil si elle en a une, ses initiales sinon. */
export function MemberAvatar({
  name,
  photo,
  size,
  highlight,
}: {
  /** Nom complet, ou null si la personne est inconnue (compte supprimé). */
  name: string | null;
  /** Adresse de la photo (voir photoUrl), ou null. */
  photo: string | null;
  size?: "sm" | "lg" | "xl";
  /** Fond dégradé sous les initiales. */
  highlight?: boolean;
}) {
  const classes = ["avatar", size ?? "", highlight && !photo ? "grad" : ""].filter(Boolean).join(" ");
  if (photo) {
    // Route protégée par la session : l'optimiseur d'images de Next n'y aurait pas accès.
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={`${classes} photo`} src={photo} alt="" loading="lazy" decoding="async" />;
  }
  return (
    <span className={classes} aria-hidden="true">
      {name ? initials(name) : "?"}
    </span>
  );
}
