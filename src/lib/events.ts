import type { EventDTO, PersonDTO } from "./types";

export const pd = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const today = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

/** Noël et anniversaires calculés à la volée, plus les événements créés à la main. */
export function buildEvents(people: PersonDTO[], custom: { id: string; name: string; date: string; forIds: string[] }[]): EventDTO[] {
  const t = today();
  const y = t.getFullYear();
  const out: EventDTO[] = [];
  const ny = t > new Date(y, 11, 26) ? y + 1 : y;
  out.push({ id: `noel-${ny}`, name: `Noël ${ny}`, date: `${ny}-12-25`, forIds: people.map((p) => p.id), kind: "noel" });
  for (const p of people) {
    if (!p.birthday) continue;
    const b = pd(p.birthday);
    let d = new Date(y, b.getMonth(), b.getDate());
    if (d < t) d = new Date(y + 1, b.getMonth(), b.getDate());
    const age = d.getFullYear() - b.getFullYear();
    out.push({
      id: `anniv-${p.id}-${d.getFullYear()}`,
      name: `Anniversaire de ${p.name}`,
      date: iso(d),
      forIds: [p.id],
      kind: "anniv",
      age: age > 0 && age < 120 ? age : null,
    });
  }
  const limit = new Date(t.getTime() - 3 * 864e5);
  for (const e of custom) if (pd(e.date) >= limit) out.push({ ...e, kind: "autre" });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export function eventLabel(key: string, events: EventDTO[]) {
  if (!key) return "";
  const e = events.find((x) => x.id === key);
  if (e) return e.name;
  const n = key.match(/^noel-(\d+)/);
  if (n) return `Noël ${n[1]}`;
  const a = key.match(/^anniv-.+-(\d+)$/);
  return a ? `Anniversaire ${a[1]}` : "Événement passé";
}
