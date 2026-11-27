import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { err, setSession } from "@/lib/session";

export async function POST(req: Request) {
  const { password } = (await req.json().catch(() => ({}))) as { password?: string };
  const expected = process.env.FAMILY_PASSWORD;
  if (!expected) return err("FAMILY_PASSWORD n'est pas configuré sur le serveur", 500);
  const a = Buffer.from(String(password ?? ""));
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    await new Promise((r) => setTimeout(r, 600));
    return err("Mot de passe incorrect", 401);
  }
  return setSession(NextResponse.json({ ok: true }), { fam: true });
}
