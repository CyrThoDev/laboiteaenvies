import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const COOKIE = "envies_session";
const MAX_AGE = 60 * 60 * 24 * 180; // 6 mois

export type Session = { fam: true; pid?: string };

function key() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET manquant ou trop court (32 caractères minimum)");
  return new TextEncoder().encode(s);
}

export async function sign(session: Session) {
  return new SignJWT(session)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key());
}

export async function verify(token?: string): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    return payload.fam === true ? { fam: true, pid: typeof payload.pid === "string" ? payload.pid : undefined } : null;
  } catch {
    return null;
  }
}

export async function getSession() {
  const jar = await cookies();
  return verify(jar.get(COOKIE)?.value);
}

export async function setSession(res: NextResponse, session: Session) {
  res.cookies.set(COOKIE, await sign(session), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
  return res;
}

export const err = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

/** Session familiale + personne choisie, sinon réponse d'erreur. */
export async function requireMe(): Promise<{ me: string } | { res: NextResponse }> {
  const s = await getSession();
  if (!s) return { res: err("Non connecté", 401) };
  if (!s.pid) return { res: err("Choisis d'abord qui tu es", 403) };
  return { me: s.pid };
}

export async function requireFamily(): Promise<{ s: Session } | { res: NextResponse }> {
  const s = await getSession();
  return s ? { s } : { res: err("Non connecté", 401) };
}
