import { affairs } from "./feuds";
import type { World, Incident } from "./worldModel";
import type { Scar } from "./scarModel";
import { projection } from "./indexes";
import { elapsedYears, type State } from "./society";

export type Mark = { e: Incident; t: Scar };
const pair = (a: string, b: string) => JSON.stringify([a, b]);
// As in the simulation's other projections, only accepted incidents accumulate.
// Maps track the latest decision, not a second, editable copy of the world.
export const imprints = projection(
  () => ({
    people: new Map<string, Mark[]>(),
    parties: new Map<string, Mark>(),
    policies: new Map<string, Mark>(),
    archives: new Map<string, Mark>(),
    missing: new Map<string, Mark>(),
    wounds: new Map<string, Mark>(),
    inherited: new Set<string>(),
    wars: new Map<string, Incident>(),
    splits: 0,
  }),
  (v, e) => {
    if (e.kind === "Auteur" || e.result !== "Réussite") return;
    if (e.history?.stage === "Guerre") v.wars.set(e.id, e);
    for (const t of e.scars ?? []) {
      const m = { t, e };
      if (t.who) {
        const log = v.people.get(t.who) ?? [];
        log.push(m);
        v.people.set(t.who, log);
        if (t.generation) v.inherited.add(pair(t.who, t.root));
        if (t.status === "Captivité" || t.status === "Disparition")
          v.missing.set(t.who, m);
        if (t.status === "Retour" || t.kind === "Deuil")
          v.missing.delete(t.who);
        if (t.status === "Blessure") v.wounds.set(t.who, m);
      }
      if (t.parties) v.parties.set(t.house, m);
      if (t.policy === "Scission") v.splits++;
      if (
        t.kind === "Institution" ||
        t.kind === "Réconciliation" ||
        t.kind === "Archives"
      )
        v.policies.set(pair(t.house, t.other), m);
      if (t.kind === "Institution") v.archives.set(pair(t.house, t.root), m);
      if (t.kind === "Archives") v.archives.delete(pair(t.house, t.root));
    }
  },
);
export const activeAt = (t: Scar, y: number) =>
  t.year <= y && (t.until === undefined || y < t.until);
export function initiativeBias(
  w: World,
  who: string,
  action: string,
  risk: boolean,
  through = w.tick,
) {
  if (w.era?.version !== 2) return 0;
  const year = elapsedYears(w, through);
  const voice = imprints(w, through)
    .people.get(who)
    ?.slice()
    .reverse()
    .find((m) => m.t.conviction && activeAt(m.t, year))?.t;
  if (!voice) return 0;
  const sign = Math.sign(voice.pressure);
  if (!sign) return 0;
  if (
    [
      "Protéger",
      "Se réconcilier",
      "Négocier",
      "Présenter ses excuses",
      "Remercier",
      "Soutenir",
    ].includes(action)
  )
    return -sign * 4;
  return risk ? sign * 4 : 0;
}
export function pressure(
  w: World,
  a: string,
  b: string,
  year: number,
  v = w.era?.version === 2 ? imprints(w) : undefined,
) {
  if (!v) return 0;
  let n = 0;
  for (const [h, o] of [
    [a, b],
    [b, a],
  ]) {
    const mem = v.policies.get(pair(h, o))?.t,
      party = v.parties.get(h)?.t;
    if (mem && activeAt(mem, year)) n += mem.pressure;
    if (party && party.other === o && activeAt(party, year))
      n += party.pressure;
  }
  return Math.min(20, Math.max(-20, n));
}
export function personalVote(
  w: World,
  who: string,
  group: string,
  year: number,
  risky: boolean,
) {
  if (w.era?.version !== 2) return 0;
  const v = imprints(w),
    p = v.parties.get(group)?.t;
  const party =
    p && activeAt(p, year)
      ? p.parties?.find((f) => f.members.includes(who))
      : undefined;
  const voice = v.people
    .get(who)
    ?.slice()
    .reverse()
    .find((m) => m.t.conviction && activeAt(m.t, year))?.t;
  const bias =
    (voice ? Math.sign(voice.pressure) * 2 : 0) +
    (party?.name === "Revanchards"
      ? 2
      : party?.name === "Réformateurs"
        ? -2
        : 0);
  return risky ? bias : -bias;
}
export function applyScars(s: State, e: Incident) {
  const cap = (n: number) => Math.max(0, Math.min(5, n));
  for (const t of e.scars ?? []) {
    const h = s.houses.find((x) => x.id === t.house);
    if (!h) continue;
    if (t.who) {
      const p = s.lives.find((x) => x.who === t.who),
        m = h.members.find((x) => x.who === t.who);
      if (p && p.died === undefined) {
        p.honor = cap(p.honor + (t.honor ?? 0));
        p.ambition = cap(p.ambition + (t.ambition ?? 0));
        p.wealth = Math.max(0, p.wealth + (t.wealth ?? 0));
        if (m) m.loyalty = cap(m.loyalty + (t.loyalty ?? 0));
        if (t.status === "Disparition" || t.status === "Captivité") {
          (s.absent ??= new Set()).add(p.who);
          for (const g of s.houses) if (g.leader === p.who) g.leader = "";
        }
        if (t.status === "Retour") s.absent?.delete(p.who);
      }
    }
    if (t.policy === "Réforme") h.system = "Direction élue";
    if (t.policy === "Renversement" && t.parties?.[0]?.leader) {
      h.leader = t.parties[0].leader;
      h.system = "Direction militaire";
    }
    if (t.kind === "Institution" || t.kind === "Réconciliation") {
      const key = t.pressure > 0 ? "Agressivité" : "Solidarité";
      h.character[key] = cap((h.character[key] ?? 3) + 1);
    }
  }
}
// A family account may accompany a trusted conversation only inside the family.
// Author-only motives, infiltrators and private evidence never enter model text.
export function memories(
  w: World,
  through: number,
  who: string,
  groups: Set<string>,
  audience: string[],
) {
  if (w.era?.version !== 2) return [];
  const v = imprints(w, through);
  const rows: { text: string; allowed: boolean }[] = [];
  const add = (text: string | undefined, allowed = true) => {
    if (text) rows.push({ text, allowed });
  };
  if (w.era.feuds) {
    const accounts = [...affairs(w, through).latest.values()].sort(
      (a, b) => b.tick - a.tick,
    );
    let count = 0;
    for (const entry of accounts) {
      const f = entry.feud!;
      const representative = f.sides.find((side) => side.who === who);
      if (
        !representative ||
        f.sealed ||
        f.clauses.some((c) => c === "Pacte secret" || c === "Rencontre secrète")
      )
        continue;
      add(
        "Dans ma maison, on raconte ceci. " +
          representative.story +
          " " +
          f.outcome,
      );
      if (++count === 2) break;
    }
  }
  for (const { t, e } of (v.people.get(who) ?? []).slice(-4)) {
    if (e.private) continue;
    add([...new Set([t.voice, t.conviction].filter(Boolean))].join(" "));
    const kin =
      audience.length > 0 &&
      audience.every(
        (id) =>
          id === who ||
          v.people
            .get(id)
            ?.some((m) => m.t.root === t.root && m.t.kin && m.t.kin === t.kin),
      );
    add(t.family, t.heritage !== "Secret" && kin);
  }
  for (const { t, e } of [...v.policies.values()]
    .filter((m) => groups.has(m.t.house) && !m.e.private)
    .sort((a, b) => a.e.tick - b.e.tick)
    .slice(-3)) {
    add(t.account);
    if (t.legend && !e.private) add("On raconte que " + t.legend);
  }
  return rows;
}
export const received = (w: World, who: string, root: string) =>
  imprints(w).inherited.has(pair(who, root));
