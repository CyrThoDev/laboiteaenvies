"use client";

import { useCallback, useEffect, useState } from "react";
import type { EventDTO, IdeaDTO, State } from "@/lib/types";
import { eventLabel, pd, today } from "@/lib/events";
import { Bow } from "./Bow";
import { Modal } from "./Modal";

type View = "idees" | "evenements" | "achats" | "famille";
const VIEWS: [View, string][] = [
  ["idees", "Idées"],
  ["evenements", "Événements"],
  ["achats", "Mes achats"],
  ["famille", "Famille"],
];

type ModalState =
  | { kind: "idea"; id?: string }
  | { kind: "person"; id?: string }
  | { kind: "event" }
  | { kind: "pin"; id: string }
  | { kind: "confirm"; title: string; text?: string; label: string; run: () => Promise<unknown> }
  | null;

const eur = (n?: number | null) =>
  n == null || isNaN(n) ? "" : n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 });
const team = (i: IdeaDTO) => [i.resById, ...i.parts].filter(Boolean) as string[];
const share = (i: IdeaDTO) => (i.price && team(i).length ? i.price / team(i).length : 0);
const daysTo = (s: string) => Math.round((pd(s).getTime() - today().getTime()) / 864e5);
const when = (s: string) => {
  const n = daysTo(s);
  return n === 0 ? "aujourd’hui" : n === 1 ? "demain" : n < 0 ? "passé" : `dans ${n} jours`;
};
const safeLink = (l: string) => (/^https?:\/\//i.test(l) ? l : null);
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

async function api(method: string, url: string, body?: unknown) {
  const r = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401) {
    window.location.href = "/login";
    throw new Error("Session expirée");
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? "Erreur, réessaie dans un instant.");
  return j;
}

export default function App() {
  const [st, setSt] = useState<State | null>(null);
  const [note, setNote] = useState("");
  const [view, setView] = useState<View>("idees");
  const [filt, setFilt] = useState("all");
  const [evSel, setEvSel] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [names, setNames] = useState("");

  const load = useCallback(async () => {
    try {
      setSt(await api("GET", "/api/state"));
    } catch (e) {
      setNote((e as Error).message);
    }
  }, []);

  // Rafraîchit toutes les 20 s et au retour sur l'onglet : chacun voit les réservations des autres.
  useEffect(() => {
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 20000);
    const f = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", f);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", f);
    };
  }, [load]);

  useEffect(() => {
    const route = () => {
      const h = location.hash.slice(1) as View;
      setView(VIEWS.some((v) => v[0] === h) ? h : "idees");
      setEvSel(null);
    };
    route();
    addEventListener("hashchange", route);
    return () => removeEventListener("hashchange", route);
  }, []);

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    setNote("");
    try {
      await fn();
    } catch (e) {
      setNote((e as Error).message);
    }
    await load();
    setBusy(null);
  };

  const me = st?.me ?? null;
  const people = st?.people ?? [];
  const ideas = st?.ideas ?? [];
  const events = st?.events ?? [];
  const nm = (id: string | null) => people.find((p) => p.id === id)?.name || "Quelqu’un";
  const sortedPeople = [...people].sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const close = () => setModal(null);
  const patch = (i: IdeaDTO, body: object, key = i.id) => run(key, () => api("PATCH", `/api/ideas/${i.id}`, body));

  /* ---------- Étiquette d'une idée ---------- */
  function Card(i: IdeaDTO) {
    const s = i.status;
    const mine = i.resById === me;
    const part = !!me && i.parts.includes(me);
    const tm = team(i);
    const evs = events.filter((e) => e.forIds.includes(i.forId));
    const act = (a: string, label: string, pri = false) => (
      <button
        key={a}
        type="button"
        className={`btn btn-sm ${pri ? "btn-pri" : ""}`}
        disabled={busy === i.id + a}
        onClick={() => patch(i, { action: a }, i.id + a)}
      >
        {label}
      </button>
    );
    const acts: React.ReactNode[] = [];
    if (!i.blind && s) {
      if (s === "libre") acts.push(act("res", "Je m’en occupe", true));
      if ((s === "reserve" || s === "achete") && !mine && !part) acts.push(act("join", "Je participe"));
      if (part) acts.push(act("leave", "Me retirer"));
      if (mine && s === "reserve") acts.push(act("buy", "Acheté", true), act("free", "Libérer"));
      if (mine && s === "achete") acts.push(act("give", "Offert", true), act("unbuy", "Pas encore acheté"));
    }
    if (i.byId === me) {
      acts.push(
        <button key="edit" type="button" className="btn btn-sm" onClick={() => setModal({ kind: "idea", id: i.id })}>
          Modifier
        </button>,
        <button
          key="del"
          type="button"
          className="btn btn-sm"
          onClick={() =>
            setModal({ kind: "confirm", title: `Supprimer « ${i.title} » ?`, label: "Supprimer", run: () => api("DELETE", `/api/ideas/${i.id}`) })
          }
        >
          Supprimer
        </button>,
      );
    }
    const label = { libre: "Libre", reserve: "Réservé", achete: "Acheté", offert: "Offert" };
    const link = safeLink(i.link);
    const known = !i.eventKey || evs.some((e) => e.id === i.eventKey);
    return (
      <article key={i.id} className="tag">
        <div className="tag-hole" />
        <div className="flex items-start gap-2.5 flex-wrap">
          <h3 className="text-xl mr-auto [overflow-wrap:anywhere]">{i.title}</h3>
          {i.price ? <span className="font-display text-[19px] whitespace-nowrap">{eur(i.price)}</span> : null}
        </div>
        <p className="meta">
          Pour <b>{i.forId === me ? "toi" : nm(i.forId)}</b> · idée de {i.byId === me ? "toi" : nm(i.byId)}
          {i.byId !== i.forId && !i.blind && (
            <>
              {" · "}
              <span className="text-xs font-extrabold" style={{ color: "var(--red2)" }}>
                surprise
              </span>
            </>
          )}
        </p>
        {i.note && <p className="my-2 text-[15px] whitespace-pre-line [overflow-wrap:anywhere]">{i.note}</p>}
        {link && (
          <a href={link} target="_blank" rel="noopener noreferrer" className="font-extrabold text-[15px]" style={{ color: "var(--red2)" }}>
            Voir le lien
          </a>
        )}
        <div className="mt-2.5">
          {i.blind || !s ? (
            <span className="pill pill-own">Dans ta liste</span>
          ) : (
            <span className={`pill pill-${s}`}>
              {label[s]}
              {i.resById ? ` · ${nm(i.resById)}` : ""}
              {i.parts.length ? ` + ${i.parts.length}` : ""}
            </span>
          )}
        </div>
        {!i.blind && tm.length > 1 && i.price ? (
          <p className="meta">
            Cadeau commun : {tm.length} participants, {eur(share(i))} chacun
          </p>
        ) : null}
        {s !== "offert" ? (
          <select
            className="select w-full mt-2.5"
            aria-label="Événement"
            value={i.eventKey}
            onChange={(e) => patch(i, { action: "event", eventKey: e.target.value })}
          >
            <option value="">Pas encore d’événement</option>
            {!known && <option value={i.eventKey}>{eventLabel(i.eventKey, events)}</option>}
            {evs.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        ) : null}
        {acts.length > 0 && <div className="flex gap-2 flex-wrap mt-3">{acts}</div>}
      </article>
    );
  }
  const Grid = (list: IdeaDTO[], empty: string) =>
    list.length ? (
      <div className="grid gap-[18px] [grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))]">{list.map(Card)}</div>
    ) : (
      <p className="empty">{empty}</p>
    );

  /* ---------- Vues ---------- */
  function Idees() {
    const p = people.find((x) => x.id === filt);
    const list = ideas.filter((i) => i.status !== "offert" && (filt === "all" || i.forId === filt));
    const chip = (id: string, l: string) => (
      <button
        key={id}
        type="button"
        className="btn flex-none"
        style={filt === id ? { background: "var(--ink)", color: "var(--bg)", borderColor: "var(--ink)" } : undefined}
        onClick={() => setFilt(id)}
      >
        {l}
      </button>
    );
    return (
      <>
        <Bar title="Les idées">
          <button className="btn btn-pri" onClick={() => setModal({ kind: "idea" })}>
            Nouvelle idée
          </button>
        </Bar>
        <div className="flex gap-2 overflow-x-auto pb-1.5 mb-[18px]">
          {chip("all", "Tout le monde")}
          {sortedPeople.map((x) => chip(x.id, x.id === me ? `${x.name} (moi)` : x.name))}
        </div>
        {p?.sizes && (
          <p className="info">
            Tailles de {p.name} : {p.sizes}
          </p>
        )}
        {filt === me && <p className="info">Ta liste d’envies. Les surprises que les autres te préparent restent cachées.</p>}
        {Grid(list, `Aucune idée${p ? " pour " + p.name : ""} pour l’instant. Note-les dès qu’elles viennent, même en juillet.`)}
      </>
    );
  }

  function Evenements() {
    const sel = evSel ? events.find((e) => e.id === evSel) : null;
    if (sel) return EventDetail(sel);
    return (
      <>
        <Bar title="Événements">
          <button className="btn btn-pri" onClick={() => setModal({ kind: "event" })}>
            Autre événement
          </button>
        </Bar>
        <p className="info">Noël et les anniversaires s’ajoutent tout seuls, d’après les dates de naissance renseignées dans Famille.</p>
        <div className="grid gap-3">
          {events.map((e) => {
            const d = pd(e.date);
            const its = ideas.filter((i) => i.eventKey === e.id);
            const taken = its.filter((i) => !i.blind && i.status && i.status !== "libre").length;
            return (
              <button
                key={e.id}
                type="button"
                className="panel flex gap-4 items-center text-left p-3 px-4 w-full cursor-pointer"
                onClick={() => {
                  setEvSel(e.id);
                  scrollTo(0, 0);
                }}
              >
                <span className={`day day-${e.kind}`}>
                  <b className="block text-[28px] leading-none">{d.getDate()}</b>
                  <small className="text-[13px]">{d.toLocaleDateString("fr-FR", { month: "short" })}</small>
                </span>
                <span>
                  <span className="block font-display text-[21px]">
                    {e.name}
                    {e.age ? <small className="meta"> ({e.age} ans)</small> : null}
                  </span>
                  <span className="meta">
                    {when(e.date)} · {e.forIds.length} {e.forIds.length > 1 ? "personnes" : "personne"}
                  </span>
                </span>
                <span className="ml-auto flex-none text-right text-sm max-sm:hidden" style={{ color: "var(--mut)" }}>
                  <b className="block font-display text-[22px]" style={{ color: "var(--ink)" }}>
                    {taken}/{its.length}
                  </b>
                  idées prises
                </span>
              </button>
            );
          })}
        </div>
      </>
    );
  }

  function EventDetail(e: EventDTO) {
    const its = ideas.filter((i) => i.eventKey === e.id);
    const vis = its.filter((i) => !i.blind);
    const tot = vis.reduce((s, i) => s + (i.price ?? 0), 0);
    const mineSum = vis.filter((i) => me && team(i).includes(me)).reduce((s, i) => s + share(i), 0);
    const free = vis.filter((i) => i.status === "libre").length;
    const rec = [...e.forIds].sort((a, b) => Number(a === me) - Number(b === me) || nm(a).localeCompare(nm(b), "fr"));
    return (
      <>
        <button type="button" className="btn-lnk mb-2" onClick={() => setEvSel(null)}>
          ← Tous les événements
        </button>
        <Bar title={e.name}>
          {e.kind === "autre" && (
            <button
              className="btn"
              onClick={() =>
                setModal({
                  kind: "confirm",
                  title: "Supprimer cet événement ?",
                  text: "Les idées restent dans la boîte.",
                  label: "Supprimer",
                  run: async () => {
                    await api("DELETE", `/api/events/${e.id}`);
                    setEvSel(null);
                  },
                })
              }
            >
              Supprimer l’événement
            </button>
          )}
        </Bar>
        <p className="info">
          {pd(e.date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}, {when(e.date)}
        </p>
        <Sum items={[["Budget prévu", eur(tot) || "0 €"], ["Ta part", eur(mineSum) || "0 €"], ["Idées encore libres", String(free)]]} />
        {rec.map((pid) => {
          const l = its.filter((i) => i.forId === pid);
          const pool = ideas.filter((i) => i.forId === pid && !i.eventKey && i.status !== "offert");
          return (
            <section key={pid}>
              <h3 className="mt-7 mb-3 text-2xl flex gap-2.5 items-baseline flex-wrap">
                {pid === me ? "Pour toi" : `Pour ${nm(pid)}`}
                <small className="meta">
                  {l.length} idée{l.length > 1 ? "s" : ""}
                </small>
              </h3>
              {pid === me && <p className="info">Tu vois ta liste, pas ce que les autres ont réservé ni leurs surprises.</p>}
              {Grid(l, "Rien de prévu pour l’instant.")}
              {pool.length > 0 && (
                <div className="mt-3.5 rounded-2xl px-4 py-1.5" style={{ background: "var(--card)", border: "1.5px dashed var(--kraft2)" }}>
                  <h4 className="mt-2.5 mb-0.5 text-[15px]">Piocher dans les idées</h4>
                  {pool.map((i) => (
                    <div key={i.id} className="flex items-center gap-2.5 py-2" style={{ borderTop: "1px solid var(--line)" }}>
                      <span className="mr-auto">
                        {i.title}
                        {i.price ? ` · ${eur(i.price)}` : ""}
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={busy === i.id + "add"}
                        onClick={() => patch(i, { action: "event", eventKey: e.id }, i.id + "add")}
                      >
                        Ajouter
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </>
    );
  }

  function Achats() {
    const mine = ideas.filter((i) => !i.blind && me && team(i).includes(me));
    const todo = mine.filter((i) => i.status === "reserve");
    const done = mine.filter((i) => i.status === "achete");
    const tot = [...todo, ...done].reduce((s, i) => s + share(i), 0);
    return (
      <>
        <Bar title="Mes achats" />
        <Sum items={[["À acheter", String(todo.length)], ["Achetés, à offrir", String(done.length)], ["Ma part à dépenser", eur(tot) || "0 €"]]} />
        <h3 className="mt-7 mb-3 text-2xl">À acheter</h3>
        {Grid(todo, "Rien à acheter. Pioche une idée dans la boîte !")}
        <h3 className="mt-7 mb-3 text-2xl">Achetés, à offrir</h3>
        {Grid(done, "Aucun cadeau en attente d’être offert.")}
      </>
    );
  }

  function Famille() {
    return (
      <>
        <Bar title="Famille">
          <button className="btn btn-pri" onClick={() => setModal({ kind: "person" })}>
            Ajouter quelqu’un
          </button>
        </Bar>
        <p className="info">Les profils des enfants sont tenus par les parents : tailles, pointures, envies du moment.</p>
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr))]">
          {sortedPeople.map((p) => {
            const past = ideas
              .filter((i) => i.forId === p.id && i.status === "offert")
              .sort((a, b) => (b.offeredAt ?? "").localeCompare(a.offeredAt ?? ""));
            return (
              <div key={p.id} className="panel p-[18px]">
                <div className="flex gap-2.5 items-center">
                  <h3 className="text-[22px] mr-auto">{p.name}</h3>
                  {p.id === me && <span className="pill pill-own">moi</span>}
                </div>
                <p className="meta">
                  {p.birthday
                    ? "Né·e le " + pd(p.birthday).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })
                    : "Date de naissance non renseignée"}
                </p>
                {p.sizes && <p className="my-2 text-[15px] whitespace-pre-line">{p.sizes}</p>}
                {past.length > 0 && (
                  <>
                    <p className="meta mt-2.5">
                      <b>Déjà offert</b>
                    </p>
                    <ul className="m-0 pl-[18px] text-sm list-disc" style={{ color: "var(--mut)" }}>
                      {past.slice(0, 8).map((i) => (
                        <li key={i.id}>
                          {i.title}
                          {i.offeredAt ? ` (${i.offeredAt.slice(0, 4)})` : ""}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {me && (
                  <div className="mt-3">
                    <button className="btn btn-sm" onClick={() => setModal({ kind: "person", id: p.id })}>
                      Modifier
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-10 text-center">
          <button
            type="button"
            className="btn-lnk"
            onClick={async () => {
              await api("POST", "/api/logout");
              window.location.href = "/login";
            }}
          >
            Se déconnecter de la Boîte à Envies sur cet appareil
          </button>
        </p>
      </>
    );
  }

  function Start() {
    return (
      <div className="max-w-[560px] mx-auto grid gap-3.5">
        <h2 className="text-[34px]">Bienvenue dans la Boîte à Envies</h2>
        <p className="m-0">Pour commencer, ajoute les membres de la famille. Chacun choisira ensuite qui il est.</p>
        <label className="field">
          Prénoms, séparés par des virgules
          <input className="input" value={names} onChange={(e) => setNames(e.target.value)} placeholder="Par exemple : Cyrielle, Julien, Léa, Emma" />
        </label>
        <div>
          <button
            className="btn btn-pri"
            disabled={busy === "fam"}
            onClick={() => {
              const list = names
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
                .slice(0, 30)
                .map((name) => ({ name: name.slice(0, 40) }));
              if (list.length) run("fam", () => api("POST", "/api/people", { people: list }));
            }}
          >
            Créer la famille
          </button>
        </div>
      </div>
    );
  }

  function Pick() {
    return (
      <div className="max-w-[560px] mx-auto grid gap-3.5">
        <h2 className="text-[34px]">Qui es-tu ?</h2>
        <p className="m-0">Chacun a son code personnel : c’est ce qui garde les surprises secrètes.</p>
        <div className="flex gap-2.5 flex-wrap">
          {sortedPeople.map((p) => (
            <button key={p.id} className="btn" onClick={() => setModal({ kind: "pin", id: p.id })}>
              {p.name}
            </button>
          ))}
        </div>
        <button className="btn-lnk justify-self-start" onClick={() => setModal({ kind: "person" })}>
          Je ne suis pas dans la liste
        </button>
      </div>
    );
  }

  /* ---------- Formulaires ---------- */
  function modals() {
    if (!modal) return null;
    if (modal.kind === "confirm")
      return (
        <Modal title={modal.title} label={modal.label} onClose={close} onSubmit={async () => { await modal.run(); await load(); }}>
          {modal.text && <p className="meta">{modal.text}</p>}
        </Modal>
      );
    if (modal.kind === "pin") {
      const p = people.find((x) => x.id === modal.id);
      if (!p) return null;
      return (
        <Modal
          title={p.hasPin ? `Bonjour ${p.name}` : `Ton code, ${p.name}`}
          label="Valider"
          onClose={close}
          onSubmit={async (fd) => {
            await api("POST", "/api/me", { personId: p.id, pin: str(fd, "pin") });
            await load();
          }}
        >
          <label className="field">
            {p.hasPin ? "Ton code personnel" : "Choisis un code de 4 à 8 chiffres"}
            <input className="input" name="pin" type="password" inputMode="numeric" pattern="\d{4,8}" required autoFocus autoComplete="off" />
          </label>
          {!p.hasPin && <p className="meta">Tu le retaperas sur tes autres appareils. Ne le donne à personne !</p>}
        </Modal>
      );
    }
    if (modal.kind === "person") {
      const p = modal.id ? people.find((x) => x.id === modal.id) : undefined;
      return (
        <Modal
          title={p ? p.name : "Ajouter quelqu’un"}
          onClose={close}
          onSubmit={async (fd) => {
            const d = { name: str(fd, "name"), birthday: str(fd, "birthday"), sizes: str(fd, "sizes") };
            if (p) await api("PATCH", `/api/people/${p.id}`, d);
            else await api("POST", "/api/people", { people: [d] });
            await load();
          }}
        >
          <label className="field">
            Prénom
            <input className="input" name="name" required maxLength={40} defaultValue={p?.name} />
          </label>
          <label className="field">
            Date de naissance
            <input className="input" name="birthday" type="date" defaultValue={p?.birthday} />
          </label>
          <label className="field">
            Tailles, pointures, goûts
            <textarea className="input" name="sizes" rows={3} maxLength={500} defaultValue={p?.sizes} placeholder="Pointure 32, taille 8 ans, adore le violet" />
          </label>
        </Modal>
      );
    }
    if (modal.kind === "event")
      return (
        <Modal
          title="Autre événement"
          label="Créer"
          onClose={close}
          onSubmit={async (fd) => {
            const forIds = fd.getAll("forIds").map(String);
            if (!forIds.length) throw new Error("Coche au moins une personne.");
            const r = await api("POST", "/api/events", { name: str(fd, "name"), date: str(fd, "date"), forIds });
            await load();
            setEvSel(r.id);
          }}
        >
          <label className="field">
            Nom
            <input className="input" name="name" required maxLength={60} placeholder="Fête des mères, crémaillère…" />
          </label>
          <label className="field">
            Date
            <input className="input" name="date" type="date" required />
          </label>
          <fieldset className="border-0 p-0 m-0">
            <legend className="font-extrabold text-sm mb-1.5">Pour qui ?</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {sortedPeople.map((p) => (
                <label key={p.id} className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" name="forIds" value={p.id} className="w-[22px] h-[22px]" />
                  {p.name}
                </label>
              ))}
            </div>
          </fieldset>
        </Modal>
      );
    return st ? <IdeaForm id={modal.id} st={st} filt={filt} onClose={close} load={load} /> : null;
  }

  /* ---------- Mise en page ---------- */
  let body: React.ReactNode;
  if (!st) body = <p className="empty">Chargement…</p>;
  else if (!people.length) body = Start();
  else if (!me) body = Pick();
  else body = { idees: Idees, evenements: Evenements, achats: Achats, famille: Famille }[view]();

  return (
    <>
      <header className="bg-berry text-white pt-5 relative overflow-hidden">
        <div className="wrap flex items-center gap-3 flex-wrap relative">
          <Bow className="absolute right-[190px] -top-3.5 w-[150px] h-[110px] pointer-events-none max-sm:hidden" />
          <h1 className="text-[clamp(30px,5vw,44px)] m-0">La Boîte à Envies</h1>
          {me && (
            <button className="btn btn-ghost ml-auto relative" disabled={busy === "sw"} onClick={() => run("sw", () => api("DELETE", "/api/me"))}>
              {nm(me)} · changer
            </button>
          )}
          <p className="m-0 opacity-85 text-[15px] basis-full">Les idées de cadeaux de toute l’année, et qui offre quoi.</p>
        </div>
        {me && (
          <nav className="wrap flex gap-1 mt-4 overflow-x-auto">
            {VIEWS.map(([v, l]) => (
              <a
                key={v}
                href={`#${v}`}
                className="flex-none px-[18px] py-3 rounded-t-[14px] font-extrabold no-underline"
                style={view === v ? { background: "var(--bg)", color: "var(--red2)" } : { color: "#fff", opacity: 0.85 }}
              >
                {l}
              </a>
            ))}
          </nav>
        )}
        {!me && <div className="h-5" />}
      </header>
      {note && (
        <div className="wrap mt-3.5">
          <p className="m-0 rounded-xl px-3.5 py-2.5 font-semibold text-[15px]" style={{ background: "var(--kraft)" }} role="status">
            {note}
          </p>
        </div>
      )}
      <main className="wrap pt-[26px] pb-[70px]">{body}</main>
      {modals()}
    </>
  );
}

type IdeaFormProps = { id?: string; st: State; filt: string; onClose: () => void; load: () => Promise<void> };

function IdeaForm({ id, st, filt, onClose, load }: IdeaFormProps) {
const { me, people, ideas } = st;
const nm = (pid: string) => people.find((p) => p.id === pid)?.name || "Quelqu’un";
const sortedPeople = [...people].sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const i = id ? ideas.find((x) => x.id === id) : undefined;
  const [forId, setForId] = useState(i?.forId ?? (people.some((p) => p.id === filt) ? filt : me ?? ""));
  return (
    <Modal
      title={i ? "Modifier l’idée" : "Nouvelle idée"}
      onClose={onClose}
      onSubmit={async (fd) => {
        const price = str(fd, "price");
        const idea = { title: str(fd, "title"), forId, price: price ? Number(price.replace(",", ".")) : null, link: str(fd, "link"), note: str(fd, "note") };
        if (i) await api("PATCH", `/api/ideas/${i.id}`, { action: "edit", idea });
        else await api("POST", "/api/ideas", idea);
        await load();
      }}
    >
      <label className="field">
        L’idée
        <input className="input" name="title" required maxLength={140} defaultValue={i?.title} placeholder="Un livre, un jeu, une sortie…" />
      </label>
      <label className="field">
        Pour qui ?
        <select className="select min-h-11" value={forId} onChange={(e) => setForId(e.target.value)}>
          {sortedPeople.map((p) => (
            <option key={p.id} value={p.id}>
              {p.id === me ? "Moi" : p.name}
            </option>
          ))}
        </select>
      </label>
      <p className="meta m-0">{forId === me ? "Tu verras cette idée, mais pas qui la réserve." : `Surprise : ${nm(forId)} ne verra pas cette idée.`}</p>
      <label className="field">
        Prix indicatif (€)
        <input className="input" name="price" type="number" min="0" step="0.01" inputMode="decimal" defaultValue={i?.price ?? ""} />
      </label>
      <label className="field">
        Lien
        <input className="input" name="link" type="url" placeholder="https://…" defaultValue={i?.link} />
      </label>
      <label className="field">
        Précisions
        <textarea className="input" name="note" rows={3} maxLength={1000} defaultValue={i?.note} placeholder="Taille, couleur, modèle, où l’acheter…" />
      </label>
    </Modal>
  );
}

function Bar({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 flex-wrap mb-4">
      <h2 className="text-[clamp(26px,4vw,34px)] mr-auto m-0">{title}</h2>
      {children}
    </div>
  );
}

function Sum({ items }: { items: [string, string][] }) {
  return (
    <div className="panel flex gap-7 flex-wrap px-5 py-3.5 mt-1 mb-2">
      {items.map(([k, v]) => (
        <div key={k}>
          <span className="text-sm" style={{ color: "var(--mut)" }}>
            {k}
          </span>
          <b className="block font-display text-[28px]">{v}</b>
        </div>
      ))}
    </div>
  );
}
