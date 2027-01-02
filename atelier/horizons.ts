import { memory as ancestralMemory } from "./familyMemory";
import { ledger, pair as housePair } from "./lineage";
import { casePressure, caseKey, affairs } from "./feuds";
import { imprints, pressure as legacyPressure } from "./scarMemory";
import { projection } from "./indexes";
import { type World, type Incident, dayAt, event, units } from "./worldModel";
import { type House, affair } from "./societyModel";
import {
  type State,
  citizen,
  valid,
  trait,
  norm,
  elapsedYears,
} from "./society";
import { type Step, type Era, type Supply, tuning } from "./horizonModel";

const key = (a: string, b: string) => JSON.stringify([a, b].sort());
const between = (a: string, b: string, from: string, to: string) =>
  (a === from && b === to) || (a === to && b === from);
const pct = (n: number) => norm(Math.round(n));
// The journal owns every transition, including refusals. No hidden state in the worker.
function empty() {
  return {
    foundation: undefined as Incident | undefined,
    founderTried: false,
    years: [] as Incident[],
    balances: new Map<string, number>(),
    last: new Map<string, Incident>(),
    pressures: new Map<string, Incident>(),
    turns: new Map<string, Incident>(),
    camps: new Map<string, Incident>(),
    grievance: new Map<string, Incident>(),
    cease: new Map<string, number>(),
    lastPeace: -Infinity,
    prior: new Map<string, Incident>(),
    contested: undefined as Incident | undefined,
  };
}
type Politics = ReturnType<typeof empty>;
export const politics = projection(empty, (p, e) => {
  const x = e.history,
    a = e.affair;
  if (x?.stage === "Fondation") p.founderTried = true;
  if (!valid(e)) {
    if (x && ["Mobilisation", "Guerre", "Crise"].includes(x.stage)) {
      p.cease.set(key(...x.pair), x.year + 7);
      p.pressures.delete(key(...x.pair));
    }
    return;
  }
  if (a) {
    if (e.act === "Succession") p.turns.set(a.house, e);
    const removed =
      e.act === "Extinction"
        ? a.house
        : e.act === "Absorption"
          ? a.other
          : undefined;
    if (removed)
      for (const [k, v] of p.camps)
        if (v.history!.pair.includes(removed)) {
          p.camps.delete(k);
          p.pressures.delete(k);
        }
    if (
      a.other &&
      [
        "Embargo",
        "Espionnage",
        "Insurrection",
        "Vol",
        "Falsification",
      ].includes(e.act)
    )
      p.grievance.set(key(a.house, a.other), e);
  }
  if (!x) return;
  const k = key(...x.pair);
  if (x.stage === "Fondation") p.foundation = e;
  if (x.recovered) p.contested = e;
  if (x.flows) {
    p.years.push(e);
    for (const g of x.flows) p.balances.set(g.id, g.left);
  }
  if (x.stage === "Relève") p.turns.set(x.pair[0], e);
  if (x.stage === "Guerre" || x.stage === "Campagne") p.camps.set(k, e);
  if (x.stage === "Paix" || x.stage === "Médiation") {
    p.camps.delete(k);
    if (x.stage === "Paix") p.lastPeace = x.year;
    p.cease.set(k, x.year + (x.stage === "Paix" ? 28 : 8));
    p.grievance.delete(k);
  }
  if (x.stage === "Mémoire" && x.versionA) p.prior.set(k, e);
  if (x.stage !== "Relève" && x.stage !== "Mémoire") {
    p.last.set(k, e);
    if (x.remembered) p.prior.set(k, e);
    if (["Crise", "Mobilisation", "Guerre", "Campagne"].includes(x.stage))
      p.pressures.set(k, e);
    else p.pressures.delete(k);
  }
});
export function register(w: World, e: Incident, s: State) {
  const r = w.era,
    a = e.affair;
  if (!r || !a || e.history) return;
  const year = elapsedYears(w);
  if (r.mandate && a.mandate === r.mandate) {
    e.major = true;
    e.history = origin(r, year);
    e.why += " · Décision fondatrice · " + r.duration.toLowerCase();
  } else if (e.act === "Succession" && a.successor) {
    const h = s.houses.find((o) => o.id === a.house),
      leader = citizen(s, a.successor);
    if (!h || !leader) return;
    const delta = leader.ambition - leader.honor;
    const resistant = trait(h, "Traditionalisme") >= 4 && Math.abs(delta) < 3;
    const swing = resistant ? 0 : Math.sign(delta);
    const reform = (h.stock.Stabilité ?? 60) < 42 || Math.abs(delta) >= 3;
    const system =
      !resistant && reform
        ? delta > 0
          ? h.stock.Armée
            ? "Direction militaire"
            : "Actionnariat"
          : "Direction élue"
        : h.system;
    e.history = {
      stage: "Relève",
      pair: [h.id, ""],
      year,
      motive:
        leader.name +
        " · ambition " +
        leader.ambition +
        "/5 · honneur " +
        leader.honor +
        "/5" +
        (resistant ? " · traditions maintenues" : ""),
      tension: 0,
      influence: swing,
      system,
    };
    e.why +=
      " · " +
      e.history.motive +
      (system !== h.system ? " · régime proposé · " + system : "");
  } else if (["Guerre", "Paix"].includes(e.act) && a.other) {
    const p = politics(w),
      prev = p.camps.get(key(a.house, a.other));
    if (e.act === "Paix" && !prev) return;
    e.history = {
      stage: e.act === "Guerre" ? "Guerre" : "Paix",
      year,
      pair: [a.house, a.other],
      tension: e.act === "Guerre" ? 98 : 20,
      motive: e.what,
      war: prev?.history?.war || e.id,
      remembered: "Structurelle",
    };
  }
}
function origin(r: Era, year: number): Step {
  return {
    stage: "Fondation",
    year,
    pair: [r.founder, r.partner],
    tension: r.doctrine === "Fermeture" ? 48 : 8,
    motive: r.title,
    doctrine: r.doctrine,
    remembered: r.duration,
    endYear:
      r.duration === "Culturelle"
        ? undefined
        : year + (r.duration === "Immédiate" ? 5 : 65),
    versionA: r.title,
    versionB:
      r.doctrine === "Fermeture"
        ? "Notre fret a été sacrifié."
        : "Nous avons permis à ce projet de voir le jour.",
  };
}
export function legacy(p: Politics, year: number) {
  const f = p.foundation?.history;
  if (!f || year >= (f.endYear ?? Infinity)) return;
  return p.contested?.history?.doctrine ?? f.doctrine;
}
export function profile(r: Era, h: House) {
  const existing = r.profiles.find((o) => o.who === h.id);
  if (existing) return existing;
  const front = h.family
    ? "Familiale"
    : h.system === "Direction militaire" ||
        h.type === "Civilisation" ||
        h.type === "Royaume"
      ? "Militaire"
      : h.type === "Organisation criminelle"
        ? "Clandestine"
        : h.type === "Ordre religieux"
          ? "Religieuse"
          : ["Guilde", "Entreprise"].includes(h.type)
            ? "Économique"
            : "Civile";
  return { who: h.id, front, armed: front === "Militaire" } as const;
}
function supply(g: Supply, w: World, s: State, p: Politics, year: number) {
  const r = w.era!,
    d = legacy(p, year),
    a = s.houses.find((h) => h.id === g.seller && h.enabled),
    b = s.houses.find((h) => h.id === g.buyer && h.enabled);
  const restricted = s.links.some(
    (l) =>
      between(g.seller, g.buyer, l.from, l.to) &&
      ["Guerre", "Embargo"].includes(l.kind),
  );
  const shared = s.links.some(
    (l) =>
      between(g.seller, g.buyer, l.from, l.to) &&
      ["Alliance", "Contrat", "Fédération"].includes(l.kind),
  );
  const opening =
    d === "Union" && (g.seller === r.partner || g.buyer === r.partner);
  const blocked =
    d === "Fermeture" && (g.seller === r.partner || g.buyer === r.partner);
  const bonus =
    d === "Solidarité" && g.seller === r.founder ? 4 : opening ? 3 : 0;
  const output =
    a && b
      ? Math.max(
          0,
          Math.floor(
            (g.output + bonus + (shared ? 1 : 0)) *
              (restricted
                ? 0.25
                : blocked
                  ? a.type === "Organisation criminelle"
                    ? 1.8
                    : 0.5
                  : 1) *
              ((a.stock.Stabilité ?? 60) < 35 ? 0.7 : 1),
          ),
        )
      : 0;
  const demand = b
    ? pct(g.demand + (d === "Solidarité" && g.buyer === r.founder ? 2 : 0))
    : 0;
  const total = output + (p.balances.get(g.id) ?? g.reserve);
  return {
    id: g.id,
    left: pct(total - demand),
    delivered: Math.min(demand, total),
    missing: Math.max(0, demand - total),
    demand,
    output,
    restricted,
    shared,
  };
}
export const market = (
  w: World,
  s: State,
  p: Politics,
  year = elapsedYears(w),
) => w.era?.supplies.map((g) => supply(g, w, s, p, year)) ?? [];

// Stable slots and dates only. Random UUIDs, frame rate and checkpoints never affect a roll.
function draw(w: World, year: number, salt: number) {
  let x =
    Math.imul(w.seed + salt * 13, 0x9e3779b1) ^ Math.imul(year + 1, 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) % 100;
}
export function strength(h: House) {
  return Math.round(
    (h.stock.Armée ?? 0) * 0.36 +
      (h.stock.Influence ?? 50) * 0.28 +
      (h.stock.Richesse ?? 50) * 0.2 +
      (h.stock.Stabilité ?? 50) * 0.16 +
      Math.min(14, Math.log2(h.population + 1)),
  );
}
export function recollection(x: Step, year: number, r: Era) {
  const age = Math.max(0, year - x.year);
  const decay =
    x.remembered === "Culturelle"
      ? 0
      : x.remembered === "Structurelle"
        ? 1
        : 12;
  return pct(
    Math.max(30, x.tension) - age * decay * (0.5 + tuning(r).forget / 100),
  );
}
export function relations(
  w: World,
  s: State,
  p: Politics,
  year = elapsedYears(w),
  flows = market(w, s, p, year),
) {
  const r = w.era!,
    rates = tuning(r),
    doc = legacy(p, year);
  const cases = r.feuds ? affairs(w) : undefined;
  const impacts = r.version === 2 ? imprints(w) : undefined;
  const candidates = s.houses.filter((h) => h.enabled && !h.shield);
  const index = new Map(candidates.map((h, i) => [h.id, i]));
  const pairs = new Map<string, { a: House; b: House; route?: Supply }>();
  function add(from: string, to: string, route?: Supply) {
    const a = candidates[index.get(from) ?? -1],
      b = candidates[index.get(to) ?? -1],
      k = key(from, to);
    if (a && b && a !== b && !pairs.has(k)) pairs.set(k, { a, b, route });
  }
  const obligations = new Map<string, Incident>();
  if (w.heritage)
    for (const e of ancestralMemory(w, s.tick).reacted.values()) {
      const mark = e.echo;
      if (
        !mark.other ||
        mark.home === mark.other ||
        year - elapsedYears(w, e.tick) >= 25 ||
        e.tick >= s.tick
      )
        continue;
      add(mark.home, mark.other);
      obligations.set(key(mark.home, mark.other), e);
    }
  const disputes = w.dynasty ? ledger(s).relations : undefined;
  for (const entry of disputes?.values() ?? [])
    if (
      entry.dyn?.other &&
      entry.dyn.kind === "Verdict" &&
      year - elapsedYears(w, entry.tick) < 30
    )
      add(entry.dyn.home, entry.dyn.other);
  for (const e of p.camps.values()) add(...e.history!.pair);
  for (const entry of cases?.latest.values() ?? []) {
    const f = entry.feud!;
    if (!f.closed && f.level >= 4) add(f.sides[0].house, f.sides[1].house);
  }
  for (const g of r.supplies) add(g.buyer, g.seller, g);
  for (const e of p.pressures.values()) add(...e.history!.pair);
  if (p.lastPeace === year - 1)
    for (const e of p.last.values())
      if (e.history?.stage === "Paix" && e.history.year === year - 1)
        add(...e.history.pair);
  // The customs service and smugglers compete for access to the same port.
  const guards = candidates.filter((h) => profile(r, h).armed);
  for (const [i, h] of guards.entries())
    if (guards.length > 1) add(h.id, guards[(i + 1) % guards.length].id);
  for (const l of s.links)
    if (["Guerre", "Embargo"].includes(l.kind)) add(l.to, l.from);
  if (doc) add(r.founder, r.partner);
  // A rotating set of neighbours keeps the cost linear for large genealogies.
  candidates.forEach((h, i) =>
    add(
      h.id,
      candidates[
        (i + 1 + (Math.floor(year / 9) % Math.max(1, candidates.length - 1))) %
          candidates.length
      ].id,
    ),
  );
  const powers = candidates.map(strength),
    mean = powers.reduce((x, y) => x + y, 0) / Math.max(1, powers.length);
  const opportunity = Math.floor(year / 6);
  return [...pairs]
    .map(([k, { a, b, route }]) => {
      const i = index.get(a.id)!,
        j = index.get(b.id)!,
        seed = 17 * i + 337 * j + 1;
      const prev = p.last.get(k),
        grievance = p.grievance.get(k),
        memory = p.prior.get(k)?.history;
      const past = prev?.history,
        last = flows.find((f) => f.id === route?.id);
      const links = s.links.filter((l) => between(a.id, b.id, l.from, l.to));
      const allied = links.some((l) =>
        ["Alliance", "Fédération"].includes(l.kind),
      );
      const angry = grievance && year - elapsedYears(w, grievance.tick) < 20;
      const aggression = trait(a, "Agressivité") + trait(b, "Agressivité") - 6;
      const leaders = [a, b].reduce((n, h) => {
        const l = citizen(s, h.leader);
        return n + (l ? l.ambition - l.honor : 0);
      }, 0);
      const economy = last?.missing
        ? Math.min(23, 10 + last.missing * 2)
        : last?.delivered
          ? -5
          : 0;
      const legacyRisk =
        doc === "Fermeture" && [a.id, b.id].includes(r.partner)
          ? 14
          : doc === "Union" && [a.id, b.id].includes(r.partner)
            ? -11
            : doc === "Solidarité" && [a.id, b.id].includes(r.founder)
              ? -13
              : 0;
      const shock = draw(w, opportunity, seed);
      const powerGap = powers[j] - powers[i];
      const strain = links.some((l) => l.kind === "Embargo")
        ? 15
        : angry
          ? 9
          : 0;
      const rancor = memory
        ? Math.round(recollection(memory, year, r) / 10)
        : 0;
      const deterrence = Math.max(0, powerGap - 8) * 0.7;
      const balance = powers[j] > mean * 1.35 ? 9 : 0;
      const truce = (p.cease.get(k) ?? 0) > year;
      const crisis = !!p.pressures.get(k);
      const exhausted =
        (Math.max(0, 30 - 2 * (year - p.lastPeace)) * rates.restraint) / 50;
      const control =
        profile(r, a).armed &&
        profile(r, b).armed &&
        [a, b].some((h) => profile(r, h).front === "Clandestine");
      const rivalry = control
        ? doc === "Fermeture"
          ? 28
          : doc === "Union"
            ? -18
            : doc === "Solidarité"
              ? -12
              : 10
        : 0;
      const promise = obligations.get(k);
      const response = promise?.echo;
      const debt = response
        ? response.choice === 0
          ? -10 * response.sign
          : response.choice === 1
            ? 8
            : -4
        : 0;
      const base =
        debt +
        8 -
        exhausted +
        rivalry +
        (rates.pressure - 49) * 0.76 +
        shock * 0.52 +
        aggression * 2 +
        leaders * 1.5 +
        strain +
        economy +
        legacyRisk +
        legacyPressure(w, a.id, b.id, year, impacts) +
        rancor +
        balance -
        deterrence -
        (allied ? 23 : 0);
      const claim = links.some((l) => l.kind === "Protectorat");
      const succession = disputes?.get(housePair(a.id, b.id));
      const crisisOfHouse =
        succession &&
        year - elapsedYears(w, succession.tick) < 30 &&
        ["Intervention étrangère", "Guerre civile", "Scission"].includes(
          succession.dyn?.choice || "",
        )
          ? succession
          : undefined;
      const pressure =
        (crisisOfHouse
          ? crisisOfHouse.dyn?.choice === "Guerre civile"
            ? 82
            : 46
          : 0) +
        base +
        (claim ? 16 : 0) +
        (crisis ? 18 : 0);
      const family = casePressure(cases, caseKey(a.id, b.id), year);
      const tension = p.camps.has(k)
        ? 100
        : truce
          ? Math.min(25, pct(base))
          : pct(pressure + family.score);
      const motive = crisisOfHouse
        ? "Succession · " + crisisOfHouse.what
        : family.source && tension >= 60 && pressure < 60
          ? "Vendetta · " + family.source.feud!.title
          : claim
            ? "Indépendance et fin du tribut"
            : last?.missing
              ? "Pénurie de " + route!.name.toLowerCase()
              : control
                ? "Contrôle des passages clandestins"
                : strain
                  ? "Levée des contrôles"
                  : balance
                    ? "Endiguer une puissance dominante"
                    : rancor > 4
                      ? "Réparation d’une ancienne injustice"
                      : route
                        ? "Contrôle de la ressource · " + route.name
                        : a.family
                          ? "Droits de succession"
                          : a.type === "Ordre religieux"
                            ? "Liberté de culte"
                            : trait(a, "Ambition") >= 4
                              ? "Conquête du territoire"
                              : a.system !== b.system
                                ? "Opposition des régimes"
                                : "Autonomie du conseil";
      return {
        a,
        b,
        k,
        route,
        last,
        allied,
        prev,
        past,
        family,
        promise,
        debt,
        crisisOfHouse,
        unadjusted: pressure,
        grievance: angry ? grievance : undefined,
        tension,
        motive,
        seed,
        crisis,
        truce,
        score:
          tension +
          (past?.stage === "Paix" && year === past.year + 1 ? 110 : 0) +
          (crisis ? 120 : 0) +
          (p.camps.has(k) ? 300 : 0),
      };
    })
    .sort((a, b) => b.score - a.score);
}

// Settle every route once, irrespective of the conflict chosen for the annual report.
function settle(
  r: Era,
  s: State,
  flows: ReturnType<typeof market>,
  doc: Era["doctrine"] | undefined,
) {
  const groups = new Map<
    string,
    { who: string; wealth: number; stability: number; population: number }
  >();
  function line(who: string) {
    if (!groups.has(who))
      groups.set(who, { who, wealth: 0, stability: 0, population: 0 });
    return groups.get(who)!;
  }
  for (const [i, g] of r.supplies.entries()) {
    const buyer = s.houses.find(
      (h) => h.id === g.buyer && h.enabled && !h.shield,
    );
    const seller = s.houses.find(
      (h) => h.id === g.seller && h.enabled && !h.shield,
    );
    if (!buyer || !seller) continue;
    const f = flows[i],
      price = Math.min(
        Math.ceil(Math.min(f.delivered, f.output) / 4),
        Math.max(0, (buyer.stock.Richesse ?? 0) + line(buyer.id).wealth),
      );
    line(seller.id).wealth += price;
    line(buyer.id).wealth -= price;
    if (f.missing) {
      line(buyer.id).stability -= Math.min(3, Math.ceil(f.missing / 2));
      if (f.missing > 4) line(buyer.id).population--;
    } else if (
      f.delivered > 0 &&
      doc === "Solidarité" &&
      g.seller === r.founder
    )
      line(buyer.id).population++;
  }
  for (const l of s.links)
    if (
      l.kind === "Protectorat" &&
      s.houses.some(
        (h) => h.id === l.to && h.enabled && (h.stock.Richesse ?? 0) > 0,
      )
    ) {
      line(l.to).wealth--;
      line(l.from).wealth++;
    }
  return [...groups.values()];
}
const tactics = {
  Civile: [
    "Refus de coopération",
    "Ouverture d’un refuge",
    "Boycott des institutions",
  ],
  Militaire: [
    "Siège des entrepôts",
    "Occupation du territoire",
    "Rupture du front",
  ],
  Économique: ["Blocus commercial", "Grève générale", "Saisie des réserves"],
  Familiale: ["Vendetta", "Déshéritage", "Mariage de rupture"],
  Clandestine: [
    "Sabotage des livraisons",
    "Infiltration du conseil",
    "Règlement de comptes",
  ],
  Religieuse: ["Excommunication", "Schisme", "Exil des dissidents"],
};
export function annualSlot(w: World, next = w.tick) {
  const span =
    w.clock === "Année"
      ? units(w)
      : (w.clock === "Date" ? 365 : w.society.yearDays) * units(w);
  if (span < 2) return Infinity;
  const offset = Math.min(span - 1, Math.floor(span / 3));
  return (
    Math.floor(next / span) * span + offset + (next % span > offset ? span : 0)
  );
}
export function historicAgenda(w: World, s: State) {
  const r = w.era;
  if (!r || w.tick < r.since) return;
  const intro = !r.mandate && r.title.trim() && r.founder && w.tick === r.since;
  if (!intro && w.tick !== annualSlot(w)) return;
  const year = elapsedYears(w),
    p = politics(w),
    rate = tuning(r);
  if (intro && !p.founderTried) {
    const first = s.houses.find(
      (h) => h.id === r.founder && h.enabled && !h.shield,
    );
    if (first && !first.blocked.includes("Mission")) {
      return event.parse({
        history: origin(r, year),
        id: crypto.randomUUID(),
        tick: w.tick,
        at: dayAt(w),
        actor: first.id,
        target: r.partner,
        act: "Fondation",
        kind: "Conseil",
        what: r.title,
        why: r.doctrine + " · " + r.duration,
        result: "Réussite",
        major: true,
        score: 100,
        place: "",
        affair: affair.parse({ house: first.id, other: r.partner }),
      });
    }
  }
  const flows = market(w, s, p, year);
  const choices = relations(w, s, p, year, flows);
  const choice =
    choices.find(
      (c) =>
        c.crisis ||
        !c.truce ||
        (c.past?.stage === "Paix" && c.past.year + 1 === year),
    ) ?? choices[0];
  if (!choice) return;
  const { a, b, k, route, last, prev, past, tension, seed, allied, grievance } =
    choice;
  const old = p.camps.get(k),
    opening = old?.history,
    pair: [string, string] = [a.id, b.id];
  const who = profile(r, a),
    other = profile(r, b);
  const front =
    who.armed && other.armed
      ? "Militaire"
      : who.front === "Militaire"
        ? other.front === "Militaire"
          ? "Civile"
          : other.front
        : who.front;
  const chance = (n: number) => draw(w, year, seed + n);
  const cause = legacy(p, year) ? p.contested || p.foundation : undefined;
  const affairData = affair.parse({
    house: a.id,
    other: b.id,
    automatic: true,
    witnesses: [a.id, b.id],
  });
  const marketSteps = flows.map(({ id, left, missing, delivered }) => ({
    id,
    left,
    missing,
    delivered,
  }));
  const ledger = settle(r, s, flows, legacy(p, year));
  const info: Step = {
    stage: "Échanges",
    pair,
    tension,
    year,
    motive: choice.motive,
    flows: marketSteps,
    route: route?.id,
    ledger,
  };
  const id = crypto.randomUUID();
  const reasons = [
    prev,
    grievance,
    cause,
    p.turns.get(a.id),
    p.turns.get(b.id),
    p.prior.get(k),
  ];
  const allowed = (act: "Guerre" | "Paix") =>
    !a.blocked.includes(act) && !b.blocked.includes(act);
  const supplyPower = (h: House) =>
    r.supplies.filter((g, i) => g.seller === h.id && flows[i].delivered > 0)
      .length;
  const defence = s.houses
    .filter(
      (h) =>
        h.enabled &&
        !h.shield &&
        h.id !== a.id &&
        h.id !== b.id &&
        (s.links.some(
          (l) =>
            between(h.id, b.id, l.from, l.to) &&
            ["Alliance", "Fédération"].includes(l.kind),
        ) ||
          r.supplies.some(
            (g, i) =>
              g.seller === b.id && g.buyer === h.id && flows[i].delivered > 0,
          ) ||
          (strength(a) > strength(b) + 15 && strength(h) > 45)),
    )
    .sort((x, y) => strength(y) - strength(x))[0];
  const shield = defence ? Math.round(strength(defence) / 4) : 0;
  const hostility =
    chance(39) +
    Math.max(-20, Math.min(20, strength(a) - strength(b))) +
    tension -
    85 -
    rate.restraint * 0.55 -
    shield;
  const scale = Math.max(1, Math.round(rate.damage / 15));
  let act = "Échanges",
    what = "",
    major = false;
  if (old && opening) {
    const age = year - (opening.endYear ?? opening.year);
    const fatigue =
      age * 10 +
      Math.max(
        0,
        40 - Math.min(a.stock.Stabilité ?? 50, b.stock.Stabilité ?? 50),
      );
    info.war = opening.war;
    if (w.dynasty?.court !== undefined && opening.dynasty)
      info.dynasty = opening.dynasty;
    info.front = opening.front ?? front;
    info.motive = opening.motive;
    info.endYear = opening.endYear ?? opening.year;
    info.ally = opening.ally;
    const ally = s.houses.find((h) => h.enabled && h.id === opening.ally);
    const winner =
      strength(a) + chance(47) / 4 >
      strength(b) + (ally ? strength(ally) / 4 : 0) + chance(48) / 4;
    const treaty =
      allowed("Paix") &&
      (age >= 16 ||
        (age >= 2 && chance(3) < fatigue + rate.restraint / 2 - 35));
    if (treaty) {
      info.stage = "Paix";
      act = "Paix";
      major = true;
      const cost = Math.min(scale * 2, (winner ? b : a).stock.Richesse ?? 0);
      const lost = winner ? b : a,
        won = winner ? a : b;
      what =
        lost.name +
        " reconnaît les droits de " +
        won.name +
        " et verse " +
        cost +
        " unités de réparations.";
      info.tension = 18;
      if (
        info.front === "Militaire" &&
        strength(won) > strength(lost) + 8 &&
        !lost.shield &&
        !lost.blocked.includes("Absorption")
      ) {
        info.tribute = won.id;
        what += " Un protectorat est établi sur " + lost.name + ".";
      }
      const victor = citizen(s, won.leader);
      if (victor)
        info.monument = won.name + " élève un monument à " + victor.name + ".";
      info.remembered = "Structurelle";
      info.versionA = winner
        ? "Nous avons obtenu justice."
        : "Nous avons acheté la survie des nôtres.";
      info.versionB = winner
        ? "Ce traité nous a été imposé."
        : "Nous avons défendu nos droits.";
      affairData.changes = { Stabilité: 12, Richesse: winner ? cost : -cost };
      affairData.impact = { Stabilité: 12, Richesse: winner ? -cost : cost };
    } else {
      const tactic = tactics[info.front][chance(68) % 3];
      if (
        (a.stock.Stabilité ?? 80) < 32 &&
        !a.blocked.includes("Insurrection") &&
        a.system !== "Direction élue"
      ) {
        info.system = "Direction élue";
        info.influence = -1;
        major = true;
        info.monument =
          "Le conseil tombe. Une assemblée élue prend le pouvoir.";
      }
      info.stage = "Campagne";
      act = tactic;
      const displaced = Math.min(
        Math.max(0, a.population - 1),
        Math.ceil((a.population * rate.damage) / 5000),
      );
      info.displaced = displaced;
      affairData.population = -displaced;
      what =
        (info.monument ? info.monument + " " : "") +
        tactic +
        " · " +
        (winner ? a.name : b.name) +
        " prend l’avantage." +
        (displaced ? " " + displaced + " personnes déplacées." : "");
      affairData.changes = {
        Stabilité: -scale,
        Richesse: -scale,
        Influence: winner ? 2 : -2,
      };
      affairData.impact = {
        Stabilité: -scale,
        Richesse: -scale,
        Influence: winner ? -2 : 2,
      };
      info.remembered = "Structurelle";
      info.versionA = "Nous avons tenu malgré les pertes.";
      info.versionB = "Nous avons vu les familles quitter leurs maisons.";
    }
  } else if (past?.stage === "Mobilisation" && !choice.truce) {
    if (
      !allied &&
      allowed("Guerre") &&
      hostility > 0 &&
      tension >= 70 &&
      rate.pressure > 0
    ) {
      act = "Guerre";
      major = true;
      info.stage = "Guerre";
      info.war = id;
      info.tension = 100;
      info.front = front;
      info.motive = past.motive;
      info.ally = defence?.id;
      info.hidden =
        chance(19) < 45
          ? "Écarter la direction de " + b.name + " et s’assurer sa clientèle."
          : undefined;
      info.remembered = "Culturelle";
      info.versionA = "Nous avons défendu nos intérêts.";
      info.versionB = "Ils ont rompu les négociations.";
      what =
        a.name +
        " ouvre un conflit avec " +
        b.name +
        " · " +
        info.motive +
        (defence ? " · " + defence.name + " protège " + b.name : "");
      affairData.changes = {
        Stabilité: -5,
        Richesse: -scale * 2,
        Armée: -scale,
      };
      affairData.impact = { Stabilité: -6, Richesse: -scale, Armée: -scale };
    } else {
      act = "Accord";
      major = true;
      info.stage = "Médiation";
      info.tension = 21;
      what = defence
        ? defence.name +
          " garantit la sécurité de " +
          b.name +
          ". Les parties se retirent."
        : "Le conseil renonce à l’offensive et rouvre les négociations.";
      affairData.changes = { Stabilité: 4 };
      affairData.impact = { Stabilité: 4 };
    }
  } else if (past?.stage === "Crise" && !choice.truce) {
    major = true;
    if (
      tension >= 74 &&
      !allied &&
      allowed("Guerre") &&
      chance(6) >= rate.restraint * 0.52
    ) {
      act = "Mobilisation";
      info.stage = "Mobilisation";
      info.motive = past.motive;
      info.front = front;
      what = a.name + " adresse un ultimatum à " + b.name + ".";
      affairData.changes = { Richesse: -scale };
    } else {
      act = "Médiation";
      info.stage = "Médiation";
      info.tension = 22;
      what =
        a.name +
        " et " +
        b.name +
        " acceptent un compromis" +
        (defence ? " sous la protection de " + defence.name : "") +
        ".";
      affairData.changes = { Stabilité: 4 };
      affairData.impact = { Stabilité: 4 };
    }
  } else if (past?.stage === "Paix" && year === past.year + 1) {
    act = "Reconstruction";
    info.stage = "Reconstruction";
    info.war = past.war;
    info.front = past.front;
    what = "Réouverture des ateliers et retour des familles.";
    affairData.changes = { Stabilité: 6, Richesse: -2 };
    affairData.impact = { Stabilité: 5 };
  } else if (year > 0 && year % 73 === 0 && cause) {
    const founder = s.houses.find((h) => h.id === r.founder);
    if (founder?.enabled && !founder.shield) {
      reasons.splice(0, reasons.length, cause, p.turns.get(r.founder));
      const leader = citizen(s, founder.leader);
      const revise =
        leader && leader.ambition > leader.honor && chance(12) < 45;
      info.recovered = cause.id;
      info.remembered = "Culturelle";
      info.doctrine = revise
        ? legacy(p, year) === "Fermeture"
          ? "Union"
          : "Fermeture"
        : legacy(p, year);
      info.stage = "Mémoire";
      act = revise ? "Révision de la tradition" : "Commémoration";
      major = !!revise;
      what =
        founder.name +
        (revise
          ? " remet en cause la tradition et adopte une politique de "
          : " entretient la tradition de ") +
        info.doctrine?.toLowerCase() +
        ".";
      info.pair = [r.founder, r.partner];
      affairData.house = r.founder;
      affairData.other = r.partner;
      info.motive = r.title;
    }
  } else if (tension >= 60 && !choice.truce) {
    act = "Crise";
    info.stage = "Crise";
    major = true;
    what =
      a.name + " conteste les décisions de " + b.name + " · " + info.motive;
    info.remembered = "Structurelle";
    info.versionA =
      "Nous avons demandé réparation pour " + info.motive.toLowerCase() + ".";
    info.versionB = "On nous tient pour responsables sans nous avoir entendus.";
    affairData.changes = { Stabilité: -2 };
    affairData.impact = { Réputation: -2 };
  }
  if (!what && year % 17 === 0) {
    const source = [...p.prior.values()]
      .reverse()
      .find(
        (e) =>
          e.history?.versionA &&
          year - e.history.year >= 4 &&
          recollection(e.history, year, r) > 0 &&
          e.history.pair.every((id) =>
            s.houses.some((h) => h.id === id && h.enabled && !h.shield),
          ),
      );
    if (source?.history) {
      const cited = source.history;
      const revision = chance(42) < 45;
      info.pair = cited.pair;
      affairData.house = cited.pair[0];
      affairData.other = cited.pair[1];
      info.stage = "Mémoire";
      act = revision ? "Rectification" : "Propagande";
      info.versionA = revision
        ? "Les témoins ont nuancé notre récit."
        : "Nos ancêtres n’ont jamais eu tort.";
      info.versionB = revision
        ? "L’autre conseil a reconnu notre version."
        : "Ils réécrivent notre histoire.";
      info.tension = revision ? 15 : 82;
      info.remembered = revision ? "Immédiate" : "Structurelle";
      info.motive = cited.motive;
      what =
        (revision
          ? "Les archives contredisent la légende"
          : "La direction ravive un grief") +
        " · " +
        cited.motive;
      reasons.splice(0, reasons.length, source);
    }
  }
  if (!what) {
    const strained = !!last?.missing;
    act = strained ? "Pénurie" : tension >= 35 ? "Rivalité" : "Échanges";
    info.stage = tension >= 35 ? "Rivalité" : "Échanges";
    what =
      route && last
        ? route.name +
          " · " +
          b.name +
          " livre " +
          last.delivered +
          " sur " +
          last.demand +
          " à " +
          a.name +
          "."
        : a.name + " et " + b.name + " réévaluent leurs relations.";
    affairData.changes = {
      Richesse: strained ? -3 : 1,
      Stabilité: strained ? -3 : 1,
    };
    affairData.impact = {
      Richesse: strained ? -1 : 2,
      Influence: supplyPower(b),
    };
    if (strained) {
      info.remembered = "Immédiate";
      info.versionA = "Nos réserves sont épuisées.";
      info.versionB = "Les livraisons sont devenues impossibles.";
    }
  }
  if (info.stage === "Crise" && choice.crisisOfHouse) {
    info.dynasty = choice.crisisOfHouse.id;
    info.motive = "Succession · " + choice.crisisOfHouse.what;
    reasons.push(choice.crisisOfHouse);
  } else if (past?.dynasty && ["Mobilisation", "Guerre"].includes(info.stage)) {
    info.dynasty = past.dynasty;
    info.motive = past.motive;
  } else if (
    info.stage === "Crise" &&
    choice.family.source &&
    choice.unadjusted < 60
  ) {
    info.feud = choice.family.source.feud!.root;
    info.motive = "Vendetta · " + choice.family.source.feud!.title;
    reasons.push(choice.family.source);
  } else if (past?.feud && ["Mobilisation", "Guerre"].includes(info.stage)) {
    info.feud = past.feud;
    info.motive = past.motive;
  }
  if (
    choice.promise &&
    !choice.truce &&
    !old &&
    ["Crise", "Mobilisation", "Guerre", "Médiation", "Échanges"].includes(
      info.stage,
    )
  ) {
    reasons.push(choice.promise);
    info.motive +=
      " · Mémoire familiale " + (choice.debt > 0 ? "+" : "") + choice.debt;
  }
  const causes = [
    ...new Set(
      reasons
        .filter((e): e is Incident => !!e && e.tick < w.tick)
        .map((e) => e.id),
    ),
  ];
  return event.parse({
    id,
    history: info,
    tick: w.tick,
    at: dayAt(w),
    actor: info.pair[0],
    target: info.pair[1],
    place: "",
    act,
    what,
    why: [
      info.motive,
      "tension " + info.tension + "/100",
      info.front,
      defence && shield ? "dissuasion " + shield : "",
    ]
      .filter(Boolean)
      .join(" · "),
    score: info.tension,
    major,
    kind: "Diplomatie",
    result: "Réussite",
    causes,
    parent: causes[0],
    affair: affairData,
  });
}
