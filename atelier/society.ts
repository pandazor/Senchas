import { applyDeed, pair } from "./lineage";
import { applyScars, memories } from "./scarMemory";
import { type Book, type Card } from "./model";
import {
  type World,
  type Incident,
  dayAt,
  units,
  shift,
  slots,
} from "./worldModel";
import {
  type House,
  type Life,
  type View,
  type Rules,
  type Pact,
  type Member,
  house,
  member,
  life,
  familyRules,
  treaties,
} from "./societyModel";

export type State = {
  absent?: Set<string>;
  houses: House[];
  lives: Life[];
  links: Pact[];
  at: number;
  tick: number;
};
export const living = (l: Life) => l.died === undefined;
export const norm = (value: number, max = 100) =>
  Math.min(max, Math.max(0, value));
export function activate(b: Book, w: World, c: Card) {
  const old = w.society.houses.find((g) => g.id === c.id);
  if (old) return old;
  // Never reinterpret the positions of an existing journal.
  if (w.clock === "Année" && !w.tick && !w.pending) w.society.annualSteps = 64;
  const h = house(c.id, c.name, c.kind);
  h.since = w.tick;
  for (const m of c.story.members) {
    const person = b.cards.find((x) => x.id === m.who);
    if (!person) continue;
    enroll(w, h, person, m);
  }
  w.society.houses.push(h);
  for (const l of b.links.filter((l) => l.from === c.id || l.to === c.id)) {
    if (
      !w.society.houses.some((h) => h.id === l.from) ||
      !w.society.houses.some((h) => h.id === l.to)
    )
      continue;
    if ((l.until ?? Infinity) < dayAt(w)) continue;
    w.society.links.push({
      from: l.from,
      to: l.to,
      kind: l.label,
      hidden: !!l.secret,
      witnesses: l.witnesses || [],
      tick: Math.max(w.tick, l.since === undefined ? 0 : timeOf(w, l.since)),
      until: l.until,
    });
  }
  return h;
}
export function enroll(
  w: World,
  h: House,
  c: Card,
  extra: Partial<Member> = {},
) {
  // A promoted person already has a birth (or recruitment) in the journal.
  const born = w.log.find((e) => valid(e) && e.affair?.child?.who === c.id);
  if (born?.affair?.child) {
    if (
      !snapshot(w)
        .houses.find((g) => g.id === h.id)
        ?.members.some((m) => m.who === c.id) &&
      !h.members.some((m) => m.who === c.id)
    ) {
      h.members.push({
        ...member(c.id),
        ...extra,
        start: Math.max(dayAt(w), extra.start ?? -Infinity),
      });
    }
    return structuredClone(born.affair.child);
  }
  if (!h.members.some((m) => m.who === c.id))
    h.members.push({ ...member(c.id), ...extra });
  if (!h.leader) h.leader = c.id;
  let l = w.society.lives.find((l) => l.who === c.id);
  if (l) return l;
  const prop = (k: string) => c.fields.find((x) => x.name === k)?.value.trim();
  const n = prop("Âge");
  l = life(c.id, c.name, n && /^\d{1,5}$/.test(n) ? Number(n) : 35);
  l.race = prop("Race") || "Humain";
  l.sex = c.identity.sex;
  l.honor = norm(c.traits.Honneur, 5);
  l.ambition = norm(c.traits.Ambition, 5);
  w.society.lives.push(l);
  if (!w.society.rules.some((r) => r.race === l.race))
    w.society.rules.push(familyRules(l.race));
  return l;
}
export function rule(w: World, l: Life): Rules {
  return w.society.rules.find((r) => r.race === l.race) ?? familyRules(l.race);
}
export function timeOf(w: World, at: number) {
  if (w.clock !== "Date") return (at - w.start) * units(w);
  let a = 0,
    b = slots(w);
  while (a < b) {
    const m = Math.floor((a + b) / 2);
    if (dayAt(w, m) < at) a = m + 1;
    else b = m;
  }
  return a;
}
export function elapsedYears(w: World, t = w.tick) {
  if (w.clock === "Année") return Math.floor(t / units(w));
  if (w.clock === "Date") {
    const n = shift(w.clock, w.start, Math.floor(t / units(w)));
    return Math.floor((n - w.start) / 10000);
  }
  return Math.floor(t / units(w) / w.society.yearDays);
}
export function age(w: World, p: Life, t = w.tick) {
  if (!w.society.generations || p.frozen || p.protected || !rule(w, p).aging)
    return p.age;
  return (
    p.age +
    Math.max(
      0,
      elapsedYears(w, Math.min(t, p.died ?? Infinity)) -
        elapsedYears(w, p.born || 0),
    )
  );
}
// Appending children is the only structural change to a reconstructed population.
const offspring = new WeakMap<State, Map<string, Life[]>>();
function remember(map: Map<string, Life[]>, l: Life) {
  for (const k of new Set(l.parents)) {
    if (!map.has(k)) map.set(k, []);
    if (map.get(k)!.includes(l)) continue;
    map.get(k)!.push(l);
  }
}
export function childrenOf(s: State, k: string) {
  const map = offspring.get(s);
  return map
    ? (map.get(k) ?? [])
    : s.lives.filter((x) => x.parents.includes(k));
}
const census = new WeakMap<State, Map<string, Life>>();
export function citizen(s: State, k: string) {
  return census.has(s)
    ? census.get(s)!.get(k)
    : s.lives.find((l) => l.who === k);
}
function aliveAt(s: State, who: string) {
  const l = citizen(s, who);
  return l && living(l) && !s.absent?.has(who);
}
export function roster(s: State, h: House) {
  return h.members.filter(
    (m) =>
      (m.start ?? -Infinity) <= s.at &&
      (m.end ?? Infinity) >= s.at &&
      aliveAt(s, m.who),
  );
}
export const personName = (s: State, k: string, book?: Book) =>
  citizen(s, k)?.name ||
  s.houses.find((h) => h.id === k)?.name ||
  book?.cards.find((c) => c.id === k)?.name ||
  "Sans titulaire";
export const valid = (e: Incident) =>
  e.kind !== "Auteur" && e.result === "Réussite";
export const isTreaty = (name: string) => treaties.some((a) => a === name);
export const familyActs = [
  "Naissance",
  "Mariage",
  "Séparation",
  "Adoption",
  "Décès",
  "Succession",
  "Extinction",
];
export const archiveActs = [
  "Transmission",
  "Perte",
  "Falsification",
  "Vol",
  "Redécouverte",
];
export const trait = (h: House, k: keyof House["character"]) =>
  h.character[k] ?? 3;
export function effectivePower(h: House, s: State) {
  return (
    roster(s, h)
      .slice()
      .sort((a, b) => b.influence - a.influence)[0]?.who || ""
  );
}
export function weight(h: House, l: Life, m: Member, years: number) {
  const isChief = h.leader === l.who;
  switch (h.system) {
    case "Direction élue":
      return 1;
    case "Conseil des anciens":
      return 1 + Math.floor(years / 20) + Math.floor(m.influence / 20);
    case "Actionnariat":
      return m.influence;
    case "Direction clandestine":
      return 1 + m.influence + 5 * (5 - m.loyalty);
    case "Direction religieuse":
      return l.honor * 10 + m.loyalty * 10 + 1;
    case "Personnalisé":
      return m.influence + (isChief ? 20 : 0);
    default:
      return isChief ? 500 : m.influence;
  }
}
export function heirs(w: World, s: State, h: House, exclude = "") {
  const children = childrenOf(s, exclude).map((p) => p.who);
  function score(l: Life) {
    const m = h.members.find((m) => m.who === l.who)!;
    const family = ["Héréditaire", "Patriarcat", "Matriarcat"].includes(
      h.system,
    );
    const rank = family
      ? (children.includes(l.who) ? 500 : 0) + age(w, l, s.tick)
      : h.system === "Direction élue"
        ? m.loyalty * 10 + l.honor * 5 + m.influence
        : weight(h, l, m, age(w, l, s.tick));
    const preference =
      h.system === "Patriarcat"
        ? "Homme"
        : h.system === "Matriarcat"
          ? "Femme"
          : "";
    return (
      (l.who === h.heir ? 1e7 : 0) +
      (preference && l.sex === preference ? 1000 : 0) +
      rank
    );
  }
  const members = roster(s, h).map((m) => m.who);
  return s.lives
    .filter(
      (p) =>
        p.who !== exclude &&
        members.includes(p.who) &&
        age(w, p, s.tick) >= rule(w, p).adult,
    )
    .sort((a, b) => score(b) - score(a));
}
function adjust(h: House, delta: House["stock"]) {
  for (const k of Object.keys(delta) as (keyof House["stock"])[]) {
    const n = h.stock[k];
    if (n !== undefined) h.stock[k] = norm(n + (delta[k] || 0));
  }
}
function connect(s: State, l: Pact) {
  const opp: Record<string, string[]> = {
    Guerre: ["Alliance", "Paix", "Fédération", "Contrat"],
    Paix: ["Guerre", "Embargo"],
    Alliance: ["Guerre", "Embargo"],
    Embargo: ["Contrat"],
    Contrat: ["Embargo"],
    Fédération: ["Guerre"],
  };
  s.links = s.links.filter(
    (p) =>
      !(
        [p.from, p.to].includes(l.from) &&
        [p.from, p.to].includes(l.to) &&
        [l.kind, ...(opp[l.kind] || [])].includes(p.kind)
      ),
  );
  s.links.push(l);
}
export function applyAffair(s: State, e: Incident, historical = false) {
  if (e.echo && valid(e) && e.echo.stage !== "Perte") {
    const a = e.echo,
      person = citizen(s, a.holder),
      h = s.houses.find((x) => x.id === a.home && x.enabled && !x.shield);
    if (person) person.wealth = Math.max(0, person.wealth + a.money);
    if (a.stage === "Fondation" && a.subject) {
      const pupil = citizen(s, a.subject);
      if (pupil && e.act === "Fonder une école")
        pupil.education =
          "Élève de l’école de " + (person?.name || "la famille");
      if (pupil && e.act === "Financer un artisan") pupil.wealth += 5;
    }
    if (h) {
      if (a.stage === "Fondation" && e.act === "Fonder une branche" && a.name) {
        const branch = house(e.id, a.name, "Famille");
        branch.leader = a.holder;
        branch.since = e.tick;
        branch.members.push(member(a.holder));
        branch.population = 1;
        branch.stock = {
          Richesse: 0,
          Influence: 0,
          Stabilité: 50,
          Réputation: 50,
        };
        s.houses.push(branch);
        connect(s, {
          from: h.id,
          to: branch.id,
          kind: "Branche",
          hidden: false,
          witnesses: [a.holder],
          tick: e.tick,
        });
      }
      const m = h.members.find((x) => x.who === a.holder);
      if (m) m.influence = norm(m.influence + a.influence);
      adjust(h, {
        Réputation: Math.trunc(a.local / 2),
        Stabilité: Math.trunc(a.family / 2),
        Influence: Math.trunc(a.institution / 2),
      });
    }
  }
  if (e.lived && valid(e)) {
    const d = e.lived,
      p = citizen(s, e.actor),
      q = citizen(s, e.target);
    if (p) p.wealth = Math.max(0, p.wealth + d.money);
    if (q && d.verb === "Faire un don") q.wealth += 5;
    const h = s.houses.find((g) => g.id === d.home);
    const m = h?.members.find((x) => x.who === e.actor);
    if (m) m.influence = norm(m.influence + d.influence);
    if (q && d.lesson)
      q.education = "Formation auprès de " + (p?.name || "son mentor");
    return;
  }
  const a = e.affair;
  if (!a || !valid(e)) return;
  const h = s.houses.find((h) => h.id === a.house),
    other = s.houses.find((h) => h.id === a.other);
  if (!h) return;
  if (e.court?.move === "Financer en secret") {
    const patron = citizen(s, e.court.speaker);
    if (patron) patron.wealth = Math.max(0, patron.wealth - 5);
  }
  adjust(h, a.changes);
  const x = e.history;
  if (x) {
    if (x.system) h.system = x.system;
    for (const row of x.ledger ?? []) {
      const g = s.houses.find((o) => o.id === row.who);
      if (!g?.enabled) continue;
      adjust(g, { Richesse: row.wealth, Stabilité: row.stability });
      g.population = norm(g.population + row.population, 1e12);
    }
    if (x.tribute && other) {
      const occupying = x.tribute === h.id ? h : other;
      const subject = occupying === h ? other : h;
      connect(s, {
        from: occupying.id,
        to: subject.id,
        kind: "Protectorat",
        tick: e.tick,
        witnesses: a.witnesses,
        hidden: false,
      });
      subject.system = occupying.system;
    }
    if (x.influence)
      h.character.Agressivité = norm(trait(h, "Agressivité") + x.influence, 5);
    if (x.stage === "Fondation" || x.recovered) {
      const value =
        x.doctrine === "Solidarité"
          ? "Solidarité"
          : x.doctrine === "Union"
            ? "Cohésion"
            : "Discrétion";
      h.character[value] = norm(trait(h, value) + 1, 5);
      adjust(
        h,
        x.doctrine === "Fermeture"
          ? { Richesse: -6, Influence: 4 }
          : x.doctrine === "Union"
            ? { Stabilité: 8, Influence: 6 }
            : { Réputation: 9 },
      );
    }
    if (x.displaced && other)
      other.population = norm(other.population + x.displaced, 1e12);
  }
  if (other) adjust(other, a.impact);
  if (other && e.feud?.action === "Respect") {
    for (const c of e.feud.clauses) {
      const kind =
        c === "Alliance matrimoniale"
          ? "Mariage politique"
          : c === "Soutien financier"
            ? "Financement"
            : [
                  "Alliance de sang",
                  "Serment de secours",
                  "Protection militaire",
                  "Pacte secret",
                ].includes(c)
              ? "Alliance"
              : undefined;
      if (kind)
        connect(s, {
          from: h.id,
          to: other.id,
          kind,
          tick: e.tick,
          hidden: c === "Pacte secret",
          witnesses: a.witnesses,
        });
    }
  }
  if (a.trait && h.character[a.trait] !== undefined)
    h.character[a.trait] = norm(trait(h, a.trait) + a.drift, 5);
  h.population = norm(h.population + a.population, 1e12);
  const wartimePact =
    historical &&
    other &&
    ["Alliance", "Fédération"].includes(e.plot?.agreement || e.act) &&
    s.links.some(
      (p) =>
        p.kind === "Guerre" &&
        [p.from, p.to].includes(h.id) &&
        [p.from, p.to].includes(other.id),
    );
  if (!wartimePact && (isTreaty(e.act) || e.plot?.agreement) && other) {
    connect(s, {
      from: h.id,
      to: other.id,
      kind: e.plot?.agreement || e.act,
      hidden: e.private,
      witnesses: a.witnesses,
      tick: e.tick,
    });
    if (e.act === "Absorption") {
      other.enabled = false;
      h.population = norm(h.population + other.population, 1e12);
      other.population = 0;
      other.leader = "";
      for (const m of other.members)
        if (!h.members.some((p) => p.who === m.who))
          h.members.push({ ...m, privileged: false });
    }
  }
  const l = citizen(s, a.subject),
    p = citizen(s, a.partner);
  if (a.child) {
    const child = structuredClone(a.child);
    s.lives.push(child);
    census.get(s)?.set(child.who, child);
    const families = offspring.get(s);
    if (families) remember(families, child);
    const kin = {
      ...member(child.who),
      role:
        e.plot?.hire?.skill ||
        (e.act === "Recrutement" ? "Recrue" : "Descendance"),
      loyalty: e.plot?.loyalty ?? 3,
      influence: 10,
    };
    if (!h.members.some((m) => m.who === child.who)) h.members.push(kin);
  }
  if (e.dyn) {
    const d = e.dyn;
    if (a.child && d.affiliations && !d.affiliations.includes(h.id))
      h.members = h.members.filter((m) => m.who !== a.child!.who);
    applyDeed(s, e, h, (child) => {
      const families = offspring.get(s);
      if (families) remember(families, child);
    });
    if (other && other !== h) {
      if (
        d.kind === "Union" ||
        (d.kind === "Adoption" && d.form === "Diplomatique")
      ) {
        const tie = d.pact?.alliance;
        const kind =
          tie === "Accord commercial"
            ? "Contrat"
            : tie === "Protection"
              ? "Protectorat"
              : "Alliance";
        if (
          tie !== "Aucun" &&
          !s.links.some(
            (p) =>
              pair(p.from, p.to) === pair(h.id, other.id) &&
              p.kind === "Guerre",
          )
        )
          connect(s, {
            from: h.id,
            to: other.id,
            kind,
            hidden: e.private,
            tick: e.tick,
            witnesses: a.witnesses,
          });
      }
      if (
        d.kind === "Séparation" &&
        d.pact?.divorce !== "Maintenir le traité"
      ) {
        s.links = s.links.filter(
          (p) =>
            pair(p.from, p.to) !== pair(h.id, other.id) ||
            !(
              [
                "Mariage politique",
                "Alliance",
                "Contrat",
                "Protectorat",
              ].includes(p.kind) &&
              p.witnesses.includes(d.who!) &&
              p.witnesses.includes(d.to!)
            ),
        );
      }
    }
  }
  if (l) {
    if (e.act === "Décès") {
      l.died = e.tick;
      h.population = Math.max(0, h.population - 1);
      const heir = citizen(s, a.partner);
      if (heir && !e.dyn?.shares) {
        heir.wealth += l.wealth;
        l.wealth = 0;
      }
      const widow = citizen(s, l.partner);
      if (widow) widow.partner = "";
      l.partner = "";
      for (const g of s.houses) {
        if (g.leader === l.who) g.leader = "";
        for (const r of g.records)
          if (r.keeper === l.who) {
            r.keeper = "";
            if (!r.inside && !r.public && !r.secret && !r.historical)
              r.lost = true;
          }
      }
    }
    if ((e.act === "Mariage" || e.act === "Mariage politique") && p) {
      l.partner = p.who;
      p.partner = l.who;
    }
    if (e.act === "Séparation" && p) {
      l.partner = "";
      p.partner = "";
    }
  }
  if (a.successor) h.leader = a.successor;
  if (e.act === "Extinction") h.enabled = false;
  if (a.split) {
    const split = structuredClone(a.split);
    s.houses.push(split);
    h.members = h.members.filter(
      (m) => !split.members.some((n) => n.who === m.who),
    );
    connect(s, {
      from: h.id,
      to: split.id,
      kind: "Branche",
      hidden: e.private,
      witnesses: a.witnesses,
      tick: e.tick,
    });
  }
  if (e.scars) applyScars(s, e);
  const r = h.records.find((r) => r.id === a.record);
  if (r) {
    if (e.act === "Perte") r.lost = true;
    if (e.act === "Redécouverte" || e.plot?.status === "Terminée")
      r.lost = false;
    if (e.act === "Transmission") r.keeper = a.subject;
    if (e.act === "Falsification") r.historical = a.version;
    if (e.act === "Vol" && other)
      other.records.push({
        ...r,
        id: e.id,
        keeper: other.leader,
        personal: "",
        truth: "",
      });
  }
}
// The journal is authoritative. Rebuilding at a cursor never applies a later outcome.
export function snapshot(w: World, t = w.tick): State {
  const through = Math.max(0, Math.min(t, w.tick));
  const at = dayAt(w, through);
  const { houses, lives, links } = structuredClone(w.society);
  const s = {
    houses: houses.filter((h) => h.since <= through),
    lives,
    links: links.filter(
      (l) => l.tick <= through && (l.until ?? Infinity) >= at,
    ),
    at,
    tick: through,
  };
  const families = new Map<string, Life[]>();
  for (const l of lives) remember(families, l);
  offspring.set(s, families);
  census.set(s, new Map(lives.map((l) => [l.who, l])));
  for (const e of w.log)
    if (e.tick < through && (e.affair || e.lived || e.echo))
      applyAffair(s, e, !!w.era && e.tick >= w.era.since);
  for (const h of s.houses)
    h.records = h.records.filter((r) => r.since <= through);
  return s;
}
function knows(s: State, h: string, id: string, at: number) {
  return (
    id === h ||
    s.houses
      .find((x) => x.id === h)
      ?.members.some(
        (m) =>
          m.who === id &&
          m.privileged &&
          (m.start ?? -Infinity) <= at &&
          (m.end ?? Infinity) >= at,
      )
  );
}
export function visibleLinks(s: State, view: View, pov: string) {
  return s.links.filter(
    (l) =>
      view === "Réelle" ||
      (view === "Secrète"
        ? l.hidden
        : !l.hidden ||
          (view === "Point de vue" &&
            (l.witnesses.includes(pov) || pov === l.from))),
  );
}
export function visibleEvents(
  w: World,
  through: number,
  view: View,
  pov: string,
) {
  return w.log.filter(
    (e) =>
      e.tick < through &&
      (view === "Réelle" ||
        (view === "Secrète"
          ? e.private
          : !e.private ||
            (view === "Point de vue" &&
              (e.saga
                ? e.saga.witnesses.includes(pov)
                : e.plot
                  ? e.plot.knows.includes(pov)
                  : e.affair
                    ? (!e.court && e.affair.house === pov) ||
                      e.affair.witnesses.includes(pov)
                    : [e.actor, e.target].includes(pov))))),
  );
}
export function archiveContext(
  w: World,
  tick: number,
  pov: string,
  audience: string[] = [],
) {
  const s = snapshot(w, tick);
  const entries: { text: string; allowed: boolean }[] = [];
  if (w.dynasty?.court !== undefined) {
    const affiliated = new Set(
      s.houses
        .filter((h) => h.id === pov || roster(s, h).some((m) => m.who === pov))
        .map((h) => h.id),
    );
    for (let i = w.log.length - 1; i >= 0 && entries.length < 4; i--) {
      const e = w.log[i],
        c = e.court;
      if (
        !c ||
        !valid(e) ||
        e.tick >= s.tick ||
        e.private ||
        (!affiliated.has(c.home) && ![c.candidate, c.speaker].includes(pov))
      )
        continue;
      entries.push({ text: e.what, allowed: true });
    }
  }
  for (const h of s.houses)
    for (const r of h.records) {
      if (r.lost) continue;
      const belongs = (id: string) =>
        h.id === id || roster(s, h).some((m) => m.who === id);
      entries.push({ text: r.historical || r.public, allowed: true });
      if (belongs(pov))
        entries.push({
          text: r.inside,
          allowed: audience.length > 0 && audience.every(belongs),
        });
      if (knows(s, h.id, pov, s.at))
        entries.push({ text: r.secret, allowed: false });
      if (pov && pov === r.keeper)
        entries.push({ text: r.personal, allowed: false });
    }
  // Only the account transmitted by the speaker’s own group can feed a conversation.
  // Limit context to recent distinct memories and keep the author’s motives out.
  if (w.era) {
    const groups = s.houses.filter(
      (h) =>
        h.enabled && (h.id === pov || roster(s, h).some((m) => m.who === pov)),
    );
    entries.push(
      ...memories(w, s.tick, pov, new Set(groups.map((g) => g.id)), audience),
    );
    const sent = new Set<string>();
    for (let i = w.log.length - 1; i >= 0 && sent.size < 5; i--) {
      const e = w.log[i],
        x = e.history;
      if (!x || !x.versionA || !valid(e) || e.private || e.tick >= s.tick)
        continue;
      const group = groups.find((g) => x.pair.includes(g.id));
      if (!group) continue;
      const account = x.pair[0] === group.id ? x.versionA : x.versionB;
      if (!account || sent.has(x.motive)) continue;
      sent.add(x.motive);
      entries.push({
        text:
          group.name +
          " · an " +
          (x.year + 1) +
          " · " +
          x.motive +
          " — " +
          account,
        allowed: true,
      });
    }
  }
  return entries.filter((m) => m.text.trim());
}
export function archiveTexts(w: World, tick: number, pov: string) {
  return archiveContext(w, tick, pov).map((m) => m.text);
}
