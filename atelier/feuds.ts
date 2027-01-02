import {
  type Feud,
  type Side,
  type Initiative,
  terms,
  steps,
} from "./feudModel";
import {
  type World,
  type Incident,
  event,
  dayAt,
  units,
  slots,
} from "./worldModel";
import {
  type State,
  age,
  rule,
  roster,
  citizen,
  valid,
  elapsedYears,
  trait,
  norm,
  living,
  snapshot,
} from "./society";
import { type House, affair } from "./societyModel";
import { ledger, entitled } from "./lineage";
import { projection } from "./indexes";

export const caseKey = (a: string, b: string) => JSON.stringify([a, b].sort());
// Rebuild from accepted, public events only, up to the author's time cursor.
export const affairs = projection(
  () => ({
    latest: new Map<string, Incident>(),
    roots: new Map<string, Incident>(),
    claims: new Map<string, Map<string, Incident>>(),
    heirs: new Map<string, Map<string, number>>(),
    mediators: new Map<string, Incident>(),
    wars: new Map<string, Incident>(),
    veto: new Map<string, number>(),
  }),
  (v, e) => {
    if (e.private) return;
    const f = e.feud;
    if (!valid(e)) {
      if (f && f.action !== "Ouverture") v.veto.set(f.root, f.year + 8);
      return;
    }
    const x = e.history;
    if (x) {
      const key = caseKey(...x.pair);
      if (x.stage === "Guerre") v.wars.set(key, e);
      if (x.stage === "Paix" || x.stage === "Médiation") v.wars.delete(key);
    }
    if (f) {
      const key = caseKey(f.sides[0].house, f.sides[1].house);
      if (f.action === "Ouverture") v.roots.set(f.root, e);
      v.latest.set(f.root, e);
      if (!v.claims.has(key)) v.claims.set(key, new Map());
      v.claims.get(key)!.set(f.root, e);
    }
    for (const t of e.scars ?? []) {
      if (t.choice === "Réconcilier" && t.who) v.mediators.set(t.root, e);
      if (!t.who || !t.kin || !v.roots.has(t.root)) continue;
      const lineage = JSON.stringify([t.root, t.house]);
      if (!v.heirs.has(lineage)) v.heirs.set(lineage, new Map());
      v.heirs.get(lineage)!.set(t.who, t.generation ?? 0);
    }
  },
);
type Cases = ReturnType<typeof affairs>;
function dice(w: World, year: number, salt: number) {
  let x = Math.imul(w.seed + 31 * year + 97 * salt, 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) % 100;
}
export function casePressure(v: Cases | undefined, key: string, year: number) {
  let score = 0,
    source: Incident | undefined,
    strongest = 0;
  for (const e of v?.claims.get(key)?.values() ?? []) {
    const f = e.feud!;
    const elapsed = year - f.year;
    if (elapsed > 80 || f.action === "Oubli") continue;
    const pressure = Math.max(
      ...f.sides.map((t) => (t.revenge * t.influence) / 100),
    );
    const weight = f.closed
      ? -18
      : f.action === "Accord"
        ? -12
        : f.level >= 4
          ? 6 + f.level * 2 + Math.round(pressure / 6)
          : f.level >= 3
            ? 6
            : 0;
    const adjusted = Math.round(weight * (1 - elapsed / 81));
    score += adjusted;
    if (adjusted > strongest) {
      strongest = adjusted;
      source = e;
    }
  }
  return {
    score: Math.max(-25, Math.min(32, score)),
    source: score > 0 ? source : undefined,
  };
}
function ready(w: World, s: State, who: string) {
  const p = citizen(s, who);
  return (
    !!p &&
    living(p) &&
    !p.protected &&
    !s.absent?.has(who) &&
    age(w, p) >= rule(w, p).adult
  );
}
function position(
  w: World,
  s: State,
  h: House,
  who: string,
  year: number,
): Side["stance"] {
  const p = citizen(s, who);
  if (!p) return "Fidèle";
  const loyalty = h.members.find((m) => m.who === who)?.loyalty ?? 3;
  const solidarity = trait(h, "Solidarité"),
    anger = trait(h, "Agressivité");
  const n = dice(w, year, p.age + loyalty * 11 + p.name.length);
  if (p.education.includes("rejet") || loyalty < 2) return "Dissident";
  if (p.ambition > p.honor + 1) return "Opportuniste";
  if (p.honor + solidarity >= 8 && n < 72) return "Conciliateur";
  if (n < 15) return "Indifférent";
  if (n < 37 || (w.era?.feuds === "Vérité" && n < 60)) return "Enquêteur";
  if (n > 85 && anger + loyalty >= 7) return "Fanatique";
  return anger + p.ambition >= 7 || n > 75 ? "Revanchard" : "Fidèle";
}
export function beginCase(w: World, s: State, e: Incident) {
  const r = w.era,
    a = e.affair;
  if (
    !r?.feuds ||
    !r.scars?.upheavals ||
    !a?.other ||
    a.house === a.other ||
    e.private ||
    !valid(e) ||
    e.feud ||
    e.tick < r.since
  )
    return;
  const war = e.history?.stage === "Guerre";
  if (
    !war &&
    !["Insurrection", "Vol", "Falsification", "Embargo"].includes(e.act)
  )
    return;
  const year = elapsedYears(w);
  const pair = [a.house, a.other].map((k) => s.houses.find((h) => h.id === k));
  const [l, h] = pair;
  if (!l || !h || pair.some((g) => !g?.enabled || g.shield)) return;
  if (!war) {
    const prior = affairs(w).claims.get(caseKey(l.id, h.id));
    if (prior && [...prior.values()].some((m) => year - m.feud!.since < 70))
      return;
  }
  const side = (g: House, i: number): Side => {
    const t = e.scars?.find((t) => t.house === g.id && t.kind === "Destin");
    const who = t?.who ?? g.leader;
    const witness = ready(w, s, who) ? who : "";
    const initial =
      (war ? 54 : 25) +
      (i ? 12 : 0) +
      (r.feuds === "Vengeance" ? 16 : r.feuds === "Pardon" ? -15 : 0);
    return {
      house: g.id,
      who: witness,
      witness,
      kin: t?.kin || witness || g.id,
      generation: 0,
      stance: position(w, s, g, witness, year),
      story:
        t?.account ||
        (i ? e.history?.versionB : e.history?.versionA) ||
        (i
          ? "Nous avons subi cette décision. Nous demandons réparation. "
          : "Notre conseil disait agir pour protéger les siens. ") + e.what,
      resentment: norm(initial),
      revenge: norm(initial - 10),
      trust: norm(88 - initial),
      talk: norm(96 - initial),
      reliability: 95,
      influence: war ? 75 : 45,
    };
  };
  e.feud = {
    root: e.id,
    title:
      (war
        ? e.history!.feud
          ? "Guerre de représailles"
          : e.history!.motive
        : e.act) +
      " · " +
      l.name +
      " et " +
      h.name,
    year,
    since: year,
    due: year + 6,
    level: war ? 6 : 2,
    turn: 0,
    action: "Ouverture",
    sides: [side(l, 0), side(h, 1)],
    clauses: [],
    closed: false,
    outcome: war
      ? "Les deux camps tiennent leur propre récit."
      : "Une dette oppose les deux maisons.",
  };
}
function successor(
  w: World,
  s: State,
  h: House,
  side: Side,
  claims: Cases,
  root: string,
  year: number,
) {
  const candidates = roster(s, h).filter(
    (m) => ready(w, s, m.who) && (!w.dynasty || entitled(s, h, m.who)),
  );
  const keeper = w.dynasty ? ledger(s).offices.get(h.id)?.keeper : undefined;
  const generation = claims.heirs.get(JSON.stringify([root, h.id]));
  const descent = (id: string) =>
    generation?.get(id) ??
    (citizen(s, id)?.parents.includes(side.who) && !!side.who
      ? side.generation + 1
      : 0);
  const next = candidates.sort(
    (a, b) =>
      descent(b.who) - descent(a.who) ||
      Number(b.who === keeper) - Number(a.who === keeper) ||
      b.loyalty - a.loyalty,
  )[0]?.who;
  const previous = side.who;
  if (!next) {
    side.who = "";
    side.stance = "Fidèle";
    return;
  }
  if (
    previous &&
    ready(w, s, previous) &&
    candidates.some((m) => m.who === previous) &&
    descent(next) <= side.generation
  )
    return;
  side.who = next;
  side.stance = position(w, s, h, next, year);
  side.generation = Math.max(side.generation, descent(next));
  if (previous !== next) {
    side.reliability = norm(side.reliability - 12);
    if (side.reliability < 70)
      side.story =
        side.revenge > 50
          ? "On raconte que nos ennemis avaient tout prémédité."
          : "On raconte que nos aïeux cherchaient déjà un compromis.";
  }
}
function sway(side: Side, n: number) {
  side.resentment = norm(side.resentment + n);
  side.revenge = norm(side.revenge + n);
  side.trust = norm(side.trust - n);
  side.talk = norm(side.talk - n);
  side.influence = norm(side.influence + Math.round(n / 3));
}
export function optionsFor(f: Feud): Initiative[] {
  if (f.action === "Accord") return ["Honorer", "Trahir"];
  if (f.action === "Proposition" || f.action === "Contre-offre")
    return [
      "Accepter",
      "Refuser",
      ...(f.action === "Proposition" ? ["Contre-proposer" as const] : []),
    ];
  if (f.closed) return ["Enquêter"];
  return [
    "Négocier",
    "Enquêter",
    "Dissimuler",
    "Relancer la vendetta",
    "Pardonner",
  ];
}
export function caseSlot(w: World, next = w.tick) {
  const span =
    (w.clock === "Année" ? 1 : w.clock === "Date" ? 365 : w.society.yearDays) *
    units(w);
  if (!w.era?.feuds || span < 3) return Infinity;
  const offset = Math.floor((span * 2) / 3);
  return next + ((offset - (next % span) + span) % span);
}
export function feudAgenda(
  w: World,
  s: State,
  requested?: {
    root: string;
    action: Initiative;
    term?: (typeof terms)[number];
  },
) {
  const path = w.era?.feuds;
  if (
    !path ||
    !w.era?.scars?.upheavals ||
    w.pending ||
    w.tick >= slots(w) ||
    (!requested && caseSlot(w) !== w.tick)
  )
    return;
  const v = affairs(w),
    year = elapsedYears(w);
  s.at = dayAt(w);
  s.tick = w.tick;
  const house = (id: string) =>
    s.houses.find((g) => g.id === id && g.enabled && !g.shield);
  const candidates = [...v.latest.values()]
    .filter((e) => {
      const f = e.feud!;
      const peace = v.mediators.get(f.root);
      if (
        requested
          ? f.root !== requested.root
          : (year < f.due &&
              !(
                peace &&
                peace.tick > e.tick &&
                !f.closed &&
                f.action !== "Accord"
              )) ||
            year < (v.veto.get(f.root) ?? 0)
      )
        return false;
      if (!f.sides.every((t) => house(t.house))) return false;
      return !v.wars.has(caseKey(f.sides[0].house, f.sides[1].house));
    })
    .sort((a, b) => a.feud!.due - b.feud!.due);
  const prior = candidates[0];
  if (!prior) return;
  const f = structuredClone(prior.feud!),
    source = v.roots.get(f.root)!;
  if (
    requested &&
    (!optionsFor(f).includes(requested.action) ||
      (requested.action === "Honorer" && year < f.due))
  )
    return;
  const roll = (n: number) => dice(w, year, f.since * 17 + n);
  const before = f.year,
    age = year - f.since;
  f.year = year;
  f.due = year + 9;
  f.reopened = false;
  const [left, right] = f.sides;
  const l = house(left.house)!,
    r = house(right.house)!;
  for (const side of f.sides) {
    successor(w, s, house(side.house)!, side, v, f.root, year);
    const bias = {
      Fidèle: 0,
      Revanchard: 6,
      Conciliateur: -8,
      Indifférent: -6,
      Opportuniste: 3,
      Enquêteur: -2,
      Dissident: -5,
      Fanatique: 10,
    }[side.stance];
    sway(side, bias);
    side.reliability = norm(side.reliability - Math.floor((year - before) / 4));
    if (f.proof) {
      side.story = "Document vérifié · " + f.proof;
      side.reliability = 100;
    }
    if (side.reliability < 35 && !f.proof)
      side.story =
        side.resentment > 45
          ? "Depuis toujours, cette maison cherche notre perte."
          : "Il reste un nom, mais personne ne s’accorde sur les faits.";
  }
  const speaker = f.sides[f.turn],
    receiver = f.sides[1 - f.turn];
  const has = (t: (typeof terms)[number]) => f.clauses.includes(t);
  const allowed = (
    act:
      | "Alliance"
      | "Paix"
      | "Guerre"
      | "Mariage politique"
      | "Financement"
      | "Adoption",
  ) => ![l, r].some((h) => h.blocked.includes(act));
  const mediator = v.mediators.get(f.root);
  const seek =
    mediator &&
    mediator.tick > prior.tick &&
    !f.closed &&
    optionsFor(f).includes("Négocier");
  const order = requested?.action ?? (seek ? "Négocier" : undefined),
    major = () => {
      f.due = year + 3;
    };
  const minTrust = Math.min(left.trust, right.trust);
  const agreement = f.action === "Accord";
  const offer = f.action === "Proposition" || f.action === "Contre-offre";
  const prompt = path === "Pardon" ? 28 : path === "Vengeance" ? -25 : 0;
  const archived = age >= 65 && !f.proof && !f.sealed;
  const resolve = (label: string) => {
    f.closed = true;
    f.level = 0;
    f.outcome = label;
    f.due = Math.max(f.since + 65, year + 40);
    if (f.proof || f.sealed) f.due = Number.MAX_SAFE_INTEGER;
  };
  const changes: House["stock"] = {},
    impact: House["stock"] = {};
  const termsFor = (n: number) =>
    [terms[roll(n) % terms.length], "Excuses publiques" as const].filter(
      (a, i, all) => all.indexOf(a) === i,
    );
  if (!offer && !agreement) f.clauses = [];
  if (agreement) {
    const cost =
      has("Compensation") || has("Soutien financier")
        ? 6
        : has("Monument commun")
          ? 3
          : 0;
    const payer = f.turn ? r : l,
      recipient = f.turn ? l : r;
    const broken =
      (payer.stock.Richesse ?? 0) < cost ||
      !allowed("Paix") ||
      (has("Alliance matrimoniale") && !allowed("Mariage politique")) ||
      (has("Soutien financier") && !allowed("Financement")) ||
      (has("Adoption d’un héritier") && !allowed("Adoption")) ||
      ((has("Alliance de sang") ||
        has("Serment de secours") ||
        has("Protection militaire") ||
        has("Pacte secret")) &&
        !allowed("Alliance")) ||
      (order
        ? order === "Trahir"
        : roll(18) < Math.max(4, 38 - minTrust / 2 - prompt));
    if (broken) {
      f.action = "Rupture";
      f.level = 5;
      f.outcome = "Une promesse rompue ravive la vendetta.";
      sway(receiver, 38);
      sway(speaker, 12);
    } else {
      f.action = "Respect";
      const payment = payer === l ? changes : impact,
        gain = recipient === r ? impact : changes;
      payment.Richesse = -cost;
      if (cost === 6) gain.Richesse = cost;
      if (has("Restitution") || has("Rendre un objet familial")) {
        payment.Influence = -3;
        gain.Influence = 3;
      }
      if (has("Monument commun")) changes.Réputation = impact.Réputation = 4;
      if (has("Excuses publiques")) payment.Réputation = 2;
      if (has("Adoption d’un héritier")) gain.Légitimité = 4;
      if (has("Amnistie")) {
        gain.Réputation = 4;
        payment.Légitimité = -2;
      }
      if (has("Dette d’honneur")) {
        sway(receiver, -10);
        payment.Influence = -2;
        gain.Influence = 2;
      }
      if (has("Rencontre secrète")) {
        sway(speaker, -8);
        sway(receiver, -8);
      }
      changes.Stabilité = impact.Stabilité = 4;
      for (const side of f.sides) sway(side, -32);
      if (has("Ouverture des archives") || has("Procès historique")) {
        f.proof = source.what;
        f.sealed = false;
        for (const side of f.sides) {
          side.story = "Document vérifié · " + source.what;
          side.reliability = 100;
        }
      }
      resolve(
        has("Compensation")
          ? "Réparation versée"
          : has("Soutien financier")
            ? "Paix commerciale"
            : minTrust < 30
              ? "Paix imposée"
              : has("Alliance matrimoniale")
                ? "Réconciliation familiale"
                : "Pacte honoré",
      );
    }
  } else if (offer) {
    const willingness =
      receiver.talk +
      Math.round(receiver.trust / 3) +
      prompt +
      (receiver.stance === "Opportuniste" ? 12 : 0);
    const answer =
      order ??
      (roll(5) < willingness
        ? "Accepter"
        : f.action === "Proposition" && roll(9) < 55
          ? "Contre-proposer"
          : "Refuser");
    if (answer === "Accepter" && allowed("Paix")) {
      f.action = "Accord";
      f.level = 1;
      f.outcome =
        "Les deux délégations signent. Les engagements restent à vérifier.";
      f.due = year + 5;
    } else if (answer === "Contre-proposer") {
      f.action = "Contre-offre";
      f.turn = f.turn ? 0 : 1;
      f.clauses = requested?.term ? [requested.term] : termsFor(11);
      f.outcome = "La seconde maison demande d’autres garanties.";
      major();
    } else {
      f.action = "Refus";
      f.level = 3;
      f.outcome = "La délégation refuse les conditions.";
      sway(speaker, 17);
    }
  } else if (
    order === "Enquêter" ||
    (!order && archived && (f.closed || path === "Vérité" || roll(8) < 65))
  ) {
    f.proof = source.what;
    f.sealed = false;
    f.action = "Archives";
    const reveal = path === "Vérité" || roll(12) < 55;
    for (const side of f.sides) {
      side.story = "Document vérifié · " + f.proof;
      side.reliability = 100;
      sway(side, reveal ? -35 : 28);
    }
    if (reveal && allowed("Paix"))
      resolve("Vérité acceptée · les familles rectifient leur récit.");
    else {
      f.reopened = f.closed;
      f.closed = false;
      f.level = 4;
      f.outcome = "Le document est contesté. Les revendications reprennent.";
    }
  } else if (
    order === "Dissimuler" ||
    (!order && archived && speaker.stance === "Opportuniste")
  ) {
    f.action = "Dissimulation";
    f.sealed = true;
    delete f.proof;
    f.outcome = "Les registres demeurent inaccessibles.";
    f.level = 3;
  } else if (
    order === "Pardonner" ||
    (!order && Math.max(left.resentment, right.resentment) < 20 && age >= 30)
  ) {
    f.action = "Pardon";
    sway(speaker, -60);
    if (receiver.talk >= 50 && allowed("Paix")) resolve("Pardon mutuel");
    else {
      f.level = 2;
      f.outcome = "Le pardon reste unilatéral.";
      f.turn = f.turn ? 0 : 1;
    }
  } else if (!order && age >= 145 + roll(19)) {
    f.action = "Oubli";
    resolve("Plus personne ne reprend cette cause.");
    f.due = Number.MAX_SAFE_INTEGER;
  } else if (
    order === "Relancer la vendetta" ||
    (!order &&
      ["Refus", "Rupture", "Dissimulation"].includes(f.action) &&
      allowed("Guerre"))
  ) {
    if (!allowed("Guerre")) return;
    f.action = "Représailles";
    f.level = 5;
    f.outcome = "La famille rallie les partisans d’une riposte.";
    sway(receiver, 20);
    changes.Influence = 2;
    impact.Stabilité = -3;
    f.turn = f.turn ? 0 : 1;
    f.due = year + 16;
  } else {
    if (!allowed("Paix")) return;
    f.action = "Proposition";
    f.level = 2;
    f.clauses = requested?.term ? [requested.term] : termsFor(2);
    f.outcome = "Une délégation propose une médiation.";
    major();
  }
  const subject = f.sides[f.turn],
    other = f.sides[1 - f.turn];
  const swapped =
    offer ||
    f.action === "Représailles" ||
    (f.action === "Pardon" && !f.closed);
  const from = swapped && f.action !== "Contre-offre" ? other : subject,
    to = from === subject ? other : subject;
  const confidential = has("Pacte secret") || has("Rencontre secrète");
  const clauseText = confidential
    ? "Conditions confidentielles"
    : f.clauses.join(" et ");
  const what =
    house(from.house)!.name +
    " · " +
    f.outcome +
    ((offer || agreement || f.action === "Proposition") && clauseText
      ? " · " + clauseText
      : "");
  return event.parse({
    place: "",
    id: crypto.randomUUID(),
    tick: w.tick,
    at: dayAt(w),
    actor: from.house,
    target: to.house,
    act: "Affaire familiale · " + f.action,
    kind: "Diplomatie",
    what,
    why: f.title + " · " + steps[f.level] + " · " + from.stance,
    score: f.level * 15,
    major: true,
    result: "Réussite",
    feud: f,
    parent: prior.id,
    causes: [...new Set([prior.id, f.root, ...(seek ? [mediator.id] : [])])],
    affair: affair.parse({
      house: l.id,
      other: r.id,
      changes,
      impact,
      automatic: true,
      witnesses: f.sides.map((s) => s.who).filter(Boolean),
    }),
  });
}
export function proposeCase(
  w: World,
  root: string,
  action: Initiative,
  term?: (typeof terms)[number],
) {
  const e = feudAgenda(w, snapshot(w), { root, action, term });
  if (e) w.pending = e;
  return !!e;
}
