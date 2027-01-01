import { type Book, id } from "./model";
import { type World, type Incident, units, dayAt, event } from "./worldModel";
import {
  type State,
  age,
  archiveActs,
  elapsedYears,
  effectivePower,
  familyActs,
  heirs,
  isTreaty,
  living,
  norm,
  personName,
  roster,
  rule,
  trait,
  valid,
  weight,
} from "./society";
import {
  type Act,
  type Plan,
  type House,
  type Life,
  type Affair,
  type Vote,
  affair,
  life,
  planOf,
  house,
} from "./societyModel";
import { draftMeeting, invitation, record, baseline } from "./round";
import { createChange, relate, trackOf } from "./evolution";
const mutual = [
  "Alliance",
  "Contrat",
  "Paix",
  "Fédération",
  "Mariage politique",
];
const majorActs = [
  "Guerre",
  "Paix",
  "Fédération",
  "Alliance",
  "Absorption",
  "Insurrection",
  "Embargo",
  "Mariage politique",
  "Mariage",
  "Séparation",
  "Adoption",
  "Naissance",
  "Scission",
  "Succession",
  "Décès",
  "Extinction",
  "Perte",
  "Falsification",
  "Vol",
];
const fees: Partial<Record<Act, number>> = {
  Alliance: 5,
  Contrat: 4,
  Financement: 14,
  Espionnage: 8,
  Insurrection: 16,
  Guerre: 18,
  Absorption: 20,
  Fédération: 10,
  "Mariage politique": 6,
  Recrutement: 3,
  Mission: 4,
  Réforme: 5,
  Vol: 3,
};
export const fee = (a: string) => fees[a as Act] || 0;
function chance(w: World, i: number) {
  let n =
    (w.seed + Math.imul(i + 1, 2166136261)) ^ Math.imul(w.tick + 1, 0x9e3779b1);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) % 100;
}
function protectedLife(w: World, p: Life) {
  return p.protected || w.people.some((a) => a.who === p.who && a.protected);
}
function pickVotes(
  b: Book,
  w: World,
  s: State,
  h: House,
  g: Plan,
  secret: boolean,
  cost: number,
) {
  const result: Vote[] = [];
  const target = s.houses.find((k) => k.id === g.target);
  const risky = [
    "Guerre",
    "Espionnage",
    "Insurrection",
    "Vol",
    "Falsification",
    "Embargo",
    "Absorption",
  ].includes(g.act);
  for (const m of roster(s, h)) {
    const p = s.lives.find((l) => l.who === m.who)!;
    if (
      age(w, p) < rule(w, p).adult ||
      protectedLife(w, p) ||
      (secret && !m.privileged && h.leader !== m.who)
    )
      continue;
    const dual = target && roster(s, target).some((x) => x.who === m.who);
    const relationship =
      target?.leader &&
      b.cards.some((c) => c.id === p.who) &&
      b.cards.some((c) => c.id === target.leader) &&
      target.leader !== p.who
        ? relate(b, p.who, target.leader, { path: w.path, at: s.at })
        : undefined;
    const ties = relationship
      ? Math.round(
          relationship.Confiance +
            relationship.Empathie -
            relationship.Haine -
            4,
        )
      : 0;
    const interest =
      (risky ? p.ambition - p.honor : p.honor - 2) + (risky ? -ties : ties);
    const informed =
      w.signals.some(
        (x) => x.from === m.who && x.at <= s.at && x.certainty >= 3,
      ) ||
      w.log.some(
        (e) =>
          e.news &&
          e.result === "Réussite" &&
          e.target === m.who &&
          e.news.certainty >= 3,
      );
    const caution = risky && informed ? 2 : 0;
    const priority = risky
      ? trait(h, "Agressivité") - trait(h, "Honneur")
      : trait(h, "Cohésion") - 3;
    const score =
      interest +
      priority -
      caution +
      (dual ? (risky ? -5 : 3) : 0) +
      m.loyalty +
      g.importance +
      (m.who === h.leader ? 2 : 0) -
      (cost > 10 ? 3 : 0) +
      (chance(w, result.length + 31) % 7) -
      6;
    const yes = score >= 0;
    const reason = caution
      ? "prudence après un renseignement"
      : dual
        ? "double appartenance"
        : ties >= 2
          ? "confiance envers la direction adverse"
          : ties < 0
            ? "méfiance"
            : risky && p.honor >= 4
              ? "honneur"
              : cost > 10
                ? "coût de l’opération"
                : m.loyalty >= 4
                  ? "fidélité au groupe"
                  : p.ambition >= 4
                    ? "ambition personnelle"
                    : "intérêt commun";
    const voice = g.speeches.find((x) => x.who === p.who);
    const written = (yes ? voice?.yes : voice?.no)?.trim();
    const first = yes
      ? reason === "fidélité au groupe"
        ? "La maison peut compter sur moi."
        : risky
          ? "Attendons davantage et nous perdrons notre avantage."
          : "Je soutiens cette proposition. Qui se charge de la suite ?"
      : cost > 10
        ? "Nous n’avons pas les moyens d’assumer ce risque."
        : risky
          ? "Je refuse de porter la responsabilité de cet acte."
          : "Je demande des garanties avant de m’engager.";
    const variants = yes
      ? [
          first,
          "Je prends ma part du travail. Vous avez ma voix.",
          "J’appuie la proposition. Fixons une date pour en rendre compte.",
          "D’accord, à condition que chacun tienne parole.",
        ]
      : [
          first,
          "Qui en répondra si tout va mal ? Je vote contre.",
          "Je n’engagerai personne sur cette promesse.",
          "Je refuse. Nous pouvons encore chercher un autre accord.",
        ];
    const line =
      written ||
      variants.find((l) => !result.some((v) => v.line === l)) ||
      (yes ? "Pour." : "Contre.");
    result.push({
      who: p.who,
      name: p.name,
      seat: h.name,
      side: h.id,
      yes,
      reason,
      line,
      power: weight(h, p, m, age(w, p)),
      betrays: yes && m.loyalty <= 1 && chance(w, result.length + 52) < 35,
    });
  }
  return result;
}
export function tally(a: Affair) {
  const forIt = a.votes.filter((v) => v.yes).reduce((n, v) => n + v.power, 0);
  const total = a.votes.reduce((n, v) => n + v.power, 0);
  const seats = [...new Set(a.votes.map((v) => v.side))];
  const passed = seats.every(
    (seat) =>
      a.votes
        .filter((v) => v.side === seat)
        .reduce((n, v) => n + (v.yes ? 1 : -1) * v.power, 0) > 0,
  );
  return { forIt, total, passed, mutual: seats.length > 1 };
}
function makeChild(
  w: World,
  s: State,
  h: House,
  p: Life,
  other: Life | undefined,
  adopt: boolean,
  recruit: boolean,
) {
  const names = [
    "Lio",
    "Nora",
    "Ari",
    "Célian",
    "Lys",
    "Léonie",
    "Eryk",
    "Jan",
    "Mirna",
    "Nils",
    "Anouk",
    "Orel",
    "Cal",
    "Jo",
    "Zélie",
    "Sam",
  ];
  const name = names[chance(w, 71) % names.length];
  const count = s.lives.filter((x) => x.name.startsWith(name)).length;
  const child = life(
    id(),
    name + (count ? " " + (count + 1) : ""),
    recruit ? Math.max(24, rule(w, p).adult) : adopt ? 6 : 0,
  );
  child.born = w.tick;
  child.race = p.race;
  child.adopted = adopt;
  child.wealth = recruit ? 5 : 0;
  child.sex = chance(w, 16) < 50 ? "Homme" : "Femme";
  if (!recruit) child.parents = other ? [p.who, other.who] : [p.who];
  child.education = h.name;
  const reaction = chance(w, 9) < (6 - trait(h, "Cohésion")) * 6;
  child.honor = norm(
    Math.round(
      (p.honor + (other?.honor ?? p.honor) + trait(h, "Honneur")) / 3,
    ) +
      (chance(w, 81) % 3) -
      1,
    5,
  );
  child.ambition = norm(
    Math.round((p.ambition + trait(h, "Ambition")) / 2) +
      (chance(w, 43) % 3) -
      1,
    5,
  );
  if (reaction) {
    child.honor = 5 - child.honor;
    child.education += " · rejet des traditions";
  }
  return child;
}
function politicalEffects(a: Affair, h: House, act: string) {
  a.changes = { Richesse: -a.cost };
  switch (act) {
    case "Alliance":
      a.changes.Influence = 5;
      a.impact.Influence = 4;
      break;
    case "Contrat":
      a.changes.Richesse = 8;
      a.impact.Richesse = 6;
      break;
    case "Financement":
      a.impact.Richesse = a.cost;
      a.changes.Réputation = 6;
      break;
    case "Embargo":
      a.impact.Richesse = -12;
      a.changes.Réputation = -3;
      break;
    case "Espionnage":
      a.changes.Renseignement = 6;
      a.changes.Influence = 2;
      break;
    case "Insurrection":
      a.impact.Stabilité = -16;
      a.impact.Légitimité = -10;
      break;
    case "Guerre":
      a.changes.Armée = -8;
      a.impact.Armée = -12;
      a.changes.Stabilité = -10;
      a.impact.Stabilité = -14;
      break;
    case "Paix":
      a.changes.Stabilité = 12;
      a.impact.Stabilité = 12;
      break;
    case "Fédération":
      a.changes.Légitimité = 12;
      a.impact.Légitimité = 8;
      break;
    case "Absorption":
      a.changes.Influence = 14;
      break;
    case "Réforme":
      a.changes.Stabilité = 10;
      a.trait = "Tolérance";
      a.drift = 1;
      break;
    case "Scission":
      a.changes.Influence = -10;
      a.changes.Richesse = -Math.floor((h.stock.Richesse || 0) / 2);
      a.population = -Math.floor(h.population / 2);
      break;
    case "Recrutement":
      a.changes.Effectifs = 4;
      a.population = 1;
      break;
    case "Mariage politique":
      a.changes.Légitimité = 5;
      a.impact.Légitimité = 5;
      break;
    case "Mission":
      a.changes.Réputation = 5;
      a.changes.Influence = 3;
      break;
  }
}
function prohibited(h: House, act: string, major: boolean) {
  return !h.enabled || h.blocked.some((k) => k === act) || (major && h.shield);
}
function proposal(
  b: Book,
  w: World,
  s: State,
  h: House,
  g: Plan,
  automatic = false,
): Incident | undefined {
  const act: string = g.act;
  const major = majorActs.includes(act) || g.hidden || act === "Espionnage";
  const other = s.houses.find((o) => o.id === g.target && o.id !== h.id);
  if (
    prohibited(h, act, major) ||
    (other && prohibited(other, act, major)) ||
    (g.target && !other) ||
    ((isTreaty(act) || act === "Vol") && !other)
  )
    return;
  const cost = fee(act);
  if (cost && g.budget === 0) return;
  if (
    cost &&
    h.stock.Richesse !== undefined &&
    cost * 100 > h.stock.Richesse * g.budget
  )
    return;
  const hidden =
    g.hidden ||
    ["Espionnage", "Insurrection", "Vol", "Falsification"].includes(act);
  const members = roster(s, h);
  const qualified = members.filter((m) => {
    const l = s.lives.find((p) => p.who === m.who)!;
    return (
      !protectedLife(w, l) &&
      age(w, l) >= rule(w, l).adult &&
      (!hidden || m.privileged || h.leader === m.who)
    );
  });
  const delegate = g.agent || effectivePower({ ...h, members: qualified }, s);
  if (h.members.length && !qualified.length && act !== "Succession") return;
  if (g.agent && !qualified.some((m) => m.who === g.agent)) return;
  const a = affair.parse({
    house: h.id,
    other: other?.id || "",
    delegate,
    mandate: automatic ? "" : g.id,
    cost,
    automatic,
    explanation: g.sacrifice,
  });
  const adults = (org: House) =>
    roster(s, org)
      .map((m) => s.lives.find((l) => l.who === m.who)!)
      .filter((l) => age(w, l) >= rule(w, l).adult && !protectedLife(w, l));
  const authority = s.lives.find((p) => p.who === delegate);
  if (
    major &&
    authority &&
    protectedLife(w, authority) &&
    g.agent &&
    !familyActs.includes(act)
  )
    return;
  const who = adults(h).find((p) => p.who === g.agent) || adults(h)[0];
  if (
    (familyActs.includes(act) || act === "Mariage politique") &&
    !w.society.generations &&
    act !== "Succession"
  )
    return;
  let note = "";
  if (["Naissance", "Adoption", "Recrutement"].includes(act)) {
    if (!who || (g.agent && who.who !== g.agent)) return;
    if (
      (act === "Naissance" && !rule(w, who).birth) ||
      (act === "Adoption" && !rule(w, who).adoption)
    )
      return;
    const partner = s.lives.find(
      (l) => l.who === who.partner && living(l) && !protectedLife(w, l),
    );
    if (who.partner && !partner && act !== "Recrutement") return;
    a.subject = who.who;
    a.partner = partner?.who || "";
    a.child = makeChild(
      w,
      s,
      h,
      who,
      partner,
      act === "Adoption",
      act === "Recrutement",
    );
    note =
      act === "Recrutement"
        ? a.child.name + " rejoint le groupe."
        : a.child.name + " rejoint la famille de " + who.name + ".";
    a.population = 1;
  }
  if (["Mariage", "Mariage politique", "Séparation"].includes(act)) {
    const left = adults(h).find(
      (l) =>
        (!g.agent || l.who === g.agent) &&
        rule(w, l).marriage &&
        (act === "Séparation" ? !!l.partner : !l.partner),
    );
    if (!left) return;
    const right =
      act === "Séparation"
        ? s.lives.find(
            (p) => p.who === left.partner && living(p) && !protectedLife(w, p),
          )
        : adults(other || h).find(
            (l) =>
              (!g.other || l.who === g.other) &&
              l.who !== left.who &&
              !l.partner &&
              rule(w, l).marriage &&
              !kin(s, left, l),
          );
    if (!right) return;
    a.subject = left.who;
    a.partner = right.who;
    note =
      left.name +
      " et " +
      right.name +
      (act === "Séparation" ? " se séparent." : " se marient.");
  }
  if (act === "Succession") {
    const candidates = heirs(w, s, h, h.leader).filter(
      (p) => !protectedLife(w, p),
    );
    const next = candidates.find((p) => p.who === g.agent) || candidates[0];
    if (!next || (g.agent && g.agent !== next.who)) return;
    a.successor = next.who;
    note = next.name + " prend la direction.";
  }
  if (act === "Scission") {
    const defectors = members
      .filter(
        (m) =>
          m.who !== h.leader &&
          !protectedLife(
            w,
            s.lives.find((p) => p.who === m.who)!,
          ),
      )
      .sort((a, b) => a.loyalty - b.loyalty);
    if (!defectors.length || s.houses.length >= 30) return;
    const def = defectors[0];
    const split = house(
      id(),
      h.name + " · branche de " + personName(s, def.who),
      h.type,
    );
    split.since = w.tick;
    split.members = [structuredClone(def)];
    split.leader = def.who;
    split.population = Math.floor(h.population / 2);
    split.system = h.system;
    split.stock = { ...h.stock };
    if (split.stock.Richesse !== undefined)
      split.stock.Richesse = Math.floor(split.stock.Richesse / 2);
    split.character = { ...h.character, Cohésion: 4 };
    split.mode = h.mode;
    split.blocked = [...h.blocked];
    a.split = split;
    note = split.name + " devient autonome.";
  }
  if (archiveActs.includes(act)) {
    const r = h.records.find(
      (r) =>
        (!g.memo || r.id === g.memo) &&
        r.since <= w.tick &&
        r.lost === (act === "Redécouverte"),
    );
    if (!r) return;
    a.record = r.id;
    if (act === "Transmission") {
      const heir =
        members.find((m) => m.who === (g.other || h.heir)) ||
        (!g.other && members.find((m) => m.who !== r.keeper));
      if (!heir) return;
      a.subject = heir.who;
    }
    if (act === "Falsification") {
      if (!g.version.trim()) return;
      a.version = g.version;
    }
    note = r.title;
  }
  politicalEffects(a, h, act);
  if (
    g.forbidden.some((k) => (a.changes[k] || 0) < 0 && h.stock[k] !== undefined)
  )
    return;
  if (!["Naissance", "Adoption", "Mariage", "Séparation"].includes(act))
    a.votes = pickVotes(b, w, s, h, g, hidden, cost);
  if (other && mutual.includes(act)) {
    const opposite = pickVotes(
      b,
      w,
      s,
      other,
      { ...g, target: h.id },
      hidden,
      0,
    ).filter((v) => !a.votes.some((x) => x.who === v.who));
    if (
      other.members.length &&
      !opposite.length &&
      !a.votes.some((v) => other.members.some((m) => m.who === v.who))
    )
      return;
    a.votes.push(...opposite);
  }
  for (const k of Object.keys(a.changes) as (keyof House["stock"])[]) {
    const n = h.stock[k];
    if (n === undefined) delete a.changes[k];
    else a.changes[k] = norm(n + a.changes[k]!) - n;
  }
  if (other)
    for (const k of Object.keys(a.impact) as (keyof House["stock"])[]) {
      const n = other.stock[k];
      if (n === undefined) delete a.impact[k];
      else a.impact[k] = norm(n + a.impact[k]!) - n;
    }
  a.witnesses = [
    ...new Set(
      [
        h.id,
        ...a.votes.map((v) => v.who),
        a.subject,
        a.partner,
        a.successor,
        delegate,
        other &&
        ["Alliance", "Contrat", "Paix", "Fédération", "Financement"].includes(
          act,
        )
          ? other.id
          : "",
      ].filter(Boolean),
    ),
  ];
  a.outcome = note;
  const parent = g.after
    ? w.log.find((e) => e.affair?.mandate === g.after)
    : w.log
        .slice()
        .reverse()
        .find(
          (e) =>
            e.affair &&
            valid(e) &&
            [e.affair.house, e.affair.other].includes(h.id),
        );
  const reason = [
    h.system === "Personnalisé" ? h.custom : h.system,
    "priorité " + g.importance + "/5",
    cost && h.stock.Richesse !== undefined ? "coût " + cost : "",
    delegate ? "mandataire · " + personName(s, delegate) : "",
    g.sacrifice,
  ]
    .filter(Boolean)
    .join(" · ");
  return event.parse({
    id: id(),
    tick: w.tick,
    at: s.at,
    actor: h.id,
    target: other?.id || "",
    place: "",
    act,
    what: g.title,
    why: reason,
    score: g.importance * 10,
    major,
    private: hidden,
    kind: familyActs.includes(act)
      ? "Génération"
      : archiveActs.includes(act)
        ? "Archives"
        : other
          ? "Diplomatie"
          : "Conseil",
    result: "Réussite",
    parent: parent?.id || "",
    affair: a,
  });
}
function kin(s: State, l: Life, r: Life) {
  function ancestors(p: Life) {
    const known = new Set([p.who]);
    for (const k of known)
      for (const id of s.lives.find((l) => l.who === k)?.parents || [])
        known.add(id);
    return known;
  }
  const right = ancestors(r);
  return [...ancestors(l)].some((id) => right.has(id));
}
function yearly(w: World, s: State, h: House, year: number) {
  if (!year || !h.enabled) return;
  const members = roster(s, h);
  const annual = (act: string, what: string, why: string, major: boolean) => {
    const a = affair.parse({
      house: h.id,
      year,
      automatic: true,
      witnesses: [h.id, ...members.map((m) => m.who)],
    });
    return event.parse({
      id: id(),
      tick: w.tick,
      at: s.at,
      actor: h.id,
      target: "",
      place: "",
      act,
      what,
      why,
      score: 60,
      major,
      kind: act === "Bilan" ? "Organisation" : "Génération",
      result: "Réussite",
      affair: a,
    });
  };
  for (const m of w.society.generations ? members : []) {
    const l = s.lives.find((p) => p.who === m.who)!,
      r = rule(w, l);
    if (
      protectedLife(w, l) ||
      l.immortal ||
      !r.death ||
      prohibited(h, "Décès", true)
    )
      continue;
    if (
      s.houses.some((g) => g.shield && g.members.some((x) => x.who === l.who))
    )
      continue;
    if (
      w.log.some(
        (e) =>
          e.affair?.year === year &&
          e.affair.subject === l.who &&
          e.act === "Décès",
      )
    )
      continue;
    const natural = age(w, l) >= r.lifespan;
    if (!natural && chance(w, members.indexOf(m) + 84) >= r.accident) continue;
    const heir = r.inherit
      ? s.lives
          .filter(
            (p) =>
              living(p) && p.parents.includes(l.who) && !protectedLife(w, p),
          )
          .sort((a, b) => age(w, b) - age(w, a))[0] ||
        heirs(w, s, h, l.who).find((p) => !protectedLife(w, p))
      : undefined;
    const e = annual(
      "Décès",
      "Décès de " + l.name,
      (natural ? "Fin de vie" : "Accident") + " · " + age(w, l) + " ans",
      true,
    );
    e.affair!.subject = l.who;
    if (heir) {
      e.affair!.partner = heir.who;
      e.affair!.outcome = heir.name + " hérite de " + l.wealth + " unités.";
    }
    return e;
  }
  if (
    w.society.generations &&
    h.family &&
    !members.length &&
    !h.shield &&
    h.members.length
  ) {
    return annual(
      "Extinction",
      "Fin de la lignée",
      "Aucun membre en vie.",
      true,
    );
  }
  const e = annual(
    "Bilan",
    "Année " + year + " · " + h.name,
    "Évolution de la population, des réserves et des valeurs",
    false,
  );
  const a = e.affair!,
    war = s.links.some(
      (l) => l.kind === "Guerre" && [l.from, l.to].includes(h.id),
    );
  a.changes = {
    Richesse: war ? -5 : 2 + trait(h, "Pragmatisme"),
    Stabilité: war ? -4 : 1,
  };
  a.population = war
    ? -Math.ceil(h.population * 0.02)
    : Math.floor(h.population * 0.01);
  if (year % 4 === 0) {
    const keys = Object.keys(h.character) as (keyof House["character"])[];
    a.trait =
      war && h.character.Agressivité !== undefined
        ? "Agressivité"
        : keys[chance(w, 88) % keys.length];
    a.drift = war || chance(w, 93) > 40 ? 1 : -1;
  }
  return e;
}
function initiative(w: World, s: State, h: House) {
  const targets = s.houses.filter((o) => o.id !== h.id && o.enabled);
  const war = s.links.find(
    (l) => l.kind === "Guerre" && [l.from, l.to].includes(h.id),
  );
  const other =
    targets.find((o) => war && [war.from, war.to].includes(o.id)) ||
    targets[chance(w, 334) % targets.length];
  const count = w.log.filter(
    (e) => e.affair?.house === h.id && e.act !== "Bilan",
  ).length;
  const roll = chance(w, 114 + count);
  const members = roster(s, h);
  const build = (title: string, act: Act, target = false) =>
    planOf(title, act, target ? other?.id : "");
  if (w.society.generations && h.family && members.length) {
    const adults = members
      .map((m) => s.lives.find((l) => l.who === m.who)!)
      .filter((l) => age(w, l) >= rule(w, l).adult && !protectedLife(w, l));
    const parent = adults.find(
      (p) => s.lives.filter((x) => x.parents.includes(p.who)).length < 2,
    );
    if (parent && members.length < 16) {
      const r = rule(w, parent);
      if (roll < r.fertility) {
        const g = build("Accueillir un enfant", "Naissance");
        g.agent = parent.who;
        return g;
      }
      if (roll === 64 && r.adoption)
        return build("Accueillir un enfant du quartier", "Adoption");
    }
    if (roll < 25 && adults.some((p) => p.partner))
      return build("Dissoudre une union", "Séparation");
    if (roll < 35 && other?.family)
      return build("Unir les deux maisons", "Mariage politique", true);
  }
  if (war && other) return build("Négocier un cessez-le-feu", "Paix", true);
  if (
    (h.stock.Stabilité ?? 80) < 30 ||
    (trait(h, "Cohésion") < 2 && members.length > 1)
  )
    return build("Rupture du conseil", "Scission");
  if (roll < 10 && h.records.length)
    return build("Confier les archives", "Transmission");
  if (roll < 15 && h.records.some((r) => r.lost))
    return build("Rechercher les archives perdues", "Redécouverte");
  if ((h.stock.Effectifs ?? 100) < 30 && members.length < 12)
    return build("Distinguer une recrue", "Recrutement");
  if (other) {
    const pacts = s.links.filter(
      (p) => [p.from, p.to].includes(h.id) && [p.from, p.to].includes(other.id),
    );
    const allied = pacts.some((p) => p.kind === "Alliance");
    const conflict = pacts.some((p) => p.kind === "Embargo");
    if (conflict && roll < 40)
      return build("Négocier la levée des contrôles", "Paix", true);
    if (allied && roll < 10)
      return build(
        "Réunir les conseils dans une fédération",
        "Fédération",
        true,
      );
    if (
      (other.stock.Stabilité ?? 80) < 25 &&
      trait(h, "Ambition") >= 4 &&
      roll < 25
    )
      return build("Rattacher la maison affaiblie", "Absorption", true);
    if (!allied && trait(h, "Agressivité") >= 4 && roll < 20)
      return build("Revendiquer le contrôle de la région", "Guerre", true);
    if (trait(h, "Discrétion") >= 4 && roll < 45)
      return build("Placer un informateur", "Espionnage", true);
    if (trait(h, "Solidarité") >= 4 && roll < 28)
      return build("Venir en aide à un voisin", "Financement", true);
    if (roll < 12 && !allied)
      return build("Conclure un pacte", "Alliance", true);
    if (
      !pacts.some((p) => p.kind === "Contrat") &&
      roll < 30 + trait(h, "Opportunisme") * 5
    )
      return build("Sécuriser les approvisionnements", "Contrat", true);
  }
  return roll > 85
    ? build("Réviser les statuts", "Réforme")
    : build("Former une nouvelle équipe", "Mission");
}
// At most one proposal per period. Only a dated decision can change the replay.
export function collectiveAgenda(
  b: Book,
  w: World,
  s: State,
  journal?: Map<string, Incident[]>,
) {
  const yearlyClock = w.clock === "Année";
  const duration = yearlyClock
    ? units(w)
    : w.clock === "Date"
      ? 365
      : w.society.yearDays;
  const stride = Math.max(1, Math.min(7, Math.floor(duration / 12)));
  const endOfYear = elapsedYears(w, w.tick + 1) > elapsedYears(w, w.tick);
  const step = yearlyClock ? 1 : units(w);
  const day = Math.floor(w.tick / step);
  if (w.tick % step && !endOfYear) return;
  // Reserve enough slots at year end to consider every active group, including in the final year.
  const horizon = Math.min(Math.max(0, duration - 1), s.houses.length * 2 + 2);
  const year = elapsedYears(w, w.tick + 1 + horizon * step);
  const closing = year > elapsedYears(w, w.tick);
  if (
    day % stride &&
    !closing &&
    !endOfYear &&
    day % duration > 2 * s.houses.length + 2
  )
    return;
  s.tick = w.tick;
  s.at = dayAt(w);
  const groups = s.houses.filter((h) => h.enabled && h.since <= w.tick);
  if (!groups.length) return;
  const queue = groups
    .slice(day % groups.length)
    .concat(groups.slice(0, day % groups.length));
  for (const h of queue) {
    const past = journal
      ? journal.get(h.id) || []
      : w.log.filter((e) => e.affair?.house === h.id);
    const annual =
      year > 0 &&
      !past.some(
        (e) =>
          e.affair?.year === year && ["Bilan", "Extinction"].includes(e.act),
      );
    if (annual) {
      const e = yearly(w, s, h, year);
      if (e) return e;
    }
    const previous = past.at(-1);
    if (previous && w.tick - previous.tick < stride * step) continue;
    if (
      !h.leader &&
      h.members.length &&
      heirs(w, s, h).length &&
      !past.some(
        (e) =>
          e.act === "Succession" &&
          e.result !== "Réussite" &&
          day - Math.floor(e.tick / step) < duration,
      )
    ) {
      const next = proposal(
        b,
        w,
        s,
        h,
        planOf("Désigner la nouvelle direction", "Succession"),
        true,
      );
      if (next) return next;
    }
    if (
      w.saga.enabled &&
      w.society.generations &&
      w.plots.creation !== "A" &&
      year > 0 &&
      day % duration === 0 &&
      !h.shield &&
      !past.some(
        (e) => e.affair?.child && w.tick - e.tick < duration * step * 8,
      )
    ) {
      const members = roster(s, h);
      if (
        members.length &&
        members.length <= 3 &&
        members.every((m) => {
          const p = s.lives.find((l) => l.who === m.who)!;
          return !p.immortal && age(w, p) >= rule(w, p).lifespan * 0.65;
        })
      ) {
        const g = planOf(
          "Préparer la relève de " + h.name,
          h.family ? "Adoption" : "Recrutement",
        );
        g.budget = 100;
        const e = proposal(b, w, s, h, g, true);
        if (e) return e;
      }
    }
    const list = h.plans
      .filter(
        (g) =>
          g.title.trim() &&
          (g.since ?? -Infinity) <= s.at &&
          !past.some((e) => e.affair?.mandate === g.id),
      )
      .sort((a, b) => b.importance - a.importance);
    for (const g of list) {
      if (g.after) {
        const cause = w.log.find((e) => e.affair?.mandate === g.after);
        if (!cause || g.onFailure === valid(cause)) continue;
      }
      if ((g.due ?? Infinity) < s.at) {
        return event.parse({
          id: id(),
          at: s.at,
          tick: w.tick,
          actor: h.id,
          target: "",
          place: "",
          act: "Mandat expiré",
          what: g.title,
          why: "Échéance dépassée",
          private: g.hidden,
          score: 0,
          major: false,
          kind: "Organisation",
          result: "Abandon",
          affair: { house: h.id, mandate: g.id },
        });
      }
      const e = proposal(b, w, s, h, g);
      if (e) return e;
    }
  }
  if (
    day < stride ||
    day % stride ||
    chance(w, 43) >
      Math.min(
        65,
        Math.ceil((groups.length * 7 * 100) / Math.max(duration, 30)),
      )
  )
    return;
  const h = queue[chance(w, 17) % queue.length];
  return proposal(b, w, s, h, initiative(w, s, h), true);
}
export function collectiveModes(w: World, s: State, e: Incident) {
  const a = e.affair!;
  return [
    ...s.houses
      .filter((h) => [a.house, a.other].includes(h.id))
      .map((h) => h.mode || w.mode),
    ...w.people
      .filter((p) => p.mode && a.witnesses.includes(p.who))
      .map((p) => p.mode),
  ];
}
export function conclude(b: Book, w: World, e: Incident) {
  const a = e.affair!;
  if (e.result === "Abandon") return;
  const count = tally(a);
  const betrayal = a.votes.some((v) => v.yes && v.betrays);
  if (!count.passed || betrayal) {
    e.result = "Échec";
    a.outcome = betrayal
      ? "Un partisan a saboté la décision."
      : "La majorité requise n’a pas été réunie.";
  }
  if (valid(e) && a.directed.trim()) a.explanation = a.directed;
  const members = a.votes.flatMap((v) => {
    const c = b.cards.find((c) => c.id === v.who && c.agent);
    return c ? [c] : [];
  });
  if (members.length >= 2 && (e.major || !a.automatic || a.directed)) {
    const m = draftMeeting(b);
    m.seats = members.map((c) => ({ ...invitation(c), goal: "Délibérer" }));
    m.frame = { path: w.path, at: e.at, tick: e.tick };
    m.title = "Conseil · " + (e.private ? "Huis clos" : e.what) + " · " + e.at;
    m.topic = e.private ? "Délibération privée" : e.what;
    m.bonds = baseline(b, m);
    if (a.directed.trim())
      m.events.push(
        record(b, m, {
          kind: e.private ? "Aparté" : "Narration",
          text: a.directed,
          audience: members.map((p) => p.id),
          cause: "Intervention de l’auteur",
        }),
      );
    for (const c of members) {
      const v = a.votes.find((v) => v.who === c.id)!;
      m.events.push(
        record(b, m, {
          kind: e.private ? "Aparté" : "Réplique",
          speaker: c.id,
          text: v.line,
          audience: members.map((p) => p.id),
          cause: "Délibération",
        }),
      );
    }
    e.meeting = m.id;
    a.deliberation = m.events.length;
    b.meetings.push(m);
  }
  if (e.result === "Réussite" && a.other && members.length > 1 && !e.private) {
    const trust = mutual.includes(e.act)
      ? 25
      : ["Embargo", "Guerre"].includes(e.act)
        ? -50
        : 0;
    if (trust)
      for (const c of members) {
        const peer = members.find(
          (p) =>
            a.votes.find((v) => v.who === p.id)?.side !==
            a.votes.find((v) => v.who === c.id)?.side,
        );
        if (peer)
          trackOf(b, { path: w.path }).rows.push(
            createChange(c.id, e.at, "Sentiment", {
              tick: e.tick,
              status: "Retenu",
              turn: e.id,
              source: "Conseil",
              text: e.act,
              share: "Privé",
              other: peer.id,
              axis: "Confiance",
              delta: trust,
            }),
          );
      }
  }
  if (e.act !== "Bilan")
    for (const c of members) {
      const row = createChange(c.id, e.at, "Souvenir", {
        tick: e.tick,
        status: "Retenu",
        turn: e.id,
        source: "Conseil",
        text: e.what + " · " + e.result,
        share: "Privé",
        importance: e.major ? 4 : 2,
      });
      trackOf(b, { path: w.path }).rows.push(row);
    }
}
