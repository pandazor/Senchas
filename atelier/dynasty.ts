import {
  courtAgenda,
  litigation,
  onCourt,
  duel,
  slate,
  balance,
  attachResult,
  canFight,
  urgesWar,
} from "./court";
import { type Book } from "./model";
import {
  type World,
  type Incident,
  event,
  dayAt,
  shift,
  slots,
  units,
} from "./worldModel";
import {
  type State,
  snapshot,
  age,
  elapsedYears,
  citizen,
  roster,
  rule,
  personName,
  valid,
  childrenOf,
} from "./society";
import { type House, type Life, affair, house, life } from "./societyModel";
import {
  type Order,
  type Deed,
  type Claim,
  type Law,
  pact,
  type PactTerms,
} from "./dynastyModel";
import {
  ledger,
  pair,
  policy,
  dynastic,
  kin,
  free,
  rank,
  estate,
  consent,
  hostility,
  ancestors,
  origin,
} from "./lineage";
import { register } from "./horizons";
import { projection } from "./indexes";
import { relate } from "./evolution";

export function enable(b: Book, w: World) {
  if (w.pending || w.dynasty || !w.society.generations) return false;
  if (w.tick >= slots(w)) {
    const end = shift(
      w.clock,
      w.end,
      w.clock === "Année" ? 1 : w.clock === "Date" ? 365 : w.society.yearDays,
    );
    if (!slots({ ...w, end })) return false;
    w.end = end;
  }
  w.dynasty = { since: w.tick, opening: [] };
  if (b.format < 17) b.format = 17;
  w.mode = w.plots.creation = w.saga.director = "B";
  return true;
}
export function openCourt(b: Book, w: World) {
  if (w.pending || !w.society.generations || w.dynasty?.court !== undefined)
    return false;
  if (!w.dynasty && !enable(b, w)) return false;
  if (w.tick >= slots(w)) {
    const end = shift(
      w.clock,
      w.end,
      w.clock === "Année" ? 1 : w.clock === "Date" ? 365 : w.society.yearDays,
    );
    if (!slots({ ...w, end })) return false;
    w.end = end;
  }
  if (b.format < 18) b.format = 18;
  w.dynasty!.court = w.tick;
  w.mode = w.plots.creation = w.saga.director = "B";
  return true;
}
const courtLog = projection(
  () => ({
    orders: new Set<number>(),
    blocked: new Map<string, number>(),
    last: new Map<string, number>(),
  }),
  (v, e) => {
    const d = e.dyn;
    if (!d) return;
    if (d.order !== undefined) v.orders.add(d.order);
    if (e.kind === "Auteur") v.blocked.set(d.home, e.tick);
    if (valid(e)) v.last.set(d.home + "-" + d.kind, e.tick);
  },
);
function note(
  w: World,
  s: State,
  d: Deed,
  what: string,
  why: string,
  act: string = d.kind,
): Incident {
  const hidden = d.form === "Secrète";
  return event.parse({
    id: crypto.randomUUID(),
    tick: w.tick,
    at: dayAt(w),
    actor: d.home,
    target: d.other || "",
    place: "",
    what,
    why,
    act,
    major: true,
    private: hidden,
    score: 85,
    result: "Réussite",
    kind: "Génération",
    dyn: d,
    affair: affair.parse({
      house: d.home,
      other: d.other || "",
      subject: d.who || "",
      partner: d.to || "",
      automatic: true,
      outcome: what,
      witnesses: [
        ...new Set(
          [d.who, d.to, d.rival, d.keeper, d.office, ...(d.seats ?? [])].filter(
            Boolean,
          ),
        ),
      ],
    }),
  });
}
function can(h: House, act: House["blocked"][number]) {
  return h.enabled && !h.shield && !h.blocked.includes(act);
}
function willing(b: Book, w: World, s: State, l: Life, other: Life) {
  const f = relate(b, l.who, other.who, {
    path: w.path,
    tick: w.tick,
    at: dayAt(w),
  });
  return (
    f.Haine < 4 &&
    consent(w, s, l) + f.Amour + f.Loyauté - f.Haine - f.Peur * 0.5 >= 1
  );
}
function diplomatic(s: State, h: House, g: House) {
  return (
    h.id !== g.id &&
    !s.links.some(
      (p) => p.kind === "Guerre" && pair(p.from, p.to) === pair(h.id, g.id),
    )
  );
}
function adopt(s: State, h: House, g: House | undefined, d: Deed) {
  const l = policy(s, h),
    other = l.origin;
  const rights = g && g !== h ? policy(s, g).origin : "Cumulables";
  const informal = d.form === "Tutelle" || d.form === "Honorifique";
  d.affiliations = d.form === "Tutelle" ? [] : [h.id];
  d.excluded = [];
  if (other === "Conservés" && g && g !== h && !informal) d.excluded.push(h.id);
  if (
    g &&
    g !== h &&
    !informal &&
    (other === "Perdus" || rights === "Perdus") &&
    rights !== "Conservés"
  )
    d.excluded.push(g.id);
}
function decorateUnion(e: Incident, h: House, g: House, p: PactTerms) {
  const a = e.affair!;
  if (h !== g) {
    a.changes.Richesse = -p.dot;
    a.impact.Richesse = p.dot;
  }
  a.changes.Stabilité = 2;
  e.dyn!.pact = p;
}
export function contract(
  b: Book,
  w: World,
  s: State,
  input: Order,
): Incident | undefined {
  if (!w.dynasty || w.tick >= slots(w) || !w.society.generations) return;
  const d: Deed = { ...input },
    h = s.houses.find((x) => x.id === d.home);
  if (!h?.enabled || h.shield) return;
  const g = d.other ? s.houses.find((x) => x.id === d.other) : undefined;
  if (d.other && (!g || !g.enabled || g.shield)) return;
  const has = (group: House, id: string) =>
    roster(s, group).some((m) => m.who === id);
  const p = citizen(s, d.who || ""),
    q = citizen(s, d.to || "");
  if (d.kind === "Loi" && d.law && can(h, "Réforme")) {
    if (
      [d.law.will, d.law.seat, d.law.property, d.law.keeper].some(
        (id) => id && (!has(h, id) || !free(w, s, id)),
      )
    )
      return;
    return note(
      w,
      s,
      d,
      h.name + " · " + d.law.system,
      d.law.will && d.law.testament
        ? "Testament en faveur de " + personName(s, d.law.will)
        : "Les règles s’appliquent aux successions à venir.",
    );
  }
  if (d.kind === "Verdict") return settle(w, s, h, input);
  if (!p || !free(w, s, p.who) || !has(h, p.who)) return;
  if (
    d.kind === "Révélation" &&
    ledger(s).sealed.has(p.who) &&
    can(h, "Redécouverte")
  ) {
    const prior = ledger(s)
      .adoptions.get(p.who)
      ?.find((x) => x.form === "Secrète");
    if (!prior || prior.home !== h.id) return;
    return note(
      w,
      s,
      { ...d, other: prior.other },
      "Origines révélées · " + p.name,
      "Le conseil authentifie le dossier d’adoption. Les droits d’origine sont réexaminés. Filiation connue · " +
        (origin(s, p.who)
          .map((id) => personName(s, id))
          .join(" et ") || "non renseignée"),
    );
  }
  if (
    d.kind === "Renonciation" &&
    policy(s, h).renounce &&
    can(h, "Succession") &&
    free(w, s, p.who, true) &&
    p.who !== h.leader &&
    !ledger(s).renounced.has(pair(h.id, p.who))
  )
    return note(w, s, d, p.name + " renonce à ses droits", h.name);
  if (
    d.kind === "Revendication" &&
    can(h, "Succession") &&
    !ledger(s).disputes.has(h.id)
  ) {
    const claim = ledger(s).pretenders.get(h.id);
    if (
      claim?.dyn?.rival !== p.who ||
      !h.leader ||
      p.who === h.leader ||
      !free(w, s, p.who, true)
    )
      return;
    return reopen(w, s, h, claim);
  }
  if (!q || q === p || !free(w, s, q.who) || !free(w, s, p.who, true)) return;
  if (
    d.kind === "Naissance" &&
    p.partner === q.who &&
    q.partner === p.who &&
    can(h, "Naissance") &&
    rule(w, p).birth &&
    rule(w, q).birth &&
    free(w, s, q.who, true)
  ) {
    const child = life(crypto.randomUUID(), "Élian", 0);
    child.born = w.tick;
    child.wealth = 0;
    child.parents = [p.who, q.who];
    child.race = p.race;
    const e = note(
      w,
      s,
      d,
      "Naissance dans la maison de " + p.name,
      p.name + " et " + q.name + " accueillent un enfant.",
    );
    e.affair!.child = child;
    e.affair!.population = 1;
    newChild(s, h, e);
    e.dyn!.order = input.order;
    e.what = "Naissance de " + child.name;
    return e;
  }
  if (d.kind === "Adoption") {
    if (
      !can(h, "Adoption") ||
      !rule(w, p).adoption ||
      !rule(w, q).adoption ||
      (g && (!can(g, "Adoption") || !has(g, q.who)))
    )
      return;
    const v = ledger(s);
    if (
      (v.adoptions.get(q.who) ?? []).some(
        (x) => x.home === h.id && x.kind === "Adoption",
      ) ||
      ancestors(s, p.who).has(q.who) ||
      p.partner === q.who ||
      q.parents.includes(p.who) ||
      age(w, p, s.tick) <= age(w, q, s.tick)
    )
      return;
    d.form ??= "Familiale";
    adopt(s, h, g, d);
    const e = note(
      w,
      s,
      d,
      d.form + " · " + p.name + " accueille " + q.name,
      d.form === "Tutelle"
        ? "Garde sans filiation ni droits successoraux."
        : d.form === "Honorifique"
          ? "Appartenance sans droit automatique."
          : "Droits d’origine · " + policy(s, h).origin,
      "Adoption",
    );
    if (d.form === "Diplomatique" && g && diplomatic(s, h, g)) {
      e.affair!.impact.Stabilité = 4;
      e.affair!.changes.Influence = 4;
    }
    return e;
  }
  if (
    d.kind === "Séparation" &&
    p.partner === q.who &&
    can(h, "Séparation") &&
    (!g || can(g, "Séparation"))
  ) {
    const previous = ledger(s).unions.get(p.who);
    const e = note(
      w,
      s,
      { ...d, pact: previous?.pact },
      p.name + " et " + q.name + " se séparent",
      previous?.pact?.divorce || "Les droits des enfants sont maintenus.",
    );
    if (g && previous?.pact?.divorce === "Restituer la dot") {
      const refund = Math.min(
        previous.pact.dot,
        (previous.home === h.id ? g : h).stock.Richesse ?? 0,
        100 - ((previous.home === h.id ? h : g).stock.Richesse ?? 0),
      );
      e.affair!.changes.Richesse = previous.home === h.id ? refund : -refund;
      e.affair!.impact.Richesse = -e.affair!.changes.Richesse;
    }
    return e;
  }
  if (
    d.kind !== "Union" ||
    !g ||
    !has(g, q.who) ||
    !free(w, s, q.who, true) ||
    p.partner ||
    q.partner ||
    !rule(w, p).marriage ||
    !rule(w, q).marriage ||
    kin(s, p, q) ||
    !can(h, "Mariage") ||
    !can(g, "Mariage") ||
    !can(h, "Mariage politique") ||
    !can(g, "Mariage politique") ||
    !diplomatic(s, h, g)
  )
    return;
  const terms = d.pact ?? pact.parse({});
  if (
    terms.dot > (h.stock.Richesse ?? 0) ||
    terms.dot > 100 - (g.stock.Richesse ?? 0)
  )
    return;
  if (!willing(b, w, s, p, q) || !willing(b, w, s, q, p))
    return note(
      w,
      s,
      { ...d, kind: "Refus" },
      "Union refusée · " + p.name + " et " + q.name,
      "Attachement, peur ou hostilité incompatibles avec cette alliance.",
      "Refus de mariage",
    );
  const e = note(
    w,
    s,
    d,
    p.name + " épouse " + q.name,
    terms.home + " · " + terms.alliance + " · dot de " + terms.dot,
    "Mariage politique",
  );
  decorateUnion(e, h, g, terms);
  return e;
}
export function request(b: Book, w: World, d: Order) {
  if (w.pending) return false;
  const e = contract(b, w, snapshot(w), d);
  if (e) w.pending = e;
  return !!e;
}
function newChild(s: State, h: House, e: Incident) {
  const a = e.affair!,
    p = a.child!,
    union = ledger(s).unions.get(a.subject),
    terms = union?.pact;
  const d: Deed = {
    kind: e.act === "Adoption" ? "Adoption" : "Naissance",
    home: h.id,
    who: a.subject,
    to: p.who,
    affiliations: [h.id],
  };
  if (p.adopted) {
    d.form = "Familiale";
    adopt(s, h, undefined, d);
  } else if (
    terms &&
    union?.other &&
    a.partner &&
    [union.who, union.to].includes(a.partner)
  ) {
    d.affiliations =
      terms.home === "Deux maisons"
        ? [union.home, union.other]
        : [terms.home === "Première maison" ? union.home : union.other];
    if (!terms.titles) d.excluded = [union.home, union.other];
    if (terms.name.trim()) p.name += " " + terms.name.trim();
    p.education = d.affiliations.map((id) => personName(s, id)).join(" et ");
  }
  e.dyn = d;
}
function death(w: World, s: State, h: House, e: Incident) {
  const a = e.affair!,
    p = citizen(s, a.subject)!;
  const v = ledger(s);
  const homes = s.houses.filter(
    (g) => g.enabled && g.leader === p.who && dynastic(s, g),
  );
  const home = homes[0] ?? h;
  const shares = rule(w, p).inherit ? estate(w, s, home, p) : [];
  const desc = childrenOf(s, p.who)
    .filter((x) => free(w, s, x.who))
    .sort((a, b) => age(w, b) - age(w, a));
  const claimant = [...v.pretenders.values()].find(
    (c) => c.dyn?.rival === p.who,
  );
  e.dyn = {
    kind: "Patrimoine",
    home: h.id,
    who: p.who,
    shares,
    seats: homes.map((g) => g.id),
    rival: claimant ? desc[0]?.who : undefined,
    root: claimant?.id,
  };
  a.partner = shares[0]?.id || "";
  a.outcome =
    shares
      .map((x) => personName(s, x.id) + " hérite de " + x.amount)
      .join(" · ") || "Aucun héritier admissible";
  if (claimant && desc.length)
    a.outcome += " · " + desc[0].name + " hérite aussi de la revendication";
}
export function prepare(w: World, s: State, e: Incident, b: Book) {
  const a = e.affair;
  if (!w.dynasty || !a || e.dyn || !valid(e)) return;
  const h = s.houses.find((x) => x.id === a.house);
  if (!h) return;
  if (
    e.act === "Décès" &&
    (dynastic(s, h) ||
      s.houses.some((g) => dynastic(s, g) && g.leader === a.subject) ||
      [...ledger(s).pretenders.values()].some(
        (t) => t.dyn?.rival === a.subject,
      ))
  ) {
    death(w, s, h, e);
    return;
  }
  if (a.child && ["Adoption", "Naissance"].includes(e.act)) {
    newChild(s, h, e);
    return;
  }
  if (e.act === "Séparation") {
    const prev = ledger(s).unions.get(a.subject);
    const g = prev?.other === h.id ? prev.home : prev?.other;
    const divorce = contract(b, w, s, {
      kind: "Séparation",
      home: h.id,
      other: g,
      who: a.subject,
      to: a.partner,
    });
    if (divorce) {
      e.dyn = divorce.dyn;
      a.other = g || "";
      Object.assign(a.changes, divorce.affair!.changes);
      Object.assign(a.impact, divorce.affair!.impact);
    } else if (prev) {
      e.result = "Échec";
      a.outcome = "Séparation interdite.";
    }
  }
  if (["Mariage politique", "Mariage"].includes(e.act)) {
    const p = citizen(s, a.subject),
      q = citizen(s, a.partner);
    if (
      !p ||
      !q ||
      !willing(b, w, s, p, q) ||
      !willing(b, w, s, q, p) ||
      !can(h, "Mariage") ||
      !free(w, s, p.who, true) ||
      !free(w, s, q.who, true) ||
      kin(s, p, q)
    ) {
      e.result = "Échec";
      a.outcome = "L’union est refusée.";
      return;
    }
    e.dyn = {
      kind: "Union",
      home: h.id,
      other: a.other,
      who: p.who,
      to: q.who,
      pact: pact.parse({}),
    };
  }
}

function appoint(
  w: World,
  s: State,
  h: House,
  d: Deed,
  c: Claim,
  l: Law,
  act = "Succession",
) {
  const departed = ["Exil", "Scission"].includes(d.choice ?? "")
    ? d.rival
    : undefined;
  const current = new Set(roster(s, h).map((m) => m.who));
  const pool = (d.claims ?? []).filter(
    (x) =>
      x.id !== departed &&
      (x.id === c.id || current.has(x.id)) &&
      free(w, s, x.id, true),
  );
  d.who = c.id;
  const adult = (id: string) => pool.some((t) => t.id === id && !t.minor);
  const office = pool
    .filter((x) => !x.minor)
    .sort((a, b) => b.army - a.army)[0];
  d.office =
    d.choice === "Codirection" && d.rival
      ? d.rival
      : adult(l.seat)
        ? l.seat
        : (office?.id ?? c.id);
  d.keeper = adult(l.keeper) ? l.keeper : c.id;
  const e = note(
    w,
    s,
    d,
    h.name + " · " + personName(s, c.id) + " prend la direction",
    d.choice || c.reason,
    act,
  );
  const a = e.affair!;
  a.successor = c.id;
  a.witnesses = Array.from(new Set([...a.witnesses, c.id]));
  a.outcome =
    (d.kind === "Régence"
      ? "Régence pour " + personName(s, d.to!) + " · "
      : "") +
    "Commandement · " +
    personName(s, d.office || c.id) +
    " · Archives et engagements · " +
    personName(s, d.keeper);
  if (d.root) e.causes = [d.root];
  return e;
}
// The author may change who rules without changing the order of succession.
export function reconsider(
  b: Book,
  w: World,
  who: string,
  choice?: Order["choice"],
) {
  const initial = w.pending,
    old = initial?.dyn;
  if (
    !old ||
    !old.claims ||
    !["Succession", "Majorité", "Régence", "Verdict"].includes(old.kind)
  )
    return false;
  const s = snapshot(w),
    h = s.houses.find((g) => g.id === old.home);
  if (!h || !can(h, "Succession")) return false;
  let next: Incident | undefined;
  if (old.kind === "Verdict") {
    next = contract(b, w, s, {
      kind: "Verdict",
      home: h.id,
      who,
      choice: choice ?? old.choice,
    });
  } else {
    const eligible = rank(w, s, h, old.former || "").find(
      (c) => c.id === who && !c.minor,
    );
    if (!eligible) return false;
    next = appoint(
      w,
      s,
      h,
      {
        kind: old.kind,
        home: h.id,
        former: old.former,
        to: old.to,
        claims: old.claims,
      },
      eligible,
      policy(s, h),
    );
  }
  if (!next) return false;
  if (w.era) register(w, next, s);
  if (next.affair && initial.affair)
    next.affair.directed = initial.affair.directed;
  w.pending = next;
  return true;
}
function claimCase(
  w: World,
  s: State,
  h: House,
  former: string,
  pool: Claim[],
  kind: "Contestation" | "Revendication",
  root?: string,
) {
  const a = pool[0],
    r = pool[1];
  const other = r.backer || a.backer || undefined;
  const d: Deed = {
    kind,
    home: h.id,
    former,
    who: a.id,
    rival: r.id,
    other,
    root,
    claims: pool,
    until: elapsedYears(w) + 1,
  };
  const e = note(
    w,
    s,
    d,
    "Succession disputée · " + h.name,
    personName(s, a.id) +
      " et " +
      personName(s, r.id) +
      " revendiquent la direction.",
  );
  e.affair!.changes.Stabilité = -6;
  if (root) e.causes = [root];
  return e;
}
function reopen(w: World, s: State, h: House, claim: Incident) {
  const rival = claim.dyn?.rival;
  if (
    !rival ||
    !h.leader ||
    rival === h.leader ||
    !free(w, s, rival, true) ||
    !free(w, s, h.leader, true)
  )
    return;
  const pool = rank(w, s, h, "");
  const a = pool.find((c) => c.id === h.leader),
    r = pool.find((c) => c.id === rival);
  if (a && r)
    return claimCase(
      w,
      s,
      h,
      "",
      [a, r, ...pool.filter((x) => x !== a && x !== r)],
      "Revendication",
      claim.id,
    );
}
function succession(w: World, s: State, h: House) {
  const v = ledger(s),
    l = policy(s, h),
    reg = v.regents.get(h.id),
    former = reg?.former || v.vacancies.get(h.id) || "";
  if (!can(h, "Succession") || v.disputes.has(h.id)) return;
  if (h.leader && !reg) return;
  const pool = onCourt(w) ? slate(w, s, h, former) : rank(w, s, h, former);
  const preferred = reg && pool.find((c) => c.id === reg.to);
  const top = preferred ?? pool[0];
  if (!top) return;
  if (reg && preferred && h.leader && preferred.minor) return;
  const d: Deed = {
    home: h.id,
    kind: reg ? "Majorité" : "Succession",
    former,
    claims: pool,
  };
  if (top.minor) {
    const adult = pool
      .filter((c) => !c.minor)
      .sort((a, b) => b.support - a.support)[0];
    if (!adult) return;
    d.kind = "Régence";
    d.to = top.id;
    return appoint(w, s, h, d, adult, l);
  }
  const backed = onCourt(w) && !reg ? duel(w, s, h, pool) : undefined;
  const rival =
    backed ??
    pool.find(
      (x) =>
        x !== top &&
        !x.minor &&
        x.ambition >= 80 &&
        (x.army >= top.army ||
          x.support >= top.support ||
          x.legitimacy >= top.legitimacy ||
          x.id === reg?.who),
    );
  if (
    rival &&
    (!reg || rival.id === reg.who) &&
    (backed ||
      rival.id === reg?.who ||
      hostility(h) >= 6 ||
      rival.ambition === 100)
  ) {
    return claimCase(
      w,
      s,
      h,
      former,
      [top, rival, ...pool.filter((c) => c !== top && c !== rival)],
      "Contestation",
    );
  }
  return appoint(w, s, h, d, top, l);
}
export function settlements(s: State, h: House, prior: Incident, w?: World) {
  const d = prior.dyn!,
    g = s.houses.find((x) => x.id === d.other && x.enabled && !x.shield);
  const values: NonNullable<Order["choice"]>[] = [
    "Accord",
    "Partage",
    "Codirection",
    "Exil",
    "Prise de pouvoir",
  ];
  if (
    can(h, "Scission") &&
    s.houses.length < 30 &&
    h.members.some((m) => m.who === d.rival)
  )
    values.push("Scission");
  if (w && onCourt(w)) {
    if (canFight(w, h, g)) {
      values.push("Guerre civile");
      if (g) values.push("Intervention étrangère");
    }
    if (w.era?.scars?.upheavals === false)
      values.splice(values.indexOf("Exil"), 1);
  } else if (g && can(h, "Guerre") && can(g, "Guerre"))
    values.push("Intervention étrangère", "Guerre civile");
  if (
    g &&
    can(h, "Absorption") &&
    can(g, "Absorption") &&
    diplomatic(s, h, g) &&
    g.family &&
    h.family &&
    g.members.some((m) => m.who === d.who) &&
    s.links.some(
      (p) =>
        ["Alliance", "Mariage politique", "Branche"].includes(p.kind) &&
        pair(p.from, p.to) === pair(h.id, g.id),
    )
  )
    values.push("Réunification");
  return values;
}
function settle(w: World, s: State, h: House, input?: Order) {
  const v = ledger(s),
    prior = v.disputes.get(h.id),
    l = policy(s, h);
  if (!prior || !can(h, "Succession")) return;
  const old = prior.dyn!,
    choices = settlements(s, h, prior, w);
  const enhanced = onCourt(w),
    state = enhanced ? litigation(w, h) : undefined;
  const available = (
    enhanced
      ? slate(w, s, h, old.former || "")
      : rank(w, s, h, old.former || "")
  ).filter((x) => !x.minor);
  const first = available.find((x) => x.id === old.who) ?? available[0];
  if (!first) return;
  const race = enhanced ? balance(w, s, h, available) : [];
  const rival =
    race.find((x) => x.id !== first.id) ??
    available.find((x) => x.id === old.rival && x !== first);
  const sum = (c: Claim) =>
    c.army + c.popularity + c.support + c.money + c.ambition;
  const stronger = !!rival && sum(rival) > sum(first) + 45;
  let choice =
    input?.choice ??
    (rival && hostility(h) > 5 && choices.includes("Guerre civile")
      ? "Guerre civile"
      : stronger
        ? "Prise de pouvoir"
        : rival && rival.ambition >= 80 && choices.includes("Scission")
          ? "Scission"
          : "Accord");
  if (state && !input?.choice && rival) {
    const margin = race[0].force - race[1].force;
    const amicable = state.cease || hostility(h) < 6;
    choice = amicable
      ? "Codirection"
      : margin > 50
        ? race[0].id === first.id
          ? "Accord"
          : "Prise de pouvoir"
        : choices.includes("Guerre civile") && urgesWar(w, h, margin)
          ? "Guerre civile"
          : "Partage";
  }
  if (!choices.includes(choice)) return;
  if (!rival) choice = "Accord";
  const win = input?.who
    ? available.find((c) => c.id === input.who)
    : enhanced && !input?.choice && race[0]
      ? race[0]
      : choice === "Prise de pouvoir" && rival
        ? rival
        : first;
  if (!win) return;
  const other =
    rival && rival !== win ? rival : first !== win ? first : undefined;
  const d: Deed = {
    kind: "Verdict",
    home: h.id,
    former: old.former,
    other: old.other,
    choice,
    root: prior.id,
    rival: other?.id,
    claims: enhanced ? available : old.claims,
  };
  if (
    d.other &&
    !s.houses.some((g) => g.id === d.other && g.enabled && !g.shield)
  )
    delete d.other;
  if (
    d.choice === "Réunification" &&
    (!d.other ||
      !s.houses
        .find((g) => g.id === d.other)
        ?.members.some((m) => m.who === win.id))
  )
    return;
  const e = appoint(
      w,
      s,
      h,
      d,
      win,
      l,
      choice === "Réunification" ? "Absorption" : "Succession",
    ),
    a = e.affair!;
  if (choice === "Accord" || choice === "Codirection") a.changes.Stabilité = 8;
  if (choice === "Exil" || choice === "Prise de pouvoir")
    a.changes.Légitimité = -12;
  if (choice === "Guerre civile" || choice === "Intervention étrangère") {
    a.changes.Stabilité = -25;
    a.impact.Stabilité = -5;
    e.why =
      choice +
      " · les deux camps sollicitent leurs alliés. Les trêves restent applicables.";
  }
  if (choice === "Scission" && other) {
    const m = h.members.find((x) => x.who === other.id);
    if (!m) return;
    const branch = house(
      crypto.randomUUID(),
      h.name + " · " + personName(s, other.id),
      "Famille",
    );
    branch.since = w.tick;
    branch.leader = other.id;
    branch.members = [{ ...m }];
    branch.population = Math.floor(h.population / 2);
    branch.stock = {
      ...h.stock,
      Richesse: Math.floor((h.stock.Richesse ?? 0) / 2),
    };
    a.changes.Richesse = -(branch.stock.Richesse ?? 0);
    a.population = -branch.population;
    a.split = branch;
    d.other = branch.id;
  }
  if (enhanced) attachResult(w, s, h, e);
  return e;
}
// The provisional victor can lose the seat during a campaign.
function warEnd(w: World, s: State, h: House) {
  const state = litigation(w, h),
    battle = state.battle;
  if (!battle || state.blocked) return;
  const elapsed = elapsedYears(w) - elapsedYears(w, battle.tick);
  const g = s.houses.find((g) => g.id === battle.dyn?.other);
  const treaty = state.peace || !canFight(w, h, g);
  if (!treaty && elapsed < 3) return;
  const c = battle.court!;
  const list = rank(w, s, h, "", [c.candidate, c.target!]).filter(
    (p) => !p.minor,
  );
  const sides = balance(
    w,
    s,
    h,
    list.filter((p) => [c.candidate, c.target].includes(p.id)),
  );
  const won = sides[0] ?? list[0];
  if (!won) return;
  const lost = sides[1];
  const decree: Deed = {
    home: h.id,
    kind: "Verdict",
    former: battle.dyn?.former,
    root: battle.id,
    claims: list,
    rival: lost?.id,
    choice: !lost
      ? "Accord"
      : treaty || state.cease || w.era?.scars?.upheavals === false
        ? "Codirection"
        : (citizen(s, won.id)?.honor ?? 0) >= 4
          ? "Partage"
          : "Exil",
  };
  const result = appoint(w, s, h, decree, won, policy(s, h));
  result.affair!.changes.Stabilité = 10;
  attachResult(w, s, h, result, true);
  return result;
}
export function dynastyAgenda(b: Book, w: World, s: State) {
  const dyn = w.dynasty;
  if (!dyn || w.tick < dyn.since || !w.society.generations) return;
  const year = elapsedYears(w),
    clock = units(w),
    log = courtLog(w);
  const span =
    (w.clock === "Année" ? 1 : w.clock === "Date" ? 365 : w.society.yearDays) *
    clock;
  if (
    w.tick > dyn.since + 12 &&
    w.tick % Math.max(1, Math.min(7, Math.floor(span / 12)))
  )
    return;
  s.at = dayAt(w);
  s.tick = w.tick;
  for (const [index, o] of dyn.opening.entries()) {
    const due = elapsedYears(w, dyn.since) + o.after;
    if (log.orders.has(index) || due > year || year > due + 1) continue;
    const e = contract(b, w, s, { ...o, order: index });
    if (e) return e;
  }
  const v = ledger(s);
  for (const h of s.houses) {
    if (
      !h.enabled ||
      h.shield ||
      !dynastic(s, h) ||
      h.blocked.includes("Succession") ||
      w.tick - (log.blocked.get(h.id) ?? -Infinity) < span
    )
      continue;
    const dispute = v.disputes.get(h.id);
    if (onCourt(w)) {
      const action = courtAgenda(b, w, s, h, span);
      if (action) {
        const c = action.court!;
        if (c.scheme === "Mariage clandestin" && c.force > 0) {
          const mate = roster(s, h).find(
            (m) =>
              m.who !== c.speaker &&
              m.who !== c.target &&
              m.who !== h.leader &&
              free(w, s, m.who, true) &&
              !citizen(s, m.who)?.partner,
          );
          const union =
            mate &&
            contract(b, w, s, {
              kind: "Union",
              home: h.id,
              other: h.id,
              who: c.speaker,
              to: mate.who,
              form: "Secrète",
            });
          if (union?.dyn?.kind === "Union") {
            action.dyn = union.dyn;
            action.act = union.act;
            action.affair = union.affair;
            action.what = union.what + " en secret";
          } else {
            action.what = "Le mariage clandestin échoue";
            action.affair!.changes = {};
            c.force = -5;
            c.motive = "Aucune union libre et consentie n’a pu être conclue.";
          }
        }
        return action;
      }
      const state = litigation(w, h);
      if (state.battle) {
        const end = warEnd(w, s, h);
        if (end) return end;
        continue;
      }
      if (state.blocked) continue;
      if (dispute && !state.challenged && year < (dispute.dyn!.until ?? 0) + 2)
        continue;
      if (!dispute && h.leader && (state.coup || state.restoration)) {
        const trigger = (state.restoration ?? state.coup)!;
        const pool = slate(w, s, h, "");
        const a = pool.find((c) => c.id === h.leader && !c.minor),
          r = pool.find((c) => c.id === trigger.court!.candidate && !c.minor);
        if (a && r && r !== a)
          return claimCase(
            w,
            s,
            h,
            "",
            [a, r, ...pool.filter((p) => p !== a && p !== r)],
            "Revendication",
            trigger.id,
          );
      }
    }
    if (dispute) {
      if (year >= (dispute.dyn!.until ?? 0)) {
        const result = settle(w, s, h);
        if (result) return result;
      }
      continue;
    }
    if (!h.leader || v.regents.has(h.id)) {
      const next = succession(w, s, h);
      if (next) return next;
    }
    const claim = v.pretenders.get(h.id);
    if (
      claim &&
      year - elapsedYears(w, claim.tick) >= 40 &&
      year % 31 === 0 &&
      w.tick % span < 7
    ) {
      const incident = reopen(w, s, h, claim);
      if (incident) return incident;
    }
  }
}
// A binding peace term is fulfilled by a concrete act or explicitly renegotiated.
export function bindPromise(
  b: Book | undefined,
  w: World,
  s: State,
  e: Incident,
) {
  const f = e.feud,
    a = e.affair;
  if (!b || !w.dynasty || !a || !f || f.action !== "Respect") return e;
  const marry = f.clauses.includes("Alliance matrimoniale"),
    adopted = f.clauses.includes("Adoption d’un héritier");
  if (!marry && !adopted) return e;
  const left = s.houses.find((x) => x.id === a.house),
    right = s.houses.find((x) => x.id === a.other);
  if (!left || !right) return e;
  for (const m of roster(s, left))
    for (const n of roster(s, right)) {
      const outcome = contract(b, w, s, {
        kind: marry ? "Union" : "Adoption",
        home: left.id,
        other: right.id,
        who: m.who,
        to: n.who,
        form: marry ? undefined : "Diplomatique",
      });
      if (!outcome?.dyn || outcome.dyn.kind === "Refus") continue;
      e.dyn = outcome.dyn;
      a.subject = m.who;
      a.partner = n.who;
      a.witnesses = [...new Set([...a.witnesses, m.who, n.who])];
      f.outcome += " " + outcome.what + ".";
      e.what += " · " + outcome.what;
      return e;
    }
  f.action = "Rupture";
  f.level = 5;
  f.closed = false;
  f.outcome =
    "Aucun accord personnel compatible. La promesse reste sans effet.";
  e.act = "Affaire familiale · Rupture";
  e.what = f.outcome;
  a.changes = { Stabilité: -3 };
  a.impact = { Stabilité: -3 };
  return e;
}
