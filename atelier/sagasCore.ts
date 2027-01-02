import { citizen } from "./society";
import { historyOf, projection } from "./indexes";
import { affair } from "./societyModel";
import { type Book } from "./model";
import { event, slots, dayAt, type Incident, type World } from "./worldModel";
import {
  type State,
  age,
  rule,
  valid,
  living,
  personName,
  roster,
} from "./society";
import { type Dossier, dossiers, period, ongoing, recordAside } from "./plotsCore";
import { participants } from "./sagaHistory";
import { type Crossing, crossing } from "./sagaModel";
import { objectsAt, movement } from "./relics";
import { createChange, trackOf, relate } from "./evolutionCore";

type Locate = (w: World, id: string) => string;
const pairKey = (a: string, b: string) => [a, b].sort().join(":");
function capable(w: World, s: State, id: string) {
  const p = citizen(s, id),
    a = w.people.find((x) => x.who === id);
  return (
    !w.plots.protected.includes(id) &&
    (!a || (a.enabled && !a.protected)) &&
    (p
      ? living(p) && !p.protected && !p.frozen && age(w, p) >= rule(w, p).adult
      : !!a) &&
    !historyOf(w).missing.has(id)
  );
}
function contact(s: State, a: string, b: string) {
  const left = citizen(s, a),
    right = citizen(s, b);
  if (
    left &&
    right &&
    (left.partner === b ||
      left.parents.includes(b) ||
      right.parents.includes(a) ||
      left.parents.some((k) => right.parents.includes(k)))
  )
    return "Parenté";
  if (
    s.houses.some(
      (h) =>
        h.enabled && [a, b].every((k) => roster(s, h).some((m) => m.who === k)),
    )
  )
    return "Maison commune";
  return "";
}
const encounters = projection(
  () => ({
    prev: new Set<string>(),
    contacts: new Map<string, Incident>(),
    used: new Map<string, number>(),
  }),
  ({ prev, contacts, used }, e) => {
    if (e.saga?.plots.length === 2) {
      prev.add(pairKey(e.saga.plots[0], e.saga.plots[1]));
      used.set(e.actor, e.tick);
      used.set(e.target, e.tick);
    }
    if (valid(e) && e.target && (e.lines.length || e.kind === "Rencontre"))
      contacts.set(pairKey(e.actor, e.target), e);
  },
);
export function matchesFor(
  b: Book,
  w: World,
  s: State,
  ds: Dossier[],
  where: Locate,
) {
  const active = ds.filter(ongoing);
  if (active.length < 2) return [];
  const { prev, contacts, used } = encounters(w);
  const objects = objectsAt(w);
  const pairs = [];
  for (const [i, x] of active.entries())
    for (const y of active.slice(i + 1)) {
      if (
        [x, y].some(
          (d) =>
            d.last.plot.due === Number.MAX_SAFE_INTEGER ||
            w.plots.forbidden.includes(d.plan.kind),
        )
      )
        continue;
      const a = x.last.plot.holder,
        c = y.last.plot.holder;
      if (
        prev.has(pairKey(x.id, y.id)) ||
        x.plan.counter === y.id ||
        y.plan.counter === x.id
      )
        continue;
      if (
        [x, y].some((d) =>
          [d.plan.owner, d.plan.target].some(
            (k) =>
              w.plots.protected.includes(k) ||
              s.houses.some((h) => h.id === k && (!h.enabled || h.shield)),
          ),
        )
      )
        continue;
      if (!capable(w, s, a) || !capable(w, s, c)) continue;
      const shared = [
        ...new Set(participants(x).filter((k) => participants(y).includes(k))),
      ];
      const hx = x.plan,
        hy = y.plan,
        same = a === c,
        whereA = where(w, a),
        together = !!whereA && whereA === where(w, c),
        kin = contact(s, a, c),
        prior = contacts.get(pairKey(a, c));
      const doc = objects.find(
        (o) =>
          !o.destroyed &&
          !o.lost &&
          o.subjects.some((k) => participants(x).includes(k)) &&
          o.subjects.some((k) => participants(y).includes(k)) &&
          (o.public ||
            [a, c].some((k) => o.known.includes(k) || o.holder === k)),
      );
      const reasons = shared.map((k) => "En commun · " + personName(s, k, b));
      if (together) reasons.push("Lieu partagé");
      if (kin && !same) reasons.push(kin);
      if (prior) reasons.push("Contact antérieur");
      if (doc) reasons.push("Pièce · " + doc.title);
      if (hx.motive === hy.motive) reasons.push("Même motif · " + hx.motive);
      if (hx.kind === "Économique" && hy.kind === hx.kind)
        reasons.push("Concurrence économique");
      if (hx.origin && hx.origin === hy.origin)
        reasons.push("Même incident déclencheur");
      if (
        !same &&
        b.feelings.some(
          (r) =>
            [a, c].includes(r.from) &&
            [a, c].includes(r.to) &&
            (r.since ?? -Infinity) <= s.at &&
            Object.values(r.values).some((n) => n >= 4),
        )
      )
        reasons.push("Sentiment intense");
      if (
        w.signals.some(
          (r) =>
            r.at <= s.at &&
            r.rule === "Confident" &&
            pairKey(r.from, r.confidant) === pairKey(a, c),
        )
      )
        reasons.push("Confidence");
      if (
        historyOf(w).legacies.some((e) =>
          e.legacies?.some(
            (l) =>
              l.debts > 0 &&
              [a, c].includes(l.to) &&
              [x.id, y.id].includes(l.plot),
          ),
        )
      )
        reasons.push("Dette héritée");
      if (!reasons.length) continue;
      const institutional =
        hx.owner === hy.target ||
        hy.owner === hx.target ||
        hx.target === hy.target;
      const channel = same
        ? "Recoupement personnel"
        : together
          ? "Entretien"
          : kin || prior
            ? "Correspondance"
            : institutional && hx.house && hy.house
              ? "Courrier entre mandataires"
              : doc?.public
                ? "Avis public"
                : "";
      const relation: Crossing["relation"] = same
        ? "Fusion"
        : hx.motive === hy.motive
          ? "Convergence"
          : hx.origin && hx.origin === hy.origin
            ? "Conséquence"
            : hx.target === hy.target
              ? "Opposition"
              : hx.owner === hy.target || hy.owner === hx.target
                ? "Dépendance"
                : doc
                  ? "Opportunisme"
                  : hx.secret || hy.secret
                    ? "Diversion"
                    : "Convergence";
      const neglected = ![a, c].some(
        (k) => used.has(k) && w.tick - used.get(k)! < period(w) * 10,
      );
      const score =
        reasons.length * 2 +
        (neglected ? 3 : 0) +
        (doc ? doc.political : 0) +
        ([x, y].some((d) => d.last.plot.status === "Dormante") ? 3 : 0);
      pairs.push({
        x,
        y,
        a,
        c,
        doc,
        reasons,
        channel,
        relation,
        score,
        place: together ? whereA : "",
        prior,
      });
    }
  return pairs.sort((a, b) => b.score - a.score);
}
function incident(
  w: World,
  saga: Crossing,
  actor: string,
  target: string,
  act: string,
  what: string,
  why: string,
  place = "",
) {
  return event.parse({
    id: crypto.randomUUID(),
    tick: w.tick,
    at: dayAt(w),
    actor,
    target,
    act,
    what,
    why,
    place,
    private: true,
    kind: "Saga",
    major: false,
    result: "Réussite",
    saga,
    score: 1,
  });
}
function response(b: Book, w: World, s: State, e: Incident, where: Locate) {
  const a = e.actor,
    c = e.target || a,
    z = e.saga!,
    ds = dossiers(w),
    [x, y] = z.plots.map((id) => ds.find((d) => d.id === id));
  const people = [...new Set([a, c])];
  const ok =
    x &&
    y &&
    ongoing(x) &&
    ongoing(y) &&
    [x, y].every(
      (d) =>
        !w.plots.forbidden.includes(d.plan.kind) &&
        ![d.plan.target, d.plan.owner].some(
          (k) =>
            w.plots.protected.includes(k) ||
            s.houses.some((h) => h.id === k && (h.shield || !h.enabled)),
        ),
    ) &&
    people.every((k) => capable(w, s, k)) &&
    (!e.place || people.every((k) => where(w, k) === e.place));
  const step = incident(
    w,
    { ...z, stage: "Décision", witnesses: ok ? people : [] },
    a,
    e.target,
    z.relation,
    "Le contact n’a pas abouti.",
    "Les conditions de la rencontre ne sont plus réunies.",
    e.place,
  );
  step.parent = e.id;
  if (!ok) {
    step.result = "Interruption";
    return step;
  }
  const r = objectsAt(w).find(
    (o) => o.id === z.object && !o.destroyed && !o.lost,
  );
  function resolve(id: string, d: Dossier, peer: string) {
    const l = citizen(s, id),
      h = s.houses.find((p) => p.id === d.plan.house);
    const loyalty = h?.members.find((m) => m.who === id)?.loyalty ?? 3;
    const trust =
      b.cards.some((v) => v.id === id) && b.cards.some((v) => v.id === peer)
        ? relate(b, id, peer, { path: w.path, at: s.at, tick: w.tick })
            .Confiance
        : 2;
    const honest = l?.honor ?? 3;
    const guarded = d.plan.secret && loyalty >= 4;
    const interest =
      (l?.ambition ?? 3) +
      d.plan.intensity +
      trust +
      (r && (r.public || r.known.includes(id)) ? r.material : 0);
    const limit = d.plan.limits;
    const roll = (w.seed + w.tick * 13 + d.last.tick * 7 + honest * 5) % 13;
    if (id === peer) return "Recouper";
    if (interest < roll && guarded) return "Refuser";
    if (!limit.includes("Trahison") && loyalty <= 2 && honest < 4 && roll < 5)
      return "Trahir";
    if (!limit.includes("Dissimulation") && guarded && roll < 4)
      return "Détourner";
    if (d.plan.motive === "Protection" || honest >= 4) return "Protéger";
    return limit.includes("Persuasion") ? "Écouter" : "Convaincre";
  }
  const choices = [resolve(a, x, c), resolve(c, y, a)];
  step.saga!.choices = choices;
  const refused = choices.includes("Refuser"),
    betray = choices.indexOf("Trahir"),
    divert = choices.indexOf("Détourner");
  const reconcile =
    z.relation === "Opposition" &&
    choices.includes("Protéger") &&
    choices.includes("Convaincre") &&
    betray < 0 &&
    divert < 0;
  const hostile =
    betray >= 0 || divert >= 0 || (z.relation === "Opposition" && !reconcile);
  step.why = people
    .map((k, i) => personName(s, k, b) + " · " + choices[i])
    .join(" / ");
  const common = [x.plan.house, x.plan.target].find(
    (k) =>
      k &&
      [y.plan.house, y.plan.target].includes(k) &&
      s.houses.some((h) => h.id === k),
  );
  const topic =
    r && (r.public || people.every((k) => r.known.includes(k)))
      ? "la pièce « " + r.title + " »"
      : common
        ? "le dossier « " + personName(s, common, b) + " »"
        : "ce dossier";
  const authorPair = people.map((k) => personName(s, k, b)).join(" et ");
  step.what = refused
    ? "Un interlocuteur refuse de donner suite."
    : a === c
      ? "Deux dossiers seront instruits ensemble."
      : betray >= 0
        ? "Un mandataire retourne la proposition contre son partenaire."
        : divert >= 0
          ? "Une fausse piste détourne l’enquête."
          : hostile
            ? "Les deux parties se disputent la priorité."
            : "Accord de circonstance pour vérifier " + topic + ".";
  if (!refused && betray < 0 && divert < 0) {
    if (reconcile)
      step.what =
        "Une garantie réciproque apaise le conflit autour de " + topic + ".";
    else if (z.relation === "Fusion")
      step.what = "Les deux enquêtes mettront leurs moyens en commun.";
    else if (z.relation === "Dépendance")
      step.what =
        "Une vérification commune conditionne la suite des opérations.";
    else if (z.relation === "Opportunisme")
      step.what =
        "Le premier signataire obtient la priorité sur " + topic + ".";
    else if (z.relation === "Diversion")
      step.what = "Une enquête parallèle attire l’attention sur " + topic + ".";
    else if (z.relation === "Conséquence")
      step.what = "Une décision antérieure oblige à réexaminer " + topic + ".";
  }
  step.what = authorPair + " · " + step.what;
  if (refused) step.result = "Refus";
  step.saga!.risk = refused
    ? [3, 3]
    : betray >= 0 || divert >= 0
      ? choices.map((_, i) => (i === (betray >= 0 ? betray : divert) ? -6 : 24))
      : hostile
        ? [12, 12]
        : z.relation === "Dépendance"
          ? [-6, -14]
          : z.relation === "Opportunisme"
            ? [-17, 6]
            : z.relation === "Diversion"
              ? [-15, 9]
              : z.relation === "Fusion"
                ? [-18, -18]
                : [-12, -12];
  step.major = !refused && (betray >= 0 || z.relation === "Fusion");
  if (!refused && (x.plan.house || y.plan.house))
    step.affair = affair.parse({
      house: x.plan.house || y.plan.house,
      other: x.plan.house ? y.plan.house : "",
      witnesses: people,
      changes: hostile ? { Stabilité: -2 } : { Influence: 2 },
      impact: hostile ? { Réputation: -2 } : { Influence: 2 },
      automatic: true,
    });
  if (a !== c)
    step.lines = [
      {
        speaker: a,
        text:
          choices[0] === "Refuser"
            ? "Je ne m’engagerai pas davantage."
            : choices[0] === "Protéger"
              ? "Si je vous ouvre " + topic + ", qui protégera les témoins ?"
              : "Accepteriez-vous de vérifier " + topic + " avec moi ?",
      },
      {
        speaker: c,
        text: refused
          ? "Alors tenons-nous-en là."
          : reconcile
            ? "Je garantis leur sécurité. En échange, mettons fin à nos querelles."
            : hostile
              ? "Montrez-moi vos garanties avant de parler d’entente."
              : choices[1] === "Protéger"
                ? "D’accord, à condition de garder les noms sous scellés."
                : "Comparons nos pièces. L’affaire restera entre nous.",
      },
    ];

  if (r && !refused && people.includes(r.holder)) {
    const next = r.holder === a ? c : a;
    if (!r.known.includes(r.holder))
      step.moves = [movement(w, r, "Lecture", r.holder)];
    else if (e.place && betray >= 0 && people[betray] === next)
      step.moves = [movement(w, r, "Vol", next)];
    else if (!hostile && a !== c && r.public)
      step.moves = [movement(w, r, "Copie", next)];
  }
  return step;
}
export function sagaAgenda(b: Book, w: World, s: State, where: Locate) {
  if (!w.saga.enabled || !w.plots.enabled) return;
  const prev = w.log.at(-1),
    year = period(w);
  if (prev?.saga?.stage === "Occasion" && valid(prev)) {
    s.tick = w.tick;
    s.at = dayAt(w);
    return response(b, w, s, prev, where);
  }
  const every = Math.max(2, Math.round(year / 4));
  if (
    w.tick + 1 >= slots(w) ||
    w.saga.director === "A" ||
    w.tick % every !== Math.min(every - 1, 13)
  )
    return;
  s.tick = w.tick;
  s.at = dayAt(w);
  let dense = 0;
  for (let i = w.log.length - 1; i >= 0; i--) {
    const e = w.log[i],
      ago = w.tick - e.tick;
    if (ago > year * Math.max(1, w.saga.spacing)) break;
    if (e.saga?.stage === "Occasion" && ago < year * w.saga.spacing) return;
    if (e.major && ago < year) dense++;
  }
  if (dense > 10) return;
  const pair = matchesFor(b, w, s, dossiers(w), where).find((p) => p.channel);
  if (!pair) return research(b, w, s);
  const { a, c, x, y, doc, reasons, channel, relation, place, prior } = pair;
  const causes = [x.last.id, y.last.id];
  if (prior) causes.push(prior.id);
  if (doc) {
    const origin = w.log
      .slice()
      .reverse()
      .find(
        (e) =>
          valid(e) &&
          e.moves?.some((m) => m.object === doc.id || m.copy?.id === doc.id),
      );
    if (origin) causes.push(origin.id);
  }
  const z = crossing.parse({
    stage: "Occasion",
    plots: [x.id, y.id],
    causes,
    relation,
    reasons,
    channel,
    object: doc?.id,
    automatic: w.saga.director === "C",
  });
  return incident(
    w,
    z,
    a,
    c === a ? "" : c,
    relation,
    channel +
      " · " +
      personName(s, a, b) +
      (a !== c ? " et " + personName(s, c, b) : ""),
    reasons.join(" · "),
    place,
  );
}
// A forgotten archive can surface where it was deposited, never in an unrelated hand.
function research(b: Book, w: World, s: State) {
  if (
    w.tick < period(w) ||
    w.log.slice(-40).some((e) => e.saga?.stage === "Objet")
  )
    return;
  const objects = objectsAt(w);
  for (const r of objects) {
    if (r.destroyed) continue;
    let who = r.holder;
    if (r.lost) {
      const home = s.houses.find(
        (h) =>
          h.enabled &&
          !h.shield &&
          r.subjects.includes(h.id) &&
          h.leader &&
          capable(w, s, h.leader) &&
          h.records.length,
      );
      if (!home || !(home.stock.Renseignement ?? 0)) continue;
      who = home.leader;
    }
    if (!who || (r.known.includes(who) && !r.lost) || !capable(w, s, who))
      continue;
    const m = movement(w, r, r.lost ? "Redécouverte" : "Lecture", who);
    const z = crossing.parse({
      stage: "Objet",
      object: r.id,
      causes: m.parent ? [m.parent] : [],
      witnesses: [who],
      automatic: true,
    });
    const e = incident(
      w,
      z,
      who,
      "",
      m.act,
      personName(s, who, b) + " · " + r.title,
      r.lost
        ? "Recherche dans les fonds d’une institution liée à la pièce."
        : "Examen d’une pièce détenue.",
    );
    e.moves = [m];
    return e;
  }
}
export function concludeSaga(b: Book, w: World, e: Incident) {
  if (e.saga?.stage !== "Décision" || e.result === "Interruption") return;
  recordAside(b, w, e, "Négociation · " + e.saga.channel);
  const rows = trackOf(b, { path: w.path }).rows;
  for (const k of e.saga.witnesses) {
    if (!b.cards.some((c) => c.id === k && c.agent)) continue;
    const data = {
      tick: e.tick,
      status: "Retenu" as const,
      turn: e.id,
      source: e.saga.channel,
      share: "Privé" as const,
      text: e.what,
    };
    rows.push(createChange(k, e.at, "Souvenir", data));
    if (
      e.target &&
      b.cards.some(
        (c) => c.id === (k === e.actor ? e.target : e.actor) && c.agent,
      )
    )
      rows.push(
        createChange(k, e.at, "Sentiment", {
          ...data,
          axis: "Confiance",
          other: k === e.actor ? e.target : e.actor,
          delta: e.saga.risk.some((n) => n > 0) ? -40 : 30,
        }),
      );
  }
}
