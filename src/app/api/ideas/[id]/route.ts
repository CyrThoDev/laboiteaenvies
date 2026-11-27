import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { err, requireMe } from "@/lib/session";
import { iso, today } from "@/lib/events";
import { IdeaBody } from "@/lib/schemas";

type Ctx = { params: Promise<{ id: string }> };
type IdeaUpdate = Partial<typeof schema.ideas.$inferInsert>;

const Action = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["res", "join", "leave", "buy", "unbuy", "free", "give"]) }),
  z.object({ action: z.literal("event"), eventKey: z.string().max(200) }),
  z.object({ action: z.literal("edit"), idea: IdeaBody }),
]);

export async function PATCH(req: Request, { params }: Ctx) {
  const a = await requireMe();
  if ("res" in a) return a.res;
  const me = a.me;
  const { id } = await params;
  const parsed = Action.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err("Action invalide");
  const body = parsed.data;
  const I = schema.ideas;

  const [i] = await db.select().from(I).where(eq(I.id, id));
  // Une surprise qui m'est destinée « n'existe pas » pour moi.
  if (!i || (i.forId === me && i.byId !== me && i.status !== "offert")) return err("Idée introuvable", 404);
  const mineList = i.forId === me;
  const iReserved = i.resById === me;
  let data: IdeaUpdate | null = null;

  switch (body.action) {
    case "res":
      if (!mineList && i.status === "libre") data = { status: "reserve", resById: me };
      break;
    case "join":
      if (!mineList && (i.status === "reserve" || i.status === "achete") && !iReserved && !i.parts.includes(me))
        data = { parts: [...i.parts, me] };
      break;
    case "leave":
      if (i.parts.includes(me)) data = { parts: i.parts.filter((x) => x !== me) };
      break;
    case "buy":
      if (iReserved && i.status === "reserve") data = { status: "achete" };
      break;
    case "unbuy":
      if (iReserved && i.status === "achete") data = { status: "reserve" };
      break;
    case "give":
      if (iReserved && i.status === "achete") data = { status: "offert", offeredAt: iso(today()) };
      break;
    case "free":
      if (iReserved && i.status === "reserve")
        data = i.parts.length ? { resById: i.parts[0], parts: i.parts.slice(1) } : { status: "libre", resById: null };
      break;
    case "event":
      if (i.status !== "offert") data = { eventKey: body.eventKey };
      break;
    case "edit": {
      if (i.byId !== me) return err("Seul l'auteur de l'idée peut la modifier", 403);
      const { price, ...d } = body.idea;
      data = { ...d, priceCents: price == null ? null : Math.round(price * 100) };
      break;
    }
  }
  if (!data) return err("Cette action n'est plus possible : quelqu'un a peut-être été plus rapide.", 409);

  // Verrou optimiste : on n'écrit que si le statut n'a pas bougé depuis la lecture.
  const done = await db
    .update(I)
    .set(data)
    .where(and(eq(I.id, id), eq(I.status, i.status)))
    .returning({ id: I.id });
  if (!done.length) return err("Quelqu'un vient de modifier cette idée, réessaie.", 409);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const a = await requireMe();
  if ("res" in a) return a.res;
  const { id } = await params;
  const I = schema.ideas;
  const done = await db.delete(I).where(and(eq(I.id, id), eq(I.byId, a.me))).returning({ id: I.id });
  if (!done.length) return err("Seul l'auteur de l'idée peut la supprimer", 403);
  return NextResponse.json({ ok: true });
}
