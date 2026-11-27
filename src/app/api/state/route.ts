import { NextResponse } from "next/server";
import { and, asc, desc, eq, ne, not } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireFamily } from "@/lib/session";
import { buildEvents } from "@/lib/events";
import type { IdeaDTO, PersonDTO, State } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const a = await requireFamily();
  if ("res" in a) return a.res;
  const { people: P, ideas: I, events: E } = schema;

  const peopleRows = await db.select().from(P).orderBy(asc(P.name));
  const people: PersonDTO[] = peopleRows.map((p) => ({ id: p.id, name: p.name, birthday: p.birthday, sizes: p.sizes, hasPin: !!p.pinHash }));
  const me = a.s.pid && people.some((p) => p.id === a.s.pid) ? a.s.pid : null;

  let ideas: IdeaDTO[] = [];
  if (me) {
    // Règle centrale : les surprises préparées pour moi ne quittent jamais le serveur.
    const rows = await db
      .select()
      .from(I)
      .where(not(and(eq(I.forId, me), ne(I.byId, me), ne(I.status, "offert"))!))
      .orderBy(desc(I.createdAt));
    ideas = rows.map((i) => {
      const blind = i.forId === me && i.status !== "offert";
      return {
        id: i.id,
        title: i.title,
        link: i.link,
        note: i.note,
        price: i.priceCents == null ? null : i.priceCents / 100,
        forId: i.forId,
        byId: i.byId,
        eventKey: i.eventKey,
        createdAt: i.createdAt.toISOString(),
        blind,
        // Sur ma propre liste, je ne sais pas qui a réservé quoi.
        status: blind ? null : i.status,
        resById: blind ? null : i.resById,
        parts: blind ? [] : i.parts,
        offeredAt: i.offeredAt,
      };
    });
  }
  const custom = await db.select().from(E);
  const state: State = { me, people, ideas, events: buildEvents(people, custom) };
  return NextResponse.json(state, { headers: { "Cache-Control": "no-store" } });
}
