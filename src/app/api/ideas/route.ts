import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { err, requireMe } from "@/lib/session";
import { IdeaBody } from "@/lib/schemas";

export async function POST(req: Request) {
  const a = await requireMe();
  if ("res" in a) return a.res;
  const parsed = IdeaBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err(parsed.error.issues[0]?.message ?? "Idée invalide");
  const { price, ...d } = parsed.data;
  const [target] = await db.select({ id: schema.people.id }).from(schema.people).where(eq(schema.people.id, d.forId));
  if (!target) return err("Personne introuvable", 404);
  await db.insert(schema.ideas).values({ ...d, priceCents: price == null ? null : Math.round(price * 100), byId: a.me });
  return NextResponse.json({ ok: true });
}
