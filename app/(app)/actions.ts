"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { requireMember } from "@/lib/auth";
import { THEME_COOKIE } from "@/lib/theme";

/** Mémorise le thème choisi (sombre ou clair) dans un cookie lisible par le serveur seul. */
export async function setTheme(theme: string): Promise<void> {
  await requireMember();

  const value = theme === "clair" ? "clair" : "sombre";
  (await cookies()).set(THEME_COOKIE, value, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    secure: true,
    httpOnly: true,
  });
  revalidatePath("/", "layout");
}
