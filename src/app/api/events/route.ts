import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { err, requireMe } from "@/lib/session";

const Body = z.object({
  name: z.string().trim().min(1).max(60),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  forIds: z.array(z.string().min(1)).min(1).max(50),
});

export async function POST(req: Request) {
  const a = await requireMe();
  if ("res" in a) return a.res;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err("Événement invalide : nom, date et au moins une personne");
  const [e] = await db.insert(schema.events).values(parsed.data).returning({ id: schema.events.id });
  return NextResponse.json({ ok: true, id: e.id });
}
