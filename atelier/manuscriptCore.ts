import type { Book, Meeting } from "./model";
import {
  accepts,
  leaf,
  page,
  type Kind,
  type Manuscript,
  type Page,
  type Role,
} from "./manuscriptModel";
import { type Incident, type World } from "./worldModel";
import { period } from "./plotsCore";
import { visibleEvents, valid } from "./society";
import { publicLine, speech, nameOf } from "./round";

export function appendPage(m: Manuscript, kind: Kind, parent = "", title = "") {
  const p = page(kind, parent, title || "Sans titre");
  m.pages.push(p);
  return p;
}
export function outline(m: Manuscript, parent = ""): Page[] {
  const children = new Map<string, Page[]>();
  for (const p of m.pages) {
    if (!children.has(p.parent)) children.set(p.parent, []);
    children.get(p.parent)!.push(p);
  }
  const walk = (id: string): Page[] =>
    (children.get(id) || []).flatMap((p) => [p, ...walk(p.id)]);
  return walk(parent);
}
export const sequence = (m: Manuscript) => outline(m).filter(leaf);
export function ancestors(m: Manuscript, p: Page) {
  const result: Page[] = [];
  let q = m.pages.find((x) => x.id === p.parent);
  while (q) {
    result.unshift(q);
    const next: string = q.parent;
    q = m.pages.find((x) => x.id === next);
  }
  return result;
}
export function duplicate(m: Manuscript, id: string) {
  const src = m.pages.find((x) => x.id === id);
  if (!src) return;
  const ids = new Map<string, string>();
  for (const old of [src, ...outline(m, id)]) {
    const copy = structuredClone(old);
    copy.id = crypto.randomUUID();
    ids.set(old.id, copy.id);
    copy.parent = ids.get(old.parent) || old.parent;
    if (old === src) copy.title += " · Copie";
    m.pages.push(copy);
  }
  return m.pages.find((x) => x.id === ids.get(id));
}
export function dropPage(m: Manuscript, id: string) {
  const ids = new Set([id, ...outline(m, id).map((x) => x.id)]);
  m.pages = m.pages.filter((x) => !ids.has(x.id));
  m.pending = m.pending.filter((k) => !ids.has(k));
}
export function relocate(m: Manuscript, id: string, parent: string, dir = 0) {
  const i = m.pages.findIndex((p) => p.id === id),
    p = m.pages[i];
  const dest = m.pages.find((x) => x.id === parent);
  if (!p || (parent && !dest) || !accepts(dest, p.kind)) return;
  if (dir) {
    const sib = m.pages.filter((x) => x.parent === p.parent);
    const j = m.pages.indexOf(sib[sib.indexOf(p) + dir]);
    if (j < 0) return;
    [m.pages[i], m.pages[j]] = [m.pages[j], p];
  } else {
    m.pages.splice(i, 1);
    p.parent = parent;
    m.pages.push(p);
  }
}
export const lines = (s: string) =>
  s
    .split("\n")
    .map((t) => t.trim())
    .filter(Boolean);
export const words = (s: string) =>
  s.match(/[\p{L}\d]+(?:[’'-][\p{L}\d]+)*/gu)?.length || 0;
export const joinText = (...texts: string[]) =>
  texts.filter((s) => s.trim()).join("\n\n");
export const earlier = (m: Manuscript, p: Page) => {
  const a = sequence(m);
  return a.slice(
    0,
    Math.max(
      0,
      a.findIndex((x) => x.id === p.id),
    ),
  );
};
export const readerFacts = (m: Manuscript, p: Page) => [
  ...new Set(earlier(m, p).flatMap((x) => lines(x.reveals))),
];
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
export function checks(b: Book, p: Page) {
  const m = b.manuscript,
    known = new Set(readerFacts(m, p).map(norm)),
    now = lines(p.reveals).map(norm);
  const warnings: string[] = [];
  for (const item of lines(p.needs))
    if (!known.has(norm(item)))
      warnings.push("Prérequis absent du récit précédent · " + item);
  const body = norm(p.text);
  for (const item of lines(p.hidden))
    if (body.includes(norm(item))) warnings.push("À garder secret · " + item);
  const all = sequence(m);
  for (const later of all.slice(all.findIndex((x) => x.id === p.id) + 1))
    for (const item of lines(later.reveals))
      if (
        !known.has(norm(item)) &&
        !now.includes(norm(item)) &&
        body.includes(norm(item))
      )
        warnings.push(
          "Révélation prévue dans « " + later.title + " » · " + item,
        );
  const w = b.worlds.find((x) => x.path === p.path);
  const track = b.tracks.find((x) => x.id === (p.path || "main"));
  const date = p.at;
  for (const role of p.cast) {
    const c = b.cards.find((x) => x.id === role.who);
    const child = w?.log.find(
      (e) => e.affair?.child?.who === role.who && valid(e),
    );
    if (!c && !child) warnings.push("Fiche absente · " + role.name);
    if (date === undefined) continue;
    for (const event of b.timeline)
      if ((event.at ?? event.period) > date || event.witnesses?.length) {
        const witness = event.witnesses?.find(
          (x) => x.who === role.who && x.learned > date,
        );
        if (
          witness &&
          witness.text.trim().length > 8 &&
          body.includes(norm(witness.text))
        )
          warnings.push(
            "Témoignage futur · " + role.name + " · " + witness.learned,
          );
      }
    const dead = w?.log.find(
      (e) => e.actor === role.who && e.act === "Décès" && valid(e),
    );
    if (
      (child && date < child.at) ||
      (dead && date > dead.at) ||
      (b.clock === "Chapitre" &&
        c &&
        ((c.since ?? 0) > date || (c.until || Infinity) < date))
    )
      warnings.push("Présence à vérifier · " + role.name);
    for (const memory of c?.identity.memories || [])
      if (
        (memory.learned ?? -Infinity) > date &&
        memory.text.trim().length > 8 &&
        body.includes(norm(memory.text))
      )
        warnings.push("Souvenir futur · " + role.name + " · " + memory.learned);
    for (const r of track?.rows || [])
      if (
        r.who === role.who &&
        r.status === "Retenu" &&
        r.at > date &&
        r.text.trim().length > 12 &&
        body.includes(norm(r.text))
      )
        warnings.push(
          "Souvenir acquis plus tard · " + role.name + " · " + r.at,
        );
  }
  return [...new Set(warnings)];
}
export function snapshotText(p: Page, label: string) {
  p.versions.push({ time: Date.now(), label, text: p.text });
}
export function applyText(p: Page, text: string, label: string) {
  if (p.text === text) return;
  if (p.text) snapshotText(p, label);
  p.text = text;
  p.summary = "";
  p.status = "En rédaction";
}
export function prepareRun(
  m: Manuscript,
  scope: Manuscript["batch"],
  p: Page,
  interval: number,
) {
  m.batch = scope;
  m.checkpoint = interval;
  const root = [...ancestors(m, p), p].find(
    (x) => x.kind.toLowerCase() === scope,
  );
  const items =
    scope === "scène"
      ? [p]
      : scope === "roman"
        ? outline(m)
        : root
          ? outline(m, root.id)
          : [];
  m.pending = items
    .filter((x) => leaf(x) && x.status !== "Validée" && !x.draft)
    .map((x) => x.id);
}
export function storeDraft(m: Manuscript, id: string, draft: string) {
  const p = m.pages.find((x) => x.id === id);
  m.pending = m.pending.filter((k) => k !== id);
  if (!p || p.status === "Validée" || p.draft || !draft.trim()) return;
  if (p.text.trim()) p.draft = draft;
  else {
    p.text = draft;
    p.status = "Brouillon";
    p.summary = lines(draft).slice(0, 2).join(" ").slice(0, 400);
  }
}
export const role = (who: string, name: string): Role => ({
  who,
  name,
  goal: "",
  privateGoal: "",
  state: "",
  emotion: "Calme",
});
export function roster(b: Book, w?: World) {
  const people = new Map<string, string>();
  for (const c of b.cards)
    if (c.agent || c.kind === "Personnage") people.set(c.id, c.name);
  for (const c of w?.society.lives || []) people.set(c.who, c.name);
  for (const e of w?.log || [])
    if (e.affair?.child && valid(e))
      people.set(e.affair.child.who, e.affair.child.name);
  return people;
}
export function stageMeeting(p: Page, m: Meeting) {
  p.path = m.frame?.path || "main";
  p.at = m.frame?.at ?? (m.period || undefined);
  p.tick = m.frame?.tick;
  p.title = m.title;
  p.place = m.place;
  p.hour = m.moment;
  p.ambiance = m.tone;
  p.goal = m.topic;
  p.origin = m.id;
  p.source = "Table ronde · " + m.title;
  p.cast = m.seats.map((s) => ({
    ...role(s.who, s.name),
    privateGoal: s.goal,
  }));
  p.pov = p.cast[0]?.who || "";
}
export function sourceEvents(w: World) {
  return visibleEvents(w, w.tick, "Publique", "").filter(
    (e) =>
      e.kind !== "Auteur" &&
      (e.act !== "Bilan" || (e.result === "Réussite" && e.scars?.length)) &&
      e.saga?.stage !== "Occasion",
  );
}
export function stageEvent(
  p: Page,
  w: World,
  e: Incident,
  people: Map<string, string>,
) {
  if (e.private) return;
  const owner = people.get(e.actor);
  p.title =
    e.act +
    (owner ? " · " + owner : "") +
    " · an " +
    (1 + Math.floor(e.tick / period(w)));
  p.goal = e.what;
  p.ending = e.result;
  p.path = w.path;
  p.origin = e.id;
  p.at = e.at;
  p.tick = e.tick;
  p.place = w.places.find((x) => x.id === e.place)?.name || "";
  p.source = [e.kind + " · " + e.at, e.what, e.why, e.result]
    .filter(Boolean)
    .join("\n");
  p.threads = (e.saga?.plots || [])
    .map(
      (id) =>
        w.log.find((x) => !x.private && x.tick <= e.tick && x.plot?.id === id)
          ?.what || "",
    )
    .filter(Boolean)
    .join("\n");
  p.cast = Array.from(
    new Set([
      e.actor,
      e.target,
      e.affair?.delegate || "",
      ...(e.scars ?? []).map((t) => t.who || ""),
      ...e.lines.map((x) => x.speaker),
    ]),
  )
    .filter((x) => people.has(x))
    .map((k) => role(k, people.get(k)!));
  p.pov = p.cast[0]?.who || "";
}
export function passages(b: Book, p: Page) {
  const m = b.meetings.find((x) => x.id === p.origin);
  if (m)
    return m.events
      .filter(publicLine)
      .map((e) => ({
        name: nameOf(m, e.speaker),
        text: (speech(e) ? "— " : "") + e.text,
      }));
  const w = b.worlds.find((x) => x.path === p.path);
  const e = w?.log.find((x) => x.id === p.origin && !x.private);
  if (!e) return [];
  return e.lines.map((l) => ({
    name: p.cast.find((r) => r.who === l.speaker)?.name || "Témoin",
    text: "— " + l.text,
  }));
}
// Le plan s'appuie exclusivement sur la chronologie publique. Chaque scène garde son origine.
export function adaptWorld(m: Manuscript, b: Book, w: World) {
  const people = roster(b, w),
    span = period(w),
    bins = new Map<number, Incident[]>();
  const events = sourceEvents(w);
  for (const e of events) {
    const part = Math.floor(((e.tick / span) * 12) / 100);
    if (!bins.has(part)) bins.set(part, []);
    bins.get(part)!.push(e);
  }
  let first = "",
    tome: Page | undefined,
    century = -1;
  const weight = (e: Incident) =>
    Number(!!e.saga) * 16 +
    Number(e.major) * 3 +
    Number(!!e.lines.length) * 5 +
    Number(!!e.plot) * 11 +
    Number(e.kind === "Génération") * 4 +
    Number(e.result !== "Réussite") * 3 +
    Number(e.kind === "Diplomatie") * 2;
  for (const [bin, group] of [...bins].sort(([a], [b]) => a - b)) {
    if (!tome || century !== Math.floor(bin / 12)) {
      century = Math.floor(bin / 12);
      tome = appendPage(
        m,
        "Tome",
        "",
        "Tome " +
          (century + 1) +
          " · Années " +
          (century * 100 + 1) +
          " à " +
          Math.min((century + 1) * 100, Math.ceil(w.tick / span)),
      );
    }
    const ranked = group.sort((a, b) => weight(b) - weight(a));
    const varied = ranked.filter(
      (e, i) =>
        ranked.findIndex((x) => x.act === e.act && x.what === e.what) === i,
    );
    const selected = varied.slice(0, 3).sort((a, b) => a.tick - b.tick);
    const chapter = appendPage(
      m,
      "Chapitre",
      tome.id,
      "Chapitre " + ((bin % 12) + 1) + " · " + ranked[0].what.slice(0, 65),
    );
    for (const e of selected) {
      const p = appendPage(m, "Scène", chapter.id);
      stageEvent(p, w, e, people);
      if (!first) first = p.id;
    }
  }
  return first;
}
