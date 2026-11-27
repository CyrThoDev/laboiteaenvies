import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { err, requireMe } from "@/lib/session";

const Body = z.object({
  name: z.string().trim().min(1).max(40),
  birthday: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/),
  sizes: z.string().trim().max(500),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await requireMe();
  if ("res" in a) return a.res;
  const { id } = await params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err("Informations invalides");
  await db.update(schema.people).set(parsed.data).where(eq(schema.people.id, id));
  return NextResponse.json({ ok: true });
}
