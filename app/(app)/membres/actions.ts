"use server";

import { revalidatePath } from "next/cache";
import sharp from "sharp";
import { z } from "zod";
import { requireMember } from "@/lib/auth";
import type { FormState } from "@/lib/forms";

const MAX_UPLOAD = 2_000_000;

/** Seuls JPEG, PNG et WebP sont acceptés, reconnus à leurs premiers octets et non au nom du fichier. */
function isAcceptedImage(bytes: Buffer) {
  const jpeg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const webp = bytes.length > 12 && bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP";
  return jpeg || png || webp;
}

/**
 * Enregistre la photo de profil d'un membre. Chacun gère la sienne, un administrateur celle des autres :
 * la base applique la même règle. L'image reçue n'est jamais stockée telle quelle : elle est redessinée
 * en carré de 256 px et réencodée en WebP, ce qui écarte tout fichier qui ne serait pas une vraie image
 * et retire les métadonnées (lieu, appareil).
 */
export async function setMemberPhoto(memberId: string, formData: FormData): Promise<FormState> {
  const { supabase, member } = await requireMember();

  const id = z.uuid().safeParse(memberId);
  if (!id.success) return { error: "Modification refusée." };
  if (id.data !== member.id && member.role !== "admin") return { error: "Tu ne peux changer que ta propre photo." };

  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Aucune image reçue." };
  if (file.size > MAX_UPLOAD) return { error: "Image trop lourde (2 Mo au plus)." };

  const input = Buffer.from(await file.arrayBuffer());
  if (!isAcceptedImage(input)) return { error: "Format non pris en charge : choisis un JPEG, un PNG ou un WebP." };

  let output: Buffer;
  try {
    output = await sharp(input, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(256, 256, { fit: "cover" })
      .webp({ quality: 84 })
      .timeout({ seconds: 8 })
      .toBuffer();
  } catch {
    return { error: "Cette image n'a pas pu être lue." };
  }

  const { error } = await supabase
    .from("member_photos")
    .upsert({ member_id: id.data, data: `\\x${output.toString("hex")}` }, { onConflict: "member_id" });
  if (error) return { error: "La photo n'a pas pu être enregistrée." };

  revalidatePath("/", "layout");
  return { ok: "Photo enregistrée." };
}

export async function removeMemberPhoto(memberId: string): Promise<FormState> {
  const { supabase, member } = await requireMember();

  const id = z.uuid().safeParse(memberId);
  if (!id.success) return { error: "Suppression refusée." };
  if (id.data !== member.id && member.role !== "admin") return { error: "Tu ne peux retirer que ta propre photo." };

  const { data, error } = await supabase.from("member_photos").delete().eq("member_id", id.data).select("member_id");
  if (error) return { error: "La photo n'a pas pu être retirée." };
  if (!data || data.length === 0) return { error: "Aucune photo à retirer." };

  revalidatePath("/", "layout");
  return {};
}
