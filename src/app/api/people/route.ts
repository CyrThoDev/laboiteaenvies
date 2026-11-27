import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { err, requireFamily } from "@/lib/session";

const Person = z.object({
  name: z.string().trim().min(1).max(40),
  birthday: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).default(""),
  sizes: z.string().trim().max(500).default(""),
});
const Body = z.object({ people: z.array(Person).min(1).max(30) });

/** Ajouter une ou plusieurs personnes (aussi utilisé pour créer la famille au départ). */
export async function POST(req: Request) {
  const a = await requireFamily();
  if ("res" in a) return a.res;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err("Informations invalides");
  await db.insert(schema.people).values(parsed.data.people);
  return NextResponse.json({ ok: true });
}
