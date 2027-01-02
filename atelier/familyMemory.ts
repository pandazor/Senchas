import type { World, Incident } from "./worldModel";
import type { Echo, Tradition } from "./heritageModel";
import { projection } from "./indexes";

export type RecordOfName = {
  family: number;
  local: number;
  institution: number;
  name: string;
  customs: Set<Tradition>;
};
function plain(): RecordOfName {
  return {
    family: 50,
    local: 50,
    institution: 50,
    name: "",
    customs: new Set(),
  };
}
export type Mark = Incident & { echo: Echo };
export type Trail = { root: Mark; last: Mark; steps: Mark[]; closed: boolean };
const bound = (n: number) => Math.min(100, Math.max(0, n));
export const memory = projection(
  () => ({
    roots: new Map<string, Trail>(),
    open: new Set<Trail>(),
    people: new Map<string, RecordOfName>(),
    signals: new Map<string, Incident>(),
    routine: new Set<string>(),
    mentored: new Map<string, Set<string>>(),
    reacted: new Map<string, Mark>(),
    byHolder: new Map<string, Mark>(),
    decisions: new Map<string, Mark>(),
    links: new Map<string, Incident[]>(),
  }),
  (v, e) => {
    const a = e.echo;
    if (e.kind === "Auteur" || e.result !== "Réussite") {
      if (a && a.stage !== "Fondation") {
        const chain = v.roots.get(a.origin);
        if (chain) {
          chain.closed = true;
          chain.steps.push(e as Mark);
          v.open.delete(chain);
        }
      }
      return;
    }
    if (
      e.lived?.verb === "Former" ||
      e.lived?.verb === "Prendre sous son aile"
    ) {
      if (!v.mentored.has(e.actor)) v.mentored.set(e.actor, new Set());
      v.mentored.get(e.actor)!.add(e.target);
    }
    for (const id of e.causes ?? []) {
      const cause = v.decisions.get(id);
      if (!cause || cause.echo.origin === a?.origin) continue;
      const next = v.links.get(cause.echo.origin) ?? [];
      if (!next.includes(e)) next.push(e);
      v.links.set(cause.echo.origin, next);
    }
    const f = e.affair;
    const war =
      e.act.includes("guerre") ||
      e.history?.stage === "Guerre" ||
      e.court?.stage === "Guerre";
    if (f) {
      for (const h of [f.house, f.other])
        if (h) {
          if (war || ["Extinction", "Succession"].includes(e.act))
            v.signals.set(h + "/" + (war ? "Guerre" : e.act), e);
        }
      if (f.child)
        for (const p of f.child.parents) v.signals.set(p + "/Naissance", e);
    }
    if (e.kind === "Rencontre" || e.lived?.verb === "Rencontrer") {
      v.signals.set(e.actor + "/Rencontre", e);
      v.signals.set(e.target + "/Rencontre", e);
    }
    if (e.lived?.verb === "Enquêter" && !e.what.includes("sans preuve"))
      v.signals.set(e.actor + "/Enquête", e);
    if (!a) return;
    const mark = e as Mark;
    v.decisions.set(e.id, mark);
    if (a.stage === "Fondation") {
      const chain = { root: mark, last: mark, steps: [mark], closed: false };
      v.roots.set(a.origin, chain);
      v.open.add(chain);
      if (e.lived?.auto) v.routine.add(a.holder);
    } else {
      const chain = v.roots.get(a.origin);
      if (!chain) return;
      chain.steps.push(mark);
      chain.last = mark;
      if (a.stage !== "Transmission") {
        chain.closed = true;
        v.open.delete(chain);
        if (a.stage === "Réponse") {
          v.byHolder.set(a.holder, mark);
          if (a.other) v.reacted.set(a.home, mark);
        }
      }
    }
    if (a.stage === "Perte") return;
    const rec = v.people.get(a.holder) ?? plain();
    rec.family = bound(rec.family + a.family);
    rec.local = bound(rec.local + a.local);
    rec.institution = bound(rec.institution + a.institution);
    if (a.name) rec.name = a.name;
    if (a.stage === "Réponse") {
      if (a.choice === 0) rec.customs.add(a.tradition);
      else rec.customs.delete(a.tradition);
    }
    v.people.set(a.holder, rec);
  },
);
export function recordOf(w: World, id: string) {
  return (w.heritage && memory(w).people.get(id)) || plain();
}
export function traces(w: World) {
  return [...memory(w).roots.values()];
}
