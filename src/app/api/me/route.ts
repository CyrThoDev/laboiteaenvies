import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { err, requireFamily, setSession } from "@/lib/session";

const Body = z.object({ personId: z.string().min(1), pin: z.string().regex(/^\d{4,8}$/, "Le code doit faire 4 à 8 chiffres") });

/** Choisir qui je suis. Premier passage : le code saisi devient mon code personnel. */
export async function POST(req: Request) {
  const a = await requireFamily();
  if ("res" in a) return a.res;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err(parsed.error.issues[0]?.message ?? "Requête invalide");
  const { personId, pin } = parsed.data;
  const P = schema.people;
  const [p] = await db.select().from(P).where(eq(P.id, personId));
  if (!p) return err("Personne introuvable", 404);
  if (p.pinHash) {
    if (!(await bcrypt.compare(pin, p.pinHash))) {
      await new Promise((r) => setTimeout(r, 600));
      return err("Code incorrect", 403);
    }
  } else {
    await db.update(P).set({ pinHash: await bcrypt.hash(pin, 10) }).where(eq(P.id, p.id));
  }
  return setSession(NextResponse.json({ ok: true }), { fam: true, pid: p.id });
}

/** Changer de personne (garde la connexion familiale). */
export async function DELETE() {
  const a = await requireFamily();
  if ("res" in a) return a.res;
  return setSession(NextResponse.json({ ok: true }), { fam: true });
}
