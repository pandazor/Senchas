import type { Book } from "./model";
import {
  type World,
  type Incident,
  event,
  dayAt,
  slots,
  units,
} from "./worldModel";
import { type House, affair } from "./societyModel";
import {
  type State,
  snapshot,
  roster,
  elapsedYears,
  citizen,
  age,
  rule,
  personName,
  valid,
  trait,
  norm,
} from "./society";
import {
  dynastic,
  free,
  rank,
  ledger,
  hostility,
  pair,
  policy,
} from "./lineage";
import { projection } from "./indexes";
import { relate } from "./evolution";
import { imprints } from "./scarMemory";
import { tuning } from "./horizonModel";
import { politics } from "./horizons";
import { type Move, type CourtEvent, schemes, type Scheme } from "./courtModel";
import type { Claim } from "./dynastyModel";

// The journal is authoritative. A change of allegiance replaces only the promise
// it breaks. A covert patron may retain an incompatible public position.
function bench() {
  return {
    turns: [] as Incident[],
    public: new Map<string, Incident>(),
    secret: new Map<string, Incident>(),
    contest: undefined as Incident | undefined,
    battle: undefined as Incident | undefined,
    peace: undefined as Incident | undefined,
    exile: undefined as Incident | undefined,
    dossier: undefined as Incident | undefined,
    refusals: new Set<string>(),
    veto: -Infinity,
    last: -Infinity,
    cycle: 0,
    defection: undefined as Incident | undefined,
  };
}
type Bench = ReturnType<typeof bench>;
const courts = projection(
  () => new Map<string, Bench>(),
  (by, e) => {
    const c = e.court,
      d = e.dyn;
    if (!c && !d && !e.history?.dynasty) return;
    if (e.history?.dynasty && e.history.stage === "Paix" && valid(e))
      for (const t of by.values())
        if (t.battle?.id === e.history.dynasty) t.peace = e;
    const home = c?.home || d?.home;
    if (!home) return;
    const t = by.get(home) ?? bench();
    by.set(home, t);
    if (!valid(e)) {
      if (c && !c.manual) {
        t.veto = e.tick;
        t.refusals.add(c.stage);
      }
      return;
    }
    if (d?.kind === "Contestation" || d?.kind === "Revendication")
      t.contest = e;
    if (
      d &&
      ["Verdict", "Succession", "Majorité", "Régence"].includes(d.kind)
    ) {
      t.contest = undefined;
      if (c?.stage !== "Guerre") {
        t.cycle++;
        t.refusals.clear();
        t.turns = [];
        t.public.clear();
        t.secret.clear();
        t.last = e.tick;
        t.battle = undefined;
        t.peace = undefined;
        t.defection = undefined;
        if (d.kind === "Verdict") t.exile = undefined;
      }
    }
    if (!c) return;
    if (c.reputation) t.dossier ??= e;
    if (c.stage === "Réhabilitation") {
      t.dossier = undefined;
      return;
    }
    if (c.stage === "Règlement" || c.stage === "Exil") {
      if (c.stage === "Exil") t.exile = e;
      return;
    }
    if (c.stage === "Guerre") t.battle = e;
    if (c.stage === "Défection") t.defection = e;
    if (c.stage === "Retour" && c.force > 0) t.exile = undefined;
    t.turns.push(e);
    t.last = e.tick;
    if (c.stage === "Appui" || (c.stage === "Défection" && c.move)) {
      if (c.move === "Changer de camp") t.secret.delete(c.speaker);
      (e.private ? t.secret : t.public).set(c.speaker, e);
    }
  },
);
function seat(w: World, h: House, t = w.tick) {
  return courts(w, t).get(h.id) ?? bench();
}
export function visibleCourt(
  w: World,
  home: string,
  viewer: string | undefined,
  through: number,
) {
  return w.log.filter(
    (e) =>
      valid(e) &&
      e.tick < through &&
      e.court?.home === home &&
      (!e.private ||
        viewer === undefined ||
        (!!viewer && e.affair?.witnesses.includes(viewer))),
  );
}
export const onCourt = (w: World) =>
  w.dynasty?.court !== undefined && w.tick >= w.dynasty.court;
const allowed = (h: House) =>
  h.enabled && !h.shield && !h.blocked.includes("Succession");
export const available = (w: World, s: State, id: string) =>
  free(w, s, id, true) &&
  !w.plots.protected.includes(id) &&
  !w.people.some((p) => p.who === id && !p.enabled);
function patrons(w: World, s: State, t: Bench) {
  return [...t.public.values(), ...t.secret.values()].filter((e) =>
    available(w, s, e.court!.speaker),
  );
}
export function slate(
  w: World,
  s: State,
  h: House,
  former: string,
  t = seat(w, h, s.tick),
) {
  const bids = patrons(w, s, t)
    .filter((e) => e.court!.force > 0 && available(w, s, e.court!.candidate))
    .map((e) => e.court!.candidate);
  return rank(w, s, h, former, bids);
}
export function publicRecord(w: World, home: string, through: number) {
  return visibleCourt(w, home, "", through)
    .slice(-3)
    .map((e) => e.what);
}
function weight(t: Bench, w: World, s: State, id: string) {
  const supporters = patrons(w, s, t).filter((e) => e.court!.candidate === id);
  const voices = new Map(
    supporters.map((e) => [e.court!.speaker, e.court!.force]),
  );
  let n = [...voices.values()].reduce((a, b) => a + b, 0);
  for (const e of t.turns) {
    const c = e.court!;
    if (c.stage === "Appui" || c.stage === "Défection") continue;
    if (c.candidate === id) n += c.force;
    if (c.target === id && c.stage === "Complot") n -= Math.max(0, c.force);
  }
  return n;
}
export function power(c: Claim, boost: number) {
  return Math.round(
    c.legitimacy * 0.8 +
      c.support * 0.55 +
      c.army * 0.35 +
      c.popularity * 0.3 +
      c.money * 0.2 +
      c.ambition * 0.2 +
      boost,
  );
}
export function balance(
  w: World,
  s: State,
  h: House,
  pool: Claim[],
  t = seat(w, h, s.tick),
) {
  return pool
    .filter((c) => !c.minor)
    .map((c) => ({ ...c, force: power(c, weight(t, w, s, c.id)) }))
    .sort((a, b) => b.force - a.force);
}
export function camps(
  w: World,
  h: House,
  viewer: string | undefined,
  through: number,
) {
  const t = seat(w, h, through);
  return [...t.public.values(), ...t.secret.values()].filter(
    (e) =>
      !e.private ||
      viewer === undefined ||
      (!!viewer && e.affair!.witnesses.includes(viewer)),
  );
}
function role(s: State, h: House, id: string) {
  const m = roster(s, h).find((m) => m.who === id);
  if (!m) return "Puissance étrangère";
  if (h.leader === id) return "Couronne";
  if (/général|command|capitaine|soldat/i.test(m.role) || m.influence >= 85)
    return "Armée";
  if (/relig|prêtre/i.test(m.role)) return "Clergé";
  if (/guilde|marchand/i.test(m.role) || (citizen(s, id)?.wealth ?? 0) > 50)
    return "Marchands";
  if (citizen(s, id)?.partner) return "Familles alliées";
  return m.influence > 25 ? "Noblesse" : "Population";
}
function opinion(w: World, s: State, h: House, c: Claim, top: string, b: Book) {
  const p = citizen(s, c.id)!;
  const feeling = b.cards.some((x) => x.id === p.who)
    ? relate(b, p.who, top, {
        path: w.path,
        at: dayAt(w, s.tick),
        tick: s.tick,
      })
    : undefined;
  const wound = imprints(w, s.tick).people.get(p.who)?.at(-1)?.t;
  if (p.who !== top && feeling && (feeling.Amour >= 3 || feeling.Loyauté >= 4))
    return "Protéger l’héritier";
  if ((feeling?.Haine ?? 0) >= 3 || wound?.kind === "Deuil")
    return "Venger un proche";
  if (p.ambition >= 4)
    return c.army >= 55 ? "S’emparer du trône" : "Fonder sa maison";
  if (p.honor >= 4)
    return p.who === top ? "Préserver l’unité" : "Protéger l’héritier";
  if (ledger(s).regents.has(h.id)) return "Devenir régent";
  if (p.education.match(/justice|devoir/i) || p.ambition <= 1)
    return "Renoncer au pouvoir";
  return c.money >= 40 ? "Gouverner dans l’ombre" : "Préserver l’unité";
}
export function intentions(
  b: Book,
  w: World,
  s: State,
  h: House,
  pool: Claim[],
) {
  return pool.map((c) => opinion(w, s, h, c, pool[0].id, b));
}
function act(
  w: World,
  c: CourtEvent,
  what: string,
  major: boolean,
  privateAct = false,
): Incident {
  return event.parse({
    id: crypto.randomUUID(),
    tick: w.tick,
    at: dayAt(w),
    actor: c.home,
    target: "",
    place: "",
    act: c.stage,
    what,
    why: c.motive,
    major,
    private: privateAct,
    kind: "Intrigue",
    score: major ? 85 : 55,
    result: "Réussite",
    court: c,
    causes: c.source ? [c.source] : [],
    affair: affair.parse({
      house: c.home,
      subject: c.speaker,
      partner: c.candidate,
      automatic: true,
      outcome: what,
      witnesses: [...new Set([c.speaker, c.candidate])],
    }),
  });
}
const periods = (w: World) =>
  (w.clock === "Année" ? 1 : w.clock === "Date" ? 365 : w.society.yearDays) *
  units(w);
// Apply the same eligibility rules to the ballot and to direct interventions.
// During a war the provisional ruler remains one of the two possible sides.
export function candidatesFor(w: World, s: State, h: House, ids?: string[]) {
  const battle = seat(w, h, s.tick).battle?.court;
  const former = ledger(s).disputes.get(h.id)?.dyn?.former || h.leader;
  const nominees = ids ?? s.lives.map((p) => p.who);
  const claims = rank(w, s, h, former, nominees);
  const legal = new Set(claims.filter((c) => !c.minor).map((c) => c.id));
  if (battle) legal.add(h.leader);
  return new Set(
    nominees.filter(
      (id) =>
        (!battle || id === battle.candidate || id === battle.target) &&
        legal.has(id) &&
        available(w, s, id),
    ),
  );
}

export function petition(
  b: Book,
  w: World,
  home: string,
  speaker: string,
  candidate: string,
  move: Move,
  reason = "",
) {
  if (!onCourt(w) || w.pending || w.tick >= slots(w)) return false;
  const s = snapshot(w),
    h = s.houses.find((g) => g.id === home);
  if (
    !h ||
    w.plots.protected.includes(home) ||
    !allowed(h) ||
    !dynastic(s, h) ||
    !available(w, s, speaker) ||
    !candidatesFor(w, s, h, [candidate]).has(candidate)
  )
    return false;
  const t = seat(w, h);
  const member = roster(s, h).find((m) => m.who === speaker);
  const foreign = s.houses.find(
    (g) =>
      g.id !== home &&
      allowed(g) &&
      roster(s, g).some((m) => m.who === speaker),
  );
  if (!member && !foreign) return false;
  if (
    move === "Financer en secret" &&
    foreign &&
    !member &&
    foreign.blocked.includes("Financement")
  )
    return false;
  const old = t.public.get(speaker),
    hidden = move === "Financer en secret",
    flip = move === "Changer de camp";
  const prior = hidden ? t.secret.get(speaker) : old;
  if (flip && (!old || old.court!.candidate === candidate)) return false;
  if (move === "Proclamer" && old) return false;
  if (
    hidden &&
    (prior ||
      h.blocked.includes("Financement") ||
      citizen(s, speaker)!.wealth < 5)
  )
    return false;
  if (
    t.turns.some(
      (e) =>
        e.court!.manual &&
        e.court!.speaker === speaker &&
        e.court!.move === move,
    )
  )
    return false;
  if (flip && w.era?.scars?.upheavals === false) return false;
  const motive =
    reason.trim() ||
    {
      Proclamer: "Porter ce nom devant le conseil.",
      "Financer en secret":
        "Payer cinq unités de sa fortune pour appuyer ce camp.",
      "Changer de camp": "Rompre le serment public et rallier l’autre camp.",
      Négocier: "Chercher une solution pacifique.",
      Protéger: "Garantir la sécurité de cette personne.",
      Dénoncer: "Contester publiquement sa candidature.",
    }[move];
  const strength =
    48 +
    Math.round((member?.influence ?? 10) / 2) +
    citizen(s, speaker)!.honor * 4;
  const step: CourtEvent = {
    home,
    speaker,
    candidate,
    move,
    manual: true,
    stage: flip
      ? "Défection"
      : move === "Négocier"
        ? "Négociations"
        : move === "Protéger" || move === "Dénoncer"
          ? "Indice"
          : "Appui",
    source: prior?.id ?? t.turns.at(-1)?.id,
    previous: prior?.court?.candidate,
    faction: role(s, h, speaker),
    motive,
    force:
      move === "Dénoncer"
        ? -30
        : move === "Protéger"
          ? 10
          : move === "Négocier"
            ? 0
            : hidden
              ? 45
              : strength,
    sealed: hidden,
  };
  const e = act(
    w,
    step,
    personName(s, speaker) + " · " + move + " · " + personName(s, candidate),
    true,
    hidden,
  );
  if (flip) e.affair!.changes.Stabilité = -6;
  w.pending = e;
  return true;
}
// Use the same seed after saving, resuming or forking. Random UUIDs never
// participate in the draw.
function draw(w: World, h: House, t: Bench, n: number) {
  let seed = w.seed + Math.imul(t.cycle + 7, 457) + n * 31;
  for (const letter of h.name)
    seed = (Math.imul(seed, 31) + letter.charCodeAt(0)) >>> 0;
  return (Math.imul(seed ^ (seed >>> 16), 2654435761) >>> 0) % 100;
}
const goals = [
  "Préserver leurs privilèges",
  "Garantir la solde",
  "Obtenir une franchise",
  "Maintenir les rites",
  "Respecter la dot",
  "Obtenir une concession",
  "Baisser les taxes",
];
const factions = [
  "Noblesse",
  "Armée",
  "Marchands",
  "Clergé",
  "Familles alliées",
  "Puissance étrangère",
  "Population",
];
function chosen(w: World, s: State, h: House, pool: Claim[], b: Book) {
  const leader = pool[0];
  const next = pool
    .slice(1)
    .sort((a, b) => b.ambition - a.ambition || b.army - a.army)[0];
  const candidate = next.ambition >= 80 ? next : leader;
  const speaker = candidate.id;
  const goal = opinion(w, s, h, candidate, leader.id, b);
  const defend =
    goal === "Protéger l’héritier" || goal === "Renoncer au pouvoir";
  const who = defend ? leader.id : candidate.id;
  return { speaker, who, goal, opp: who === leader.id ? next.id : leader.id };
}
function strategy(
  w: World,
  s: State,
  h: House,
  t: Bench,
  pool: Claim[],
  b: Book,
) {
  const { speaker, who, goal, opp } = chosen(w, s, h, pool, b);
  const by = (id: string) => personName(s, id);
  const first = t.turns.find((e) => e.court?.stage === "Préparatifs");
  const oath = ledger(s);
  const conflict =
    policy(s, h).will && pool.some((a) => a.id === policy(s, h).will)
      ? "Le testament réserve le siège à " + by(policy(s, h).will) + "."
      : roster(s, h).some((m) => oath.sealed.has(m.who))
        ? "Une adoption sous scellés menace la succession."
        : pool.some((a) => oath.unions.get(a.id)?.other)
          ? "Qui contrôlera l’éducation des enfants des deux rives ?"
          : "";
  const withStakes = conflict ? goal + " · " + conflict : goal;
  if (!first) {
    const c: CourtEvent = {
      home: h.id,
      speaker,
      candidate: who,
      stage: "Préparatifs",
      sealed: true,
      force: 5,
      motive: withStakes,
    };
    return act(
      w,
      c,
      speaker === who
        ? by(who) + " prépare sa candidature"
        : by(speaker) + " prépare la relève en faveur de " + by(who),
      false,
      true,
    );
  }
  const recruited = t.turns.filter(
    (e) => e.court?.stage === "Appui" && !e.court.manual,
  );
  if (recruited.length < 2) {
    const patron =
      pool.find((c) => c.id !== who && !t.public.has(c.id)) ??
      pool.find((c) => !t.public.has(c.id));
    if (patron) {
      const goalOfPatron = opinion(w, s, h, patron, pool[0].id, b);
      const index = patron.backer
        ? 5
        : patron.army >= 55
          ? 1
          : patron.money > 50
            ? 2
            : citizen(s, patron.id)?.partner
              ? 4
              : [0, 3, 6][draw(w, h, t, 4 + recruited.length) % 3];
      const preference = (c: Claim) =>
        [
          c.legitimacy,
          c.army,
          c.money,
          c.legitimacy + c.popularity,
          c.id === citizen(s, patron.id)?.partner ? 200 : c.support,
          c.backer ? 125 : c.support,
          c.popularity,
        ][index];
      const favorite = [...pool].sort(
        (a, b) => preference(b) - preference(a),
      )[0];
      const id =
        goalOfPatron === "Protéger l’héritier"
          ? pool[0].id
          : patron.ambition >= 4 * 20
            ? patron.id
            : favorite.id;
      const hidden = !!recruited.length && trait(h, "Discrétion") >= 3;
      const c: CourtEvent = {
        home: h.id,
        speaker: patron.id,
        candidate: id,
        source: first.id,
        stage: "Appui",
        force: 14 + Math.round(patron.support / 4),
        faction: factions[index],
        motive: goals[index] + " · " + goalOfPatron,
        sealed: hidden,
      };
      return act(
        w,
        c,
        by(patron.id) +
          (patron.id === id
            ? " revendique le soutien du groupe "
            : " défend " + by(id) + " auprès du groupe ") +
          c.faction,
        false,
        hidden,
      );
    }
  }
  if (
    t.refusals.has("Complot") ||
    !w.plots.enabled ||
    !w.plots.spontaneous ||
    w.plots.forbidden.some((k) => k === "Familiale" || k === "Politique") ||
    h.blocked.includes("Espionnage")
  )
    return;
  const plot = t.turns.find((e) => e.court?.stage === "Complot");
  if (!plot) {
    const target = citizen(s, opp)!;
    const protectedBy = t.turns.find(
      (e) => e.court?.move === "Protéger" && e.court.candidate === opp,
    );
    let scheme: Scheme = schemes[draw(w, h, t, 8) % schemes.length];
    const proofOfWill = policy(s, h).will;
    if (
      proofOfWill &&
      pool.some((c) => c.id === proofOfWill) &&
      speaker !== proofOfWill
    )
      scheme = "Vol du testament";
    const pivot = ledger(s).sealed;
    const secret = pool.find((a) => pivot.has(a.id));
    if (secret && h.records.some((r) => !r.lost)) scheme = "Filiation révélée";
    if (
      goal === "Protéger l’héritier" ||
      goal === "Renoncer au pouvoir" ||
      hostility(h) < 5
    )
      scheme = "Protection secrète";
    const forbidden = h.blocked;
    if (
      ["Enlèvement", "Emprisonnement", "Fuite organisée"].includes(scheme) &&
      !w.era?.scars?.disappearances
    )
      scheme = "Protection secrète";
    if (scheme === "Destitution" && forbidden.includes("Insurrection"))
      scheme = "Discrédit";
    if (
      w.era?.scars?.upheavals === false &&
      [
        "Fuite organisée",
        "Assassinat",
        "Emprisonnement",
        "Enlèvement",
      ].includes(scheme)
    )
      scheme = "Protection secrète";
    if (
      (scheme === "Faux testament" &&
        (forbidden.includes("Falsification") || !policy(s, h).testament)) ||
      (scheme === "Vol du testament" &&
        (forbidden.includes("Vol") || !policy(s, h).testament)) ||
      (scheme === "Filiation révélée" &&
        (!secret || forbidden.includes("Redécouverte"))) ||
      (scheme === "Mariage clandestin" &&
        (forbidden.includes("Mariage") || target.partner)) ||
      (scheme === "Achat de voix" &&
        (forbidden.includes("Financement") || (h.stock.Richesse ?? 0) < 6)) ||
      (scheme === "Assassinat" &&
        (target.immortal ||
          !rule(w, target).death ||
          !w.era?.scars?.fatalities ||
          citizen(s, speaker)!.honor >= 4))
    )
      scheme = "Discrédit";
    const foiled =
      !!protectedBy || draw(w, h, t, 12) < (h.stock.Renseignement ?? 20) / 2;
    const c: CourtEvent = {
      home: h.id,
      speaker,
      candidate: who,
      target: scheme === "Filiation révélée" ? secret!.id : opp,
      stage: "Complot",
      scheme,
      force: foiled ? -12 : scheme === "Protection secrète" ? 12 : 32,
      sealed: true,
      source: first.id,
      motive: goal + (foiled ? " · La manœuvre a été déjouée." : ""),
      evidence:
        "Registre · " +
        scheme +
        " · " +
        by(speaker) +
        " · an " +
        (elapsedYears(w) + 1),
    };
    const e = act(
      w,
      c,
      scheme +
        " · " +
        by(speaker) +
        (speaker === who ? " défend ses intérêts" : " agit pour " + by(who)),
      true,
      true,
    );
    const a = e.affair!;
    if (scheme === "Achat de voix") a.changes.Richesse = -6;
    if (
      !foiled &&
      ["Enlèvement", "Emprisonnement", "Fuite organisée"].includes(scheme)
    ) {
      e.scars = [
        {
          kind: "Destin",
          root: e.id,
          source: e.id,
          year: elapsedYears(w),
          house: h.id,
          other: "",
          title: scheme,
          account: "Une absence au conseil.",
          who: opp,
          status: scheme === "Fuite organisée" ? "Disparition" : "Captivité",
          pressure: 2,
        },
      ];
    }
    if (!foiled) {
      if (scheme === "Assassinat") {
        e.act = "Décès";
        a.subject = opp;
        a.partner = "";
        a.year = elapsedYears(w);
        e.what = "Mort de " + by(opp) + " · commanditaire sous scellés";
      } else if (scheme === "Destitution") a.changes.Légitimité = -12;
      else if (scheme === "Fuite organisée") a.changes.Influence = -6;
      else if (scheme !== "Protection secrète") a.changes.Stabilité = -4;
    }
    return e;
  }
  if (
    t.refusals.has("Indice") ||
    t.turns.some((e) => e.court?.stage === "Indice" && !e.court.manual) ||
    w.plots.forbidden.includes("Enquête")
  )
    return;
  const c = plot.court!;
  if (!available(w, s, c.speaker)) return;
  const proof =
    c.force < 0 || draw(w, h, t, 22) < (h.stock.Renseignement ?? 30);
  const investigator = pool.find((a) => a.id !== c.speaker);
  if (!investigator) return;
  const e = act(
    w,
    {
      stage: "Indice",
      home: h.id,
      source: plot.id,
      speaker: investigator.id,
      candidate: investigator.id,
      force: proof ? 22 : 0,
      motive: proof
        ? "Un témoin produit une pièce au conseil."
        : "Le conseil ne tient encore qu’une rumeur.",
      evidence: proof ? c.evidence : undefined,
    },
    proof
      ? "Pièce dévoilée · " + c.evidence
      : "Un témoin signale un accord clandestin à " + h.name,
    proof,
  );
  if (
    proof &&
    c.scheme === "Filiation révélée" &&
    c.target &&
    ledger(s).sealed.has(c.target) &&
    available(w, s, c.target) &&
    !h.blocked.includes("Redécouverte")
  ) {
    e.dyn = { home: h.id, kind: "Révélation", who: c.target };
    e.what += " · " + by(c.target);
  }
  return e;
}
export function duel(w: World, s: State, h: House, pool: Claim[]) {
  if (w.plots.protected.includes(h.id)) return;
  const t = seat(w, h),
    first = pool[0];
  const contender = balance(w, s, h, pool, t).find(
    (c) =>
      c.id !== first.id && (c.ambition >= 80 || weight(t, w, s, c.id) >= 38),
  );
  return contender && pool.find((c) => c.id === contender.id);
}
export function urgesWar(w: World, h: House, margin: number) {
  const rate = w.era ? tuning(w.era) : undefined;
  if (!rate || margin > 55) return false;
  const pressure =
    rate.pressure -
    rate.restraint / 2 +
    hostility(h) * 6 -
    trait(h, "Solidarité") * 4 -
    margin * 0.35;
  return draw(w, h, seat(w, h), 73) < pressure;
}
export function canFight(w: World, h: House, other?: House) {
  return (
    !!w.era &&
    !w.plots.protected.includes(h.id) &&
    allowed(h) &&
    !h.blocked.includes("Guerre") &&
    (!other ||
      (allowed(other) &&
        !w.plots.protected.includes(other.id) &&
        !other.blocked.includes("Guerre") &&
        (politics(w).cease.get(pair(h.id, other.id)) ?? 0) <= elapsedYears(w)))
  );
}
export function defectionRisk(
  honor: number,
  loyalty: number,
  ambition: number,
  secret: boolean,
  grudge: boolean,
) {
  return norm(
    52 +
      ambition * 9 -
      honor * 7 -
      loyalty * 8 +
      (secret ? 36 : 0) +
      (grudge ? 22 : 0),
  );
}
function flipSide(
  w: World,
  s: State,
  h: House,
  t: Bench,
  first: string,
  other: string,
  source: string,
) {
  const supporters = patrons(w, s, t);
  const patron =
    supporters.find((e) => ![first, other].includes(e.court!.speaker))?.court
      ?.speaker ??
    roster(s, h).find(
      (m) => available(w, s, m.who) && ![first, other].includes(m.who),
    )?.who;
  if (!patron) return;
  const before = t.public.get(patron)?.court?.candidate ?? first;
  const after = before === first ? other : first;
  const previous = t.secret.get(patron);
  const p = citizen(s, patron)!;
  const grudge = imprints(w).people.get(patron)?.at(-1)?.t;
  const loyalty = roster(s, h).find((m) => m.who === patron)?.loyalty ?? 3;
  const risk = defectionRisk(
    p.honor,
    loyalty,
    p.ambition,
    !!previous,
    !!grudge,
  );
  if (
    draw(w, h, t, 93) >= risk ||
    t.refusals.has("Défection") ||
    w.era?.scars?.upheavals === false
  )
    return;
  const excuse = previous
    ? "Pacte dissimulé"
    : grudge
      ? "Ancienne dette familiale"
      : p.partner === after
        ? "Serment de mariage"
        : p.ambition > p.honor
          ? "Offre du prétendant"
          : p.honor >= 4
            ? "Sauver les proches du vaincu"
            : "Crainte de la défaite";
  const supposed = excuse === "Sauver les proches du vaincu";
  const name = personName(s, patron);
  const c: CourtEvent = {
    stage: "Défection",
    home: h.id,
    speaker: patron,
    candidate: supposed ? before : after,
    target: after,
    previous: before,
    move: supposed ? undefined : "Changer de camp",
    force: supposed ? -18 : 60,
    source,
    motive: excuse,
    reputationOf: patron,
    evidence: "Lettre de " + name + " · " + excuse,
    reputation: {
      official: "Trahison au conseil",
      loyal: "Le salut des siens",
      family: "Un serment rompu",
      truth: excuse,
    },
  };
  const e = act(
    w,
    c,
    name +
      (supposed
        ? " quitte le front sans explication"
        : " rejoint " + personName(s, after)),
    true,
  );
  e.affair!.changes.Stabilité = -8;
  if (w.era?.scars?.upheavals)
    e.scars = [
      {
        kind: "Destin",
        root: source,
        source,
        year: elapsedYears(w),
        house: h.id,
        other: "",
        title: "Un serment mis en doute",
        account: e.what,
        who: patron,
        status: "Engagement",
        loyalty: supposed ? 0 : -2,
        pressure: 1,
        heritage: "Moral",
        conviction: "Ne pas oublier la journée du conseil.",
      },
    ];
  return e;
}
export function courtAgenda(
  b: Book,
  w: World,
  s: State,
  h: House,
  span: number,
) {
  const t = seat(w, h),
    v = ledger(s),
    dispute = v.disputes.get(h.id);
  if (
    !allowed(h) ||
    w.plots.protected.includes(h.id) ||
    w.tick - t.veto < span ||
    !dynastic(s, h)
  )
    return;
  const years = elapsedYears(w);
  // A missing claimant cannot take a seat. A return remains an independent,
  // vetoable fact even if another sovereign has since been appointed.
  if (s.absent?.size && !t.refusals.has("Retour")) {
    for (const who of s.absent) {
      const mark = imprints(w).missing.get(who);
      if (mark?.t.house !== h.id || !mark.e.court || years < mark.t.year + 2)
        continue;
      const life = citizen(s, who);
      if (
        !life ||
        life.died !== undefined ||
        life.protected ||
        w.people.some((p) => p.who === who && p.protected)
      )
        continue;
      const back = act(
        w,
        {
          stage: "Retour",
          source: mark.e.id,
          home: h.id,
          speaker: who,
          candidate: who,
          motive: "La personne disparue reprend sa place au conseil.",
          force: 0,
        },
        personName(s, who) + " revient à la cour",
        true,
      );
      back.scars = [
        {
          kind: "Retour",
          status: "Retour",
          root: mark.t.root,
          source: mark.e.id,
          year: years,
          house: h.id,
          other: "",
          title: "Retour",
          account: back.what,
          who,
          pressure: 0,
        },
      ];
      return back;
    }
  }
  // A season separates successive decisions, including after a checkpoint.
  if (w.tick - t.last < Math.max(1, Math.floor(span / 4))) return;
  if (t.battle) {
    const fight = t.battle.court!,
      a = fight.candidate,
      r = fight.target!;
    const elapsed = years - elapsedYears(w, t.battle.tick);
    if (
      !canFight(
        w,
        h,
        s.houses.find((g) => g.id === t.battle!.dyn?.other),
      ) ||
      t.peace
    )
      return;
    if (
      elapsed >= 1 &&
      !t.refusals.has("Campagne") &&
      !t.turns.some((e) => e.court?.stage === "Campagne") &&
      available(w, s, a) &&
      available(w, s, r)
    ) {
      const sides = balance(
        w,
        s,
        h,
        rank(w, s, h, "", [a, r]).filter((c) => c.id === a || c.id === r),
        t,
      );
      if (sides.length === 2) {
        const [first, second] = sides;
        const hold =
          first.army +
            first.money * 0.35 +
            first.support * 0.45 +
            draw(w, h, t, 34) >
          second.army +
            second.money * 0.35 +
            second.support * 0.45 +
            draw(w, h, t, 44);
        const victor = hold ? first : second,
          loser = hold ? second : first;
        const force = 15 + Math.round(victor.army * 0.35);
        const c: CourtEvent = {
          stage: "Campagne",
          home: h.id,
          speaker: victor.id,
          candidate: victor.id,
          target: loser.id,
          source: t.battle.id,
          force,
          motive:
            "L’armée, les vivres et les relais du conseil déterminent le contrôle des garnisons.",
        };
        const e = act(
          w,
          c,
          personName(s, victor.id) +
            " prend le contrôle des garnisons face à " +
            personName(s, loser.id),
          false,
        );
        e.affair!.changes = { Richesse: -6, Armée: -4, Stabilité: -5 };
        e.affair!.witnesses.push(loser.id);
        if (w.era?.scars?.upheavals)
          e.scars = [
            {
              kind: "Destin",
              root: t.battle.id,
              source: t.battle.id,
              year: years,
              house: h.id,
              other: t.battle.dyn?.other || "",
              title: "La garnison perdue",
              account: e.what,
              who: loser.id,
              status: "Ruine",
              pressure: 2,
              wealth: -6,
              ambition: 1,
              heritage: "Politique",
              conviction: "Ne plus dépendre des promesses du conseil.",
            },
          ];
        return e;
      }
    }
    if (
      !t.defection &&
      elapsed >= 1 &&
      available(w, s, a) &&
      available(w, s, r) &&
      !h.blocked.includes("Insurrection")
    )
      return flipSide(w, s, h, t, a, r, t.battle.id);
    return;
  }
  if (dispute) {
    const next = dispute.dyn!,
      pool = slate(w, s, h, next.former || "", t);
    const first =
      pool.find((c) => c.id === next.who && !c.minor) ??
      pool.find((c) => !c.minor);
    const other =
      pool.find((c) => c.id === next.rival && !c.minor) ??
      pool.find((c) => !c.minor && c !== first);
    if (!first || !other || first === other) return;
    const talks = t.turns.find(
      (e) => e.court?.stage === "Négociations" && e.tick > dispute.tick,
    );
    if (!talks) {
      const messenger =
        pool.find((c) => !c.minor && ![first.id, other.id].includes(c.id)) ??
        first;
      const c: CourtEvent = {
        home: h.id,
        stage: "Négociations",
        speaker: messenger.id,
        candidate: first.id,
        target: other.id,
        source: dispute.id,
        force: 0,
        motive: "Proposer une charge au rival et conserver un seul titre.",
      };
      return act(
        w,
        c,
        personName(s, messenger.id) + " réunit les prétendants de " + h.name,
        false,
      );
    }
    if (
      !t.refusals.has("Ultimatum") &&
      !t.turns.some(
        (e) => e.court?.stage === "Ultimatum" && e.tick > talks.tick,
      )
    ) {
      const best = balance(w, s, h, pool, t).find((c) => c.id !== first.id)!;
      const c: CourtEvent = {
        home: h.id,
        stage: "Ultimatum",
        speaker: best.id,
        candidate: best.id,
        target: first.id,
        source: talks.id,
        force: 0,
        motive: "Un compromis reste possible avant le vote.",
      };
      return act(
        w,
        c,
        personName(s, best.id) +
          " exige un vote face à " +
          personName(s, first.id),
        true,
      );
    }
    return;
  }
  const dossier = t.dossier;
  if (
    dossier &&
    !t.refusals.has("Réhabilitation") &&
    years - elapsedYears(w, dossier.tick) >= 40 &&
    !h.blocked.includes("Redécouverte") &&
    h.leader &&
    available(w, s, h.leader) &&
    h.records.some((r) => !r.lost)
  ) {
    const d = dossier.court!;
    const truth = d.reputation!.truth;
    const name = personName(s, d.reputationOf!);
    const e = act(
      w,
      {
        home: h.id,
        stage: "Réhabilitation",
        speaker: h.leader,
        candidate: h.leader,
        reputationOf: d.reputationOf,
        force: 0,
        motive: truth,
        evidence: d.evidence,
        source: dossier.id,
      },
      name +
        " · " +
        (truth === "Sauver les proches du vaincu"
          ? "la lettre réhabilite son nom"
          : "les archives expliquent sa défection"),
      true,
    );
    e.affair!.changes.Légitimité =
      truth === "Sauver les proches du vaincu" ? 8 : -4;
    return e;
  }
  if (!h.leader || !available(w, s, h.leader) || v.regents.has(h.id)) return;
  if (
    t.exile &&
    !t.refusals.has("Retour") &&
    years - elapsedYears(w, t.exile.tick) >= 25 &&
    v.pretenders.has(h.id)
  ) {
    const next = v.pretenders.get(h.id)!.dyn?.rival;
    if (next && available(w, s, next) && next !== h.leader) {
      return act(
        w,
        {
          home: h.id,
          stage: "Retour",
          source: t.exile.id,
          speaker: next,
          candidate: next,
          force: 75,
          motive: "Réclamer la couronne perdue par sa branche.",
        },
        personName(s, next) + " rappelle les droits de la cour en exil",
        true,
      );
    }
  }
  // No vacancy needs an immediate response here. In peacetime we review the
  // surviving court once per season instead of repeatedly ranking the same people.
  const season = Math.max(1, Math.floor(span / 4));
  if (w.tick % season >= 7) return;
  const lord = citizen(s, h.leader)!;
  if (
    !t.turns.length &&
    age(w, lord) < rule(w, lord).lifespan * 0.65 &&
    lord.ambition < 5
  )
    return;
  if (
    t.refusals.has("Complot") ||
    t.refusals.has("Indice") ||
    t.turns.some((e) => e.court?.stage === "Indice" && !e.court.manual)
  )
    return;
  const pool = slate(w, s, h, h.leader, t).filter(
    (c) => !c.minor && available(w, s, c.id),
  );
  if (pool.length >= 2) return strategy(w, s, h, t, pool, b);
}

export function litigation(w: World, h: House) {
  const t = seat(w, h);
  const talks =
    t.refusals.has("Guerre") ||
    t.refusals.has("Ultimatum") ||
    t.turns.some((e) => e.court?.move === "Négocier");
  return {
    battle: t.battle,
    peace: t.peace,
    cease: talks,
    blocked: w.tick - t.veto < periods(w),
    challenged: t.turns.some(
      (e) => e.court?.stage === "Ultimatum" && e.tick > (t.contest?.tick ?? -1),
    ),
    latest: t.turns.at(-1),
    defection: t.defection,
    coup: t.turns.find(
      (e) => e.court?.scheme === "Destitution" && e.court.force > 0,
    ),
    restoration: t.turns.find(
      (e) => e.court?.stage === "Retour" && e.court.force > 0,
    ),
  };
}
export function attachResult(
  w: World,
  s: State,
  h: House,
  e: Incident,
  final = false,
) {
  const d = e.dyn!,
    out = d.choice!,
    candidate = d.who!,
    target = d.rival;
  const t = seat(w, h),
    name = personName(s, candidate);
  const war =
    ["Guerre civile", "Intervention étrangère"].includes(out) && !!target;
  const source = t.turns.at(-1)?.id ?? d.root;
  const c: CourtEvent = {
    home: h.id,
    speaker: candidate,
    candidate,
    target,
    stage: war ? "Guerre" : out === "Exil" ? "Exil" : "Règlement",
    force: 0,
    motive: war
      ? "Pouvoir provisoire. Le sort des armes peut renverser ce choix."
      : out + " · " + name,
    source,
  };
  if (war) e.what = h.name + " · " + name + " tient provisoirement le siège";
  if (final) {
    e.what = h.name + " · " + name + " remporte la guerre de succession";
    e.why =
      out +
      (t.defection
        ? " · La loyauté des partisans a changé."
        : " · Les soutiens et l’armée ont tranché.");
  }
  if (out === "Exil" && target) {
    c.motive += " · " + personName(s, target) + " fonde une cour en exil.";
    e.why += " · " + c.motive;
  }
  e.court = c;
  e.causes = [
    ...new Set(
      [...(e.causes || []), source, t.peace?.id].filter(
        (i): i is string => !!i,
      ),
    ),
  ];
}
