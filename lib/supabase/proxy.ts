import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SECOND_FACTOR_REQUIRED } from "@/lib/auth-config";
import { COOKIE_NAME, hardenCookie, supabaseEnv } from "./shared";

const LOGIN = "/connexion";
const MFA = "/connexion/double-authentification";
const HOME = "/reseaux";
// Les photos de profil gèrent leur propre cache, privé et limité au navigateur (voir app/(app)/membres/[id]/photo/route.ts).
const PHOTO = /^\/membres\/[0-9a-f-]{36}\/photo$/;

function buildCsp(nonce: string) {
  const isDev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'nonce-${nonce}'${isDev ? " 'unsafe-inline'" : ""}`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}

export async function updateSession(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce);

  const forwardedHeaders = () => {
    const headers = new Headers(request.headers);
    headers.set("x-nonce", nonce);
    headers.set("Content-Security-Policy", csp);
    return headers;
  };

  let response = NextResponse.next({ request: { headers: forwardedHeaders() } });
  const { url, key } = supabaseEnv();

  const supabase = createServerClient(url, key, {
    cookieOptions: { name: COOKIE_NAME },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request: { headers: forwardedHeaders() } });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, hardenCookie(options)),
        );
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // Ne rien exécuter entre la création du client et getClaims().
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const path = request.nextUrl.pathname;
  const onLogin = path === LOGIN;
  const onMfa = path === MFA;

  let target: string | null = null;
  if (!claims) {
    if (!onLogin) target = LOGIN;
  } else if (SECOND_FACTOR_REQUIRED && claims.aal !== "aal2") {
    if (!onMfa) target = MFA;
  } else if (onLogin || onMfa || path === "/") {
    target = HOME;
  }

  if (target) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = target;
    redirectUrl.search = "";
    const redirect = NextResponse.redirect(redirectUrl);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    redirect.headers.set("Cache-Control", "private, no-store");
    return redirect;
  }

  response.headers.set("Content-Security-Policy", csp);
  if (!PHOTO.test(path)) response.headers.set("Cache-Control", "private, no-store");
  return response;
}
