import { z } from "zod";
import { requireMember } from "@/lib/auth";

const notFound = () => new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });

/**
 * Photo de profil d'un membre. Réservée aux membres connectés : la garde et les règles de la base s'appliquent
 * comme pour une page. L'image stockée est toujours un WebP produit par l'application (voir ../../actions.ts).
 * Cache privé, dans le navigateur seulement : l'adresse change à chaque nouvelle photo (paramètre v).
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await requireMember();

  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return notFound();

  const { data } = await supabase.from("member_photos").select("data").eq("member_id", id.data).maybeSingle<{ data: string }>();
  // La base renvoie les octets en hexadécimal, préfixés par « \x ».
  if (!data || !/^\\x([0-9a-f]{2})+$/.test(data.data)) return notFound();

  return new Response(new Uint8Array(Buffer.from(data.data.slice(2), "hex")), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=604800" },
  });
}
