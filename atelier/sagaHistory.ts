import type { Book } from "./model";
import { type Incident, type World } from "./worldModel";
import { dossiers, period, type Dossier } from "./plotsCore";
import { type State, personName, valid } from "./society";

// Work on an already filtered event set. A missing or hidden cause stays missing.
export function causalIndex(events: Incident[]) {
  const before = new Map<string, Incident[]>(),
    after = new Map<string, Incident[]>(),
    seen = new Map<string, Incident>();
  for (const e of events) {
    const keys = new Set([
      e.parent,
      ...(e.causes || []),
      ...(e.saga?.causes || []),
      ...(e.moves?.map((m) => m.parent) || []),
      ...(e.legacies?.map((l) => l.previous) || []),
    ]);
    const prev: Incident[] = [];
    for (const k of keys) {
      const p = seen.get(k);
      if (!p || p.tick >= e.tick || p.kind === "Auteur") continue;
      prev.push(p);
      if (!after.has(k)) after.set(k, []);
      after.get(k)!.push(e);
    }
    before.set(e.id, prev);
    seen.set(e.id, e);
  }
  return { before, after };
}
export const participants = (d: Dossier) =>
  [
    d.plan.owner,
    d.plan.target,
    d.last.plot.holder,
    d.last.plot.helper,
    d.plan.house,
    d.plan.other,
  ].filter(Boolean);
export function threads(w: World, ds = dossiers(w), until = w.tick) {
  const all = new Map<string, string[]>();
  for (const d of ds) {
    for (const theme of [d.plan.kind, d.plan.motive]) {
      if (!all.has(theme)) all.set(theme, []);
      all.get(theme)!.push(d.id);
    }
  }
  // Link independent plans only through dated actions, documented transfers or a shared origin.
  const links = new Map(ds.map((d) => [d.id, d.id]));
  function root(k: string): string {
    while (links.has(k) && links.get(k) !== k) k = links.get(k)!;
    return k;
  }
  function unite(a: string, b: string) {
    if (links.has(a) && links.has(b)) links.set(root(b), root(a));
  }
  const causes = new Map<string, string>(),
    relics = new Map<string, string>();
  for (const e of w.log) {
    if (e.tick >= until || e.kind === "Auteur") continue;
    const plan = e.plot?.start;
    if (plan && e.plot) {
      const id = e.plot.id;
      unite(plan.counter, id);
      if (plan.origin) {
        unite(causes.get(plan.origin) || "", id);
        causes.set(plan.origin, id);
      }
    }
    if (e.plot) causes.set(e.id, e.plot.id);
    if (e.saga?.stage === "Décision") {
      const [a, b] = e.saga.plots;
      unite(a, b);
      if (e.saga.object) {
        const k = e.saga.object;
        unite(relics.get(k) || "", a);
        relics.set(k, a);
      }
      causes.set(e.id, a);
    }
    for (const l of e.legacies || []) if (l.plot) causes.set(e.id, l.plot);
    for (const m of e.moves || []) {
      const prior = relics.get(m.object) || causes.get(m.parent);
      const known = causes.get(e.id);
      if (prior && known) unite(prior, known);
      if (prior || known) {
        causes.set(e.id, (prior || known)!);
        relics.set(m.object, (prior || known)!);
      }
    }
  }
  const groups = new Map<string, Dossier[]>();
  for (const d of ds) {
    const key = root(d.id);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(d);
  }
  const stories = [...groups]
    .filter(([, v]) => v.length > 1)
    .map(([k, v]) => ({
      id: "saga-" + k,
      title: "Saga · " + v[0].plan.title,
      plots: v.map((d) => d.id),
      since: v[0].events[0].tick,
      importance: Math.min(5, 2 + Math.floor(Math.log2(v.length))),
    }));
  return [
    ...w.saga.threads.filter((t) => t.since <= until),
    ...stories,
    ...[...all].map(([title, plots]) => ({
      id: "theme-" + title,
      title,
      plots,
      importance: Math.min(5, 1 + Math.floor(Math.log2(plots.length))),
      since: 0,
    })),
  ].sort((a, b) => b.importance - a.importance);
}
export function generations(s: State) {
  const map = new Map<string, number>();
  for (const l of [...s.lives].sort((a, b) => (a.born || 0) - (b.born || 0)))
    map.set(l.who, 1 + Math.max(0, ...l.parents.map((k) => map.get(k) || 0)));
  return map;
}
export function chronicleOf(
  w: World,
  s: State,
  events: Incident[],
  author: boolean,
  book: Book,
) {
  const names = new Map<string, number>(),
    books = new Map<number, Incident[]>();
  for (const e of events) {
    if (
      e.kind === "Auteur" ||
      e.act === "Bilan" ||
      e.saga?.stage === "Occasion"
    )
      continue;
    const key = Math.floor(e.tick / (period(w) * 100));
    if (!books.has(key)) books.set(key, []);
    if (e.major || e.saga || e.plot?.start) books.get(key)!.push(e);
    for (const k of new Set(
      [e.actor, e.affair?.delegate, e.target].filter(Boolean) as string[],
    ))
      names.set(k, (names.get(k) || 0) + (e.major ? 3 : 1));
  }
  const count = (act: string) =>
    events.filter((e) => valid(e) && e.act === act).length;
  const important = (e: Incident) =>
    (e.saga ? 6 : 0) +
    (e.saga?.stage === "Décision" ? 3 : 0) +
    (e.legacies?.length && author ? 1 : 0) +
    (e.major ? 2 : 0) +
    (e.meeting ? 1 : 0) +
    (e.plot ? 4 : 0) +
    ([
      "Guerre",
      "Paix",
      "Extinction",
      "Succession",
      "Scission",
      "Vol",
      "Falsification",
    ].includes(e.act)
      ? 3
      : 0);
  const tomes = [...books].flatMap(([century, list]) => {
    const chapters = [0, 1, 2, 3].flatMap((i) => {
      const year = century * 100 + i * 25;
      const hits = list
        .filter((e) => Math.floor(e.tick / period(w) / 25) * 25 === year)
        .sort((a, b) => important(b) - important(a));
      if (!hits.length) return [];
      const focus = hits[0];
      const scenes = [
        ...new Set(
          [
            hits.find((e) => e.id === focus.parent),
            focus,
            hits.find(
              (e) => e.parent === focus.id || e.causes?.includes(focus.id),
            ),
            ...hits,
          ].filter(Boolean) as Incident[],
        ),
      ]
        .slice(0, 3)
        .sort((a, b) => a.tick - b.tick);
      return [{ year, title: focus.what, scenes }];
    });
    return chapters.length ? [{ century, chapters }] : [];
  });
  const leaders = [...names]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([k]) => personName(s, k, book));
  const houses = s.houses
    .filter((h) => h.family)
    .map(
      (h) =>
        h.name +
        " · " +
        events.filter(
          (e) => valid(e) && e.act === "Succession" && e.affair?.house === h.id,
        ).length +
        " successions",
    );
  const betrayals = events.filter(
    (e) =>
      e.plot?.defector ||
      e.act === "Trahison" ||
      (author &&
        (e.saga?.choices.includes("Trahir") ||
          e.affair?.votes.some((v) => v.betrays))),
  ).length;
  const buried = author
    ? events.flatMap(
        (e) =>
          e.legacies
            ?.filter((l) => l.choice === "Oubli")
            .map((l) => l.subject) || [],
      )
    : [];
  return {
    tomes,
    leaders,
    houses,
    betrayals,
    buried,
    births: count("Naissance"),
    succession: count("Succession"),
  };
}
