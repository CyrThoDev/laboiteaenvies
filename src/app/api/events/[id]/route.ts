import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireMe } from "@/lib/session";

/** Supprime un événement créé à la main ; ses idées retournent dans la boîte. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await requireMe();
  if ("res" in a) return a.res;
  const { id } = await params;
  await db.transaction(async (tx) => {
    await tx.update(schema.ideas).set({ eventKey: "" }).where(eq(schema.ideas.eventKey, id));
    await tx.delete(schema.events).where(eq(schema.events.id, id));
  });
  return NextResponse.json({ ok: true });
}
