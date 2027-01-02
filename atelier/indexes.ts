import type { World, Incident } from "./worldModel";

// These views only live during an append-only simulation. Edits, forks, imports
// and earlier cursors always start with the journal, never a later snapshot.
type View<T> = { value: T; offset: number };
type Cache = Map<symbol, View<unknown>>;
const active = new WeakMap<World, Cache>();
export function indexed<T>(w: World, run: () => T, cache: Cache = new Map()) {
  const old = active.get(w);
  active.set(w, cache);
  try {
    return run();
  } finally {
    if (old) active.set(w, old);
    else active.delete(w);
  }
}
export function projection<T>(
  empty: () => T,
  append: (state: T, e: Incident) => void,
) {
  const key = Symbol();
  return (w: World, through = w.tick) => {
    const cache = through === w.tick ? active.get(w) : undefined;
    let v = cache?.get(key) as View<T> | undefined;
    if (!v) {
      v = { value: empty(), offset: 0 };
      cache?.set(key, v);
    }
    while (v.offset < w.log.length && w.log[v.offset].tick < through)
      append(v.value, w.log[v.offset++]);
    return v.value;
  };
}
function council() {
  return {
    count: 0,
    years: new Set<number>(),
    last: -Infinity,
    child: -Infinity,
    failed: -Infinity,
    mandates: new Set<string>(),
  };
}
export const historyOf = projection(
  () => ({
    transmitted: new Map<string, Incident>(),
    obituaries: new Map<string, Incident>(),
    hires: 0,
    houses: new Map<string, ReturnType<typeof council>>(),
    deaths: new Map<string, number>(),
    informed: new Set<string>(),
    missing: new Set<string>(),
    moves: [] as Incident[],
    legacies: [] as Incident[],
    vetoes: [] as Incident[],
    plans: new Map<string, Incident>(),
    parents: new Map<string, Incident>(),
    goals: new Set<string>(),
  }),
  (v, e) => {
    const a = e.affair;
    if (a) {
      let h = v.houses.get(a.house);
      if (!h) {
        h = council();
        v.houses.set(a.house, h);
      }
      h.last = e.tick;
      if (e.act !== "Bilan") h.count++;
      if (a.year !== undefined && (e.act === "Bilan" || e.act === "Extinction"))
        h.years.add(a.year);
      if (a.child) h.child = e.tick;
      if (e.act === "Succession" && e.result !== "Réussite") h.failed = e.tick;
      if (a.mandate) h.mandates.add(a.mandate);
      if (e.act === "Décès" && a.year !== undefined)
        v.deaths.set(a.subject, a.year);
      if (e.kind !== "Auteur" && e.result === "Réussite") {
        v.parents.set(a.house, e);
        if (a.other) v.parents.set(a.other, e);
      }
    }
    if (
      e.act === "Décès" &&
      a &&
      e.result === "Réussite" &&
      e.kind !== "Auteur"
    )
      v.obituaries.set(a.subject, e);
    for (const l of e.legacies ?? [])
      if (l.choice !== "Refuser" && l.choice !== "Oubli")
        v.transmitted.set(l.to, e);
    if (e.plot?.hire && e.kind !== "Auteur" && e.result === "Réussite")
      v.hires++;
    if (e.news && e.result === "Réussite" && e.news.certainty >= 3)
      v.informed.add(e.target);
    if (
      e.act === "Disparaître" &&
      e.kind !== "Auteur" &&
      e.result === "Réussite"
    )
      v.missing.add(e.actor);
    if (e.moves?.length) v.moves.push(e);
    if (e.legacies?.length) v.legacies.push(e);
    if (e.kind === "Auteur" && e.plot) v.vetoes.push(e);
    if (e.kind !== "Auteur" && e.plot?.knows.includes(e.plot.holder))
      v.plans.set(e.plot.holder, e);
    if (e.goal) v.goals.add(e.goal);
  },
);
