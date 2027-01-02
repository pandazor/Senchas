import { familyTurn, rememberAct, quayChildren } from "./heritage";
import { memory } from "./familyMemory";
import { contract } from "./dynasty";
import { dynastyAgenda, prepare, bindPromise } from "./dynasty";
import { caseSlot, feudAgenda, beginCase } from "./feuds";
import { prepareScars } from "./scars";
import { imprints, initiativeBias } from "./scarMemory";
import { annualSlot, historicAgenda, register } from "./horizons";
import { citizen } from "./society";
import {
  yearLength,
  ledgerOfLife,
  personalTurn,
  relayOptions,
  takeOver,
  concerns,
  needsConsent,
} from "./incarnation";
import { indexed } from "./indexes";
import { sagaAgenda, concludeSaga } from "./sagas";
import { inherit } from "./relics";
import { plotAgenda, concludePlot, intervention, cadence } from "./plots";
import { snapshot, applyAffair } from "./society";
import { collectiveAgenda, collectiveModes, conclude } from "./councils";
import { localLines } from "./worldDialogue";
import { effective } from "./agents";
import { type Book, type Change, id, who } from "./model";
import {
  active,
  createChange,
  relate,
  trackOf,
  judgment,
  projectSpeaker,
} from "./evolution";
import { draftMeeting, invitation, record, baseline } from "./round";
import {
  worldSchema,
  profile,
  place,
  signal,
  dayAt,
  slots,
  units,
  moment,
  event,
  goal,
  grave,
  type World,
  type Incident,
  type Actor,
  type Goal,
  type Signal,
} from "./worldModel";
export { dayAt, slots } from "./worldModel";
export const worldTrack = (b: Book, w: World) => trackOf(b, { path: w.path });

export function createWorld(
  b: Book,
  name: string,
  start: number,
  end: number,
  path = "main",
) {
  const rows = structuredClone(active(b, { path, at: start }));
  for (const r of rows) delete r.tick;
  const w = worldSchema.parse({
    path: id(),
    source: path,
    clock: b.clock,
    start,
    end,
    mode: "B",
    pace: ["Jour", "Date"].includes(b.clock) ? "Quotidien" : "Narratif",
    tick: 0,
    seed: 1 + Math.floor(Math.random() * 9999998),
    people: b.cards.filter((c) => c.agent).map((c) => profile(c.id)),
    places: [place("Place commune")],
    signals: [],
    actions: [],
    log: [],
    base: rows.map((r) => r.id),
  });
  if (!slots(w)) throw Error("Intervalle invalide");
  b.tracks.push({ id: w.path, name, rows });
  b.worlds.push(w);
  return w;
}
export function branchWorld(b: Book, w: World, tick: number, name: string) {
  const copy = pastWorld(w, tick);
  copy.path = id();
  const ids = new Set(copy.log.map((e) => e.id));
  const prev = new Map<string, string>();
  for (const e of copy.log) {
    const m = b.meetings.find((m) => m.id === e.meeting);
    if (!m) continue;
    const next = structuredClone(m);
    next.id = id();
    next.frame = { ...next.frame, path: copy.path };
    next.title = name + " · " + m.title;
    next.events = next.events.slice(
      0,
      e.affair?.deliberation ?? e.lines.length,
    );
    b.meetings.push(next);
    prev.set(m.id, next.id);
    e.meeting = next.id;
  }
  const rows = priorRows(b, w, copy, ids);
  for (const r of rows) if (r.meeting) r.meeting = prev.get(r.meeting);
  b.tracks.push({ id: copy.path, name, rows });
  b.worlds.push(copy);
  return copy;
}
// A late fork of a millennium could exceed the portable archive limit if the
// original journal and the alternative were stored in the same project.
export function arbitrationBook(
  b: Book,
  path: string,
  tick: number,
  title: string,
) {
  const w = b.worlds.find((t) => t.path === path);
  if (
    !w?.dynasty ||
    !w.log.some((e) => e.tick === tick && (e.dyn?.claims?.length || e.court))
  )
    throw Error("Décision introuvable");
  const next = forkAt(b, w, tick, title);
  const copy = next.worlds.find((t) => t.path === path)!;
  const s = snapshot(copy);
  const pending = dynastyAgenda(next, copy, s);
  if (pending) {
    if (copy.era) register(copy, pending, s);
    copy.pending = pending;
  }
  return next;
}
function forkAt(b: Book, w: World, tick: number, title: string) {
  const path = w.path;
  const copy = pastWorld(w, tick);
  copy.mode = copy.plots.creation = copy.saga.director = "B";
  const ids = new Set(copy.log.map((e) => e.id));
  const later = new Set(
    w.log.filter((e) => e.tick >= tick && e.meeting).map((e) => e.meeting),
  );
  const next: Book = {
    ...b,
    title,
    worlds: b.worlds.map((t) => (t === w ? copy : t)),
    tracks: b.tracks.map((t) =>
      t.id === path
        ? { ...t, name: title, rows: priorRows(b, w, copy, ids) }
        : t,
    ),
    meetings: b.meetings.filter((m) => !later.has(m.id)),
  };
  return next;
}
export function beforeTrace(b: Book, path: string, tick: number) {
  const w = b.worlds.find((t) => t.path === path);
  if (!w?.heritage || !w.log.some((e) => e.tick === tick && e.echo))
    throw Error("Trace absente");
  const next = forkAt(b, w, tick, b.title + " · Autre choix");
  next.worlds.find((t) => t.path === path)!.play!.auto = false;
  return next;
}
function pastWorld(w: World, tick: number) {
  const copy = structuredClone({
    ...w,
    log: w.log.filter((e) => e.tick < tick),
  });
  copy.tick = Math.max(0, Math.min(w.tick, tick));
  delete copy.pending;
  const later = new Set(
    copy.society.promotions
      .filter((p) => p.tick > copy.tick)
      .map((p) => p.card),
  );
  copy.people = copy.people.filter((p) => !later.has(p.who));
  copy.society.promotions = copy.society.promotions.filter(
    (p) => p.tick <= copy.tick,
  );
  copy.society.houses = copy.society.houses.filter((h) => h.since <= copy.tick);
  for (const h of copy.society.houses) {
    h.records = h.records.filter((r) => r.since <= copy.tick);
    h.members = h.members.filter((m) => !later.has(m.who));
    if (later.has(h.leader)) h.leader = "";
    if (later.has(h.heir)) h.heir = "";
  }
  copy.society.links = copy.society.links.filter(
    (l) =>
      copy.society.houses.some((g) => g.id === l.from) &&
      copy.society.houses.some((g) => g.id === l.to),
  );

  copy.plots.drives = copy.plots.drives.filter((d) => d.since <= copy.tick);
  copy.saga.objects = copy.saga.objects.filter((r) => r.since <= copy.tick);
  copy.saga.threads = copy.saga.threads.filter((t) => t.since <= copy.tick);
  if (copy.era) {
    if (copy.era.since > copy.tick) delete copy.era;
    else copy.era.stories = copy.era.stories.filter((t) => t.at <= copy.tick);
  }
  if (copy.dynasty && copy.dynasty.since > copy.tick) delete copy.dynasty;
  if (copy.heritage && copy.heritage.since > copy.tick) delete copy.heritage;
  if (copy.play && copy.play.since > copy.tick) delete copy.play;
  if (copy.dynasty?.court !== undefined && copy.dynasty.court > copy.tick)
    delete copy.dynasty.court;
  return copy;
}
function priorRows(b: Book, w: World, copy: World, ids: Set<string>) {
  const source = worldTrack(b, w).rows;
  const rows = structuredClone(
    source.filter(
      (r) =>
        w.base.includes(r.id) ||
        ids.has(r.turn || "") ||
        (r.tick !== undefined ? r.tick < copy.tick : r.at < dayAt(copy)),
    ),
  );
  const keep = new Set(rows.map((r) => r.id));
  return rows.filter((r) => !r.ref || keep.has(r.ref));
}
export function addSignal(w: World, from: string, text: string) {
  const s = signal.parse({
    id: id(),
    from,
    text,
    source: "",
    rule: "Libre",
    at: dayAt(w),
  });
  w.signals.push(s);
  return s;
}
export function relayChain(w: World, e: Incident) {
  const chain = [e],
    byId = new Map(w.log.map((v) => [v.id, v]));
  while (chain[0].news?.parent) {
    const parent = byId.get(chain[0].news.parent);
    if (
      !parent ||
      parent.tick >= chain[0].tick ||
      parent.news?.root !== e.news?.root
    )
      break;
    chain.unshift(parent);
  }
  return chain;
}
function address(w: World, p: Actor, part: number) {
  return p.schedule[part] || w.places[0]?.id;
}
export function where(w: World, person: string, t = w.tick) {
  const p = w.people.find((x) => x.who === person);
  if (
    !p?.enabled ||
    (w.era?.version === 2 && imprints(w, t).missing.has(person)) ||
    w.log.some(
      (e) =>
        ((e.actor === person && e.act === "Disparaître") ||
          (e.act === "Décès" && e.affair?.subject === person)) &&
        e.result === "Réussite" &&
        e.tick < t,
    )
  )
    return "";
  const { h, part } = moment(w, t);
  const l = w.places.find((x) => x.id === address(w, p, part));
  if (!l || (l.allowed.length && !l.allowed.includes(person))) return "";
  if (
    l.open <= l.close ? h < l.open || h >= l.close : h < l.open && h >= l.close
  )
    return "";
  if (w.pace !== "Narratif" && l.travel) {
    for (let i = 1; i <= 4; i++) {
      const past = (part - i + 4) % 4;
      if (address(w, p, past) === l.id) continue;
      if ((h - [6, 12, 18, 22][(past + 1) % 4] + 24) % 24 < l.travel) return "";
      break;
    }
  }
  return l.id;
}
function dice(w: World, salt: number) {
  let x =
    Math.imul(w.tick + 1, 0x45d9f3b) ^ Math.imul(salt + 1, 0x9e3779b1) ^ w.seed;
  x = Math.imul(x ^ (x >>> 16), 0x21f0aaad);
  x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
  return ((x ^ (x >>> 15)) >>> 0) % 100;
}
export const achieved = (w: World, key: string) =>
  !!key &&
  w.log.some(
    (e) =>
      e.result === "Réussite" && [e.act, e.what, e.goal, e.id].includes(key),
  );
export const completed = (w: World, g: Goal) =>
  w.log.find(
    (e) =>
      e.goal === g.id &&
      (!g.fixed || e.result === "Réussite" || e.kind === "Auteur"),
  );
export function aims(w: World, p: Actor) {
  return [
    ...p.goals,
    ...w.log.flatMap((e) =>
      e.next && (e.news ? e.target : e.actor) === p.who ? [e.next] : [],
    ),
  ];
}
const talents = (p: Actor, key: keyof Actor["skills"]) => p.skills[key] ?? 3;
export function obligations(b: Book, w: World) {
  const rows = active(b, { at: dayAt(w), path: w.path });
  const done = new Set(
    rows.filter((r) => r.kind === "Issue").map((r) => r.ref),
  );
  return rows.filter((r) => r.kind === "Engagement" && !done.has(r.id));
}
function progress(b: Book, w: World, e: Incident) {
  const people = [e.actor, e.target]
    .filter(Boolean)
    .map((k) => b.cards.find((c) => c.id === k && c.agent));
  if (!people.every((c) => !!c)) return;
  if (e.lines.length) {
    const m = draftMeeting(b);
    m.seats = people.map((c) => invitation(c!));
    m.title = who(b, e.actor) + " et " + who(b, e.target) + " · " + e.at;
    m.place = w.places.find((p) => p.id === e.place)?.name || "";
    m.frame = { path: w.path, at: e.at, tick: e.tick };
    m.moment = moment(w, e.tick).label;
    m.topic = e.private ? "Échange privé" : e.what;
    m.bonds = baseline(b, m);
    for (const l of e.lines)
      m.events.push(
        record(b, m, {
          kind: e.private ? "Aparté" : "Réplique",
          audience: [e.actor, e.target],
          cause: "Vie du monde · " + e.act,
          speaker: l.speaker,
          text: l.text,
          target: l.speaker === e.actor ? e.target : e.actor,
        }),
      );
    e.meeting = m.id;
    b.meetings.push(m);
  }
  const rows = worldTrack(b, w).rows;
  const change = (
    k: string,
    kind: Change["kind"],
    text: string,
    params: Partial<Change> = {},
  ) =>
    rows.push(
      createChange(k, e.at, kind, {
        status: "Retenu",
        tick: e.tick,
        turn: e.id,
        source: "Vie du monde · " + e.act,
        text,
        ...params,
      }),
    );
  const good = e.result === "Réussite";
  change(e.actor, "Souvenir", e.act + " · " + e.what + " · " + e.result, {
    other: e.target || undefined,
    share: e.private ? "Privé" : e.target ? "Duo" : "Public",
    importance: e.major ? 5 : 2,
    intensity: e.major ? 5 : 2,
    emotion: good ? "Joie" : e.result === "Refus" ? "Gêne" : "Inquiétude",
  });
  if (good && e.goal) {
    const duty = obligations(b, w).find(
      (r) => r.who === e.actor && r.text === e.what,
    );
    if (duty)
      change(e.actor, "Issue", "Tenue", { ref: duty.id, other: duty.other });
  }
  if (!e.target || e.result === "Abandon") return;
  if (e.lines.length)
    change(
      e.target,
      "Souvenir",
      e.news
        ? "Selon " + who(b, e.actor) + " · " + e.news.version
        : e.private
          ? "Entretien privé avec " + who(b, e.actor)
          : e.what + " · " + e.result,
      {
        other: e.actor,
        confidence: e.news?.certainty ?? 4,
        emotion: e.news
          ? "Surprise"
          : grave.includes(e.act)
            ? "Colère"
            : "Calme",
        intensity: e.major ? 5 : 2,
        share: e.private ? "Privé" : "Duo",
      },
    );
  if (!e.lines.length && !grave.includes(e.act)) return;
  const delta = grave.includes(e.act) && good ? -160 : good ? 35 : -25;
  change(e.target, "Sentiment", e.act, {
    other: e.actor,
    axis: "Confiance",
    delta,
  });
}
function commit(
  b: Book,
  w: World,
  e: Incident,
  state?: ReturnType<typeof snapshot>,
) {
  if (e.kind !== "Auteur" || e.result !== "Refus") {
    if (w.heritage) {
      if (e.lived || e.court || e.dyn) rememberAct(w, state ?? snapshot(w), e);
      if (e.dyn?.claims?.length) {
        const decisions = memory(w).byHolder;
        for (const claimant of e.dyn.claims) {
          const decision = decisions.get(claimant.id);
          if (decision && decision.echo.family)
            e.causes = [...new Set([...(e.causes ?? []), decision.id])];
        }
      }
    }
    inherit(w, e, state);
    if (e.saga) concludeSaga(b, w, e);
    else if (e.plot) concludePlot(b, w, e);
    else if (e.affair) conclude(b, w, e);
    else if (!e.lived && !e.echo) progress(b, w, e);
  }
  w.log.push(e);
  w.tick++;
  delete w.pending;
}
export function decide(b: Book, w: World, yes: boolean) {
  const e = w.pending;
  if (!e) return;
  if (yes) {
    if (w.dynasty && e.feud && !e.dyn) bindPromise(b, w, snapshot(w), e);
    e.approved = true;
    commit(b, w, e);
  } else if (e.plot && !e.plot.start && !e.plot.hire) {
    const stop = intervention(
      w,
      e.plot.id,
      "Abandonner",
      "Veto de l’auteur · " + e.act,
    );
    if (stop) {
      stop.result = "Refus";
      w.log.push(stop);
      w.tick++;
      delete w.pending;
    }
  } else
    commit(b, w, {
      ...e,
      kind: "Auteur",
      private: e.echo ? true : e.private,
      result: "Refus",
      why: "Veto de l’auteur · " + e.why,
      news: undefined,
      next: undefined,
      lines: [],
      target: "",
    });
}
export function steer(
  b: Book,
  w: World,
  plot: string,
  act: string,
  reason: string,
) {
  if (w.pending || w.tick >= slots(w)) return;
  const e = intervention(w, plot, act, reason);
  if (e) {
    e.approved = true;
    commit(b, w, e);
  }
}
export function intervene(b: Book, w: World, actor: string, what: string) {
  if (
    w.pending ||
    w.tick >= slots(w) ||
    !what.trim() ||
    !b.cards.some((c) => c.id === actor && c.agent)
  )
    return;
  commit(
    b,
    w,
    event.parse({
      id: id(),
      at: dayAt(w),
      tick: w.tick,
      actor,
      target: "",
      place: where(w, actor),
      act: "Intervention",
      what,
      why: "Décision de l’auteur",
      score: 0,
      major: false,
      kind: "Auteur",
      result: "Réussite",
      private: true,
    }),
  );
}
function permitted(w: World, s: Signal, p: Actor, to: Actor, trust: number) {
  switch (s.rule) {
    case "Jamais":
      return false;
    case "Confident":
      return to.who === s.confidant;
    case "Condition":
      return achieved(w, s.condition);
    case "Pression":
      return w.log.some(
        (e) =>
          e.actor === to.who &&
          e.target === p.who &&
          e.act === "Menacer" &&
          e.result === "Réussite",
      );
    case "Faveur":
      return (
        trust >= 3 &&
        w.log.some(
          (e) =>
            e.actor === to.who &&
            e.target === p.who &&
            ["Soutenir", "Protéger"].includes(e.act) &&
            e.result === "Réussite",
        )
      );
    case "Accident":
      return dice(w, 48) < talents(p, "Impulsivité") * 2;
    default:
      return true;
  }
}
function agenda(b: Book, w: World, choices?: Incident[]) {
  const open = new Map(
    w.people.map((p) => [p, aims(w, p).filter((g) => !completed(w, g))]),
  );
  // A failed, persistent objective is reconsidered less often on long runs.
  const retry = new Map<string, number>();
  for (const list of open.values())
    for (const g of list) {
      if (!g.fixed) continue;
      const attempts = w.log.filter((e) => e.goal === g.id);
      const last = attempts.at(-1);
      if (last)
        retry.set(
          g.id,
          last.tick + units(w) * Math.min(90, 2 ** (attempts.length - 1)),
        );
    }
  const signals = w.signals
    .filter((s) => s.rule !== "Jamais" && s.text.trim())
    .map((s) => {
      const holders = new Map<string, Incident | undefined>([
        [s.from, undefined],
      ]);
      for (const e of w.log)
        if (e.news?.root === s.id && e.result === "Réussite")
          holders.set(e.target, e);
      return { s, holders };
    })
    .filter(({ s, holders }) =>
      w.people.some(
        (p) =>
          p.enabled &&
          !holders.has(p.who) &&
          (s.rule !== "Confident" || s.confidant === p.who),
      ),
    );
  const duties = obligations(b, w);
  const absent = new Set(
    w.log
      .filter((e) => e.result === "Réussite" && e.act === "Disparaître")
      .map((e) => e.actor),
  );
  for (const e of w.log)
    if (
      e.affair &&
      e.kind !== "Auteur" &&
      e.result === "Réussite" &&
      e.act === "Décès"
    )
      absent.add(e.affair.subject);
  if (w.era?.version === 2)
    for (const id of imprints(w).missing.keys()) absent.add(id);
  for (const p of w.society.lives) if (p.protected) absent.add(p.who);
  const cast = w.people.filter(
    (p) =>
      p.enabled &&
      !absent.has(p.who) &&
      b.cards.some((c) => c.id === p.who && c.agent),
  );
  const firstGoal = Math.min(
    Infinity,
    ...[...open.values()]
      .flat()
      .filter((g) => g.title.trim())
      .map((g) => g.since ?? -Infinity),
  );
  const firstSignal = Math.min(Infinity, ...signals.map(({ s }) => s.at));
  const cache = new Map<string, ReturnType<typeof relate>>();
  const affinity = (a: string, t: string, at: number) => {
    const key = a + ":" + t + ":" + at;
    if (!cache.has(key)) cache.set(key, relate(b, a, t, { path: w.path, at }));
    return cache.get(key)!;
  };
  return () => {
    const at = dayAt(w),
      { part } = moment(w);
    const daily = units(w);
    if (w.clock === "Année" && daily === 64 && w.tick % 8) return;
    const quiet = w.clock === "Date" || w.clock === "Jour";
    const interval = quiet
      ? daily * (w.tick < daily * 31 ? 3 : w.society.houses.length ? 90 : 18)
      : 2;
    const visit =
      w.tick % interval === (daily === 1 ? 0 : daily === 24 ? 19 : 2);
    if (!visit && firstGoal > at && firstSignal > at) return;
    const present = cast.filter((p) => {
      const c = b.cards.find((c) => c.id === p.who)!;
      return (
        w.clock !== "Chapitre" ||
        ((c.since ?? 0) <= at && at <= (c.until ?? Infinity))
      );
    });
    const plans: Incident[] = [];
    const locations = new Map(present.map((p) => [p, where(w, p.who)]));
    for (const [i, p] of present.entries()) {
      const actor = p.who,
        card = b.cards.find((c) => c.id === actor)!,
        here = locations.get(p)!,
        activity = p.activities[part];
      const contacts = here
        ? present.filter(
            (x) =>
              x !== p &&
              locations.get(x) === here &&
              x.activities[part] !== "Se reposer",
          )
        : [];
      const base = { actor, place: here, tick: w.tick, at };
      const sk = (k: keyof Actor["skills"]) => talents(p, k);
      const force =
        sk("Initiative") +
        sk("Impulsivité") -
        sk("Patience") +
        (dice(w, i) % 5);
      const resting = activity === "Se reposer";
      const obligation = duties.find((r) => r.who === actor);
      for (const [j, g] of (open.get(p) || []).entries()) {
        if (
          !g.title.trim() ||
          (g.since ?? -Infinity) > at ||
          (retry.get(g.id) ?? 0) > w.tick
        )
          continue;
        const abandon =
          !g.fixed && (achieved(w, g.stop) || (g.due ?? Infinity) < at);
        const urgent = (g.due ?? Infinity) <= at || g.urgency === 5;
        const remote = g.action === "Écrire";
        const target = present.find((x) => x.who === g.target);
        const risk = grave.includes(g.action) || g.major;
        if (risk && (p.protected || target?.protected)) continue;
        if (
          !abandon &&
          ((g.requires && !achieved(w, g.requires)) ||
            (g.location && here !== g.location) ||
            (g.target &&
              (!target ||
                target === p ||
                (!remote && !contacts.includes(target)))) ||
            (resting && !urgent) ||
            (!here && !remote))
        )
          continue;
        const tie = target ? affinity(actor, target.who, at) : null;
        const social = tie
          ? Math.round(
              (tie.Respect + tie.Confiance + tie.Empathie - tie.Haine) *
                (risk ? -1 : 1),
            )
          : 0;
        const urgency = urgent ? 24 : g.urgency * 3;
        const duty =
          obligation?.text === g.title
            ? 18 + sk("Discipline")
            : obligation
              ? -sk("Discipline")
              : 0;
        const frame = { path: w.path, at };
        const voice = effective(projectSpeaker(b, card, frame, g.target));
        const mood = judgment(b, card, frame, g.target);
        const resolve =
          mood === "Colère"
            ? sk("Impulsivité")
            : mood === "Inquiétude"
              ? -sk("Prudence")
              : 0;
        const riskCost = risk
          ? sk("Prudence") + voice.Honneur - sk("Audace")
          : 0;
        const conviction = initiativeBias(w, p.who, g.action, risk);
        const score =
          resolve +
          conviction +
          g.importance * 5 +
          urgency +
          force +
          social +
          duty -
          riskCost +
          (activity === g.action ? 8 : -sk("Discipline"));
        if (!abandon && score < 10) continue;
        const help = contacts.filter((c) => g.helpers.includes(c.who)).length;
        const rivals = contacts.filter((c) => g.rivals.includes(c.who)).length;
        const roll = dice(w, i * 33 + j + 43);
        const chance =
          g.chance === 0 || g.chance === 100
            ? g.chance
            : Math.min(
                96,
                Math.max(
                  4,
                  g.chance +
                    social +
                    (help - rivals) * 12 +
                    sk("Manipulation") -
                    3,
                ),
              );
        const refusal =
          tie && target && tie.Confiance < 1.6 && !remote && !risk && roll > 40;
        const result = abandon
          ? "Abandon"
          : refusal
            ? "Refus"
            : roll < chance
              ? "Réussite"
              : roll >= 95
                ? "Imprévu"
                : roll >= 86
                  ? "Interruption"
                  : "Échec";
        const why = [
          g.why,
          mood,
          abandon
            ? g.abandon || "Échéance passée ou condition d’arrêt"
            : g.success && result === "Réussite"
              ? g.success
              : "",
          activity + " prévu",
          "priorité " + g.importance + "/5",
          "urgence " + g.urgency + "/5",
          obligation ? "engagement · " + obligation.text : "",
          social ? "affinités " + social : "",
          conviction ? "conviction acquise " + conviction : "",
          help + " soutien(s), " + rivals + " rival(aux)",
          abandon ? "" : "tirage " + roll + " sur 100, seuil " + chance,
          g.sacrifice ? "enjeu · " + g.sacrifice : "",
        ];
        plans.push(
          event.parse({
            ...base,
            id: id(),
            target: abandon ? "" : g.target,
            parent: w.log.find((e) => e.next?.id === g.id)?.id || "",
            goal: g.id,
            act: g.action,
            what: g.title,
            why: why.filter(Boolean).join(" · "),
            score,
            private: g.secret,
            major: risk,
            kind:
              !g.target || abandon
                ? "Action"
                : remote
                  ? "Message"
                  : "Rencontre",
            result,
          }),
        );
      }
      if (resting || !contacts.length) continue;
      for (const { s, holders } of signals) {
        if (!holders.has(actor) || s.at > at) continue;
        const prev = holders.get(actor),
          hops = (prev?.news?.hops || 0) + 1;
        for (const to of contacts) {
          if (
            holders.has(to.who) ||
            ((p.protected || to.protected) && s.rule !== "Libre")
          )
            continue;
          const trust = affinity(actor, to.who, at).Confiance;
          if (!permitted(w, s, p, to, trust)) continue;
          const version =
            s.versions[hops - 1]?.trim() || prev?.news?.version || s.text;
          const certainty = Math.max(
            0,
            (prev?.news?.certainty ?? s.certainty) -
              (hops > 1 || version !== s.text ? 1 : 0),
          );
          const secret = s.rule !== "Libre";
          const listener = b.cards.find((c) => c.id === to.who)!;
          const verify =
            certainty <= 2 &&
            (listener.traits.Curiosité >= 4 || listener.traits.Méfiance >= 4) &&
            !w.log.some(
              (e) => e.news?.root === s.id && e.next && e.target === to.who,
            );
          const next = verify
            ? {
                ...goal("Vérifier le témoignage de " + who(b, p.who)),
                action: "Vérifier",
                secret: true,
                why: "Information incertaine · " + version,
              }
            : undefined;
          plans.push(
            event.parse({
              ...base,
              id: id(),
              target: to.who,
              act: "Relayer une rumeur",
              next,
              what: version,
              why: [
                s.source || "Source orale",
                s.rule,
                "confiance " + trust.toFixed(1) + "/5",
                "relais " + hops,
              ].join(" · "),
              major: secret,
              private: secret,
              kind: "Transmission",
              result: "Réussite",
              score: 24 + force + Math.round(trust) + sk("Opportunisme"),
              news: {
                root: s.id,
                parent: prev?.id || "",
                version,
                certainty,
                hops,
              },
            }),
          );
        }
      }
      if (visit) {
        const to = contacts[dice(w, i + 8) % contacts.length];
        const faith = affinity(actor, to.who, at).Confiance;
        const last = w.log
          .slice()
          .reverse()
          .find(
            (e) =>
              e.kind !== "Auteur" && (e.target === actor || e.actor === actor),
          );
        const refusal = faith < 1.4 || dice(w, i + 29) < 10;
        const act =
          activity === "Visiter"
            ? last && last.actor === to.who && last.result === "Réussite"
              ? "Remercier"
              : dice(w, i + 11) > 50
                ? "Inviter"
                : "Visiter"
            : activity;
        const what =
          last?.result === "Refus"
            ? "Reprendre contact"
            : act === "Inviter"
              ? "Proposer une sortie"
              : act === "Remercier"
                ? "Exprimer sa gratitude"
                : "Prendre des nouvelles";
        const next =
          refusal &&
          sk("Initiative") >= 3 &&
          !w.log.some((e) => e.next && e.actor === actor && e.target === to.who)
            ? {
                ...goal("Rétablir le dialogue", to.who),
                action: "Présenter ses excuses",
                why: "Une conversation a tourné court.",
                secret: false,
              }
            : undefined;
        plans.push(
          event.parse({
            ...base,
            id: id(),
            target: to.who,
            act,
            what,
            why:
              "Présence commune · " +
              activity +
              " · confiance " +
              faith.toFixed(1) +
              "/5",
            score: 5 + force + sk("Opportunisme"),
            major: false,
            kind: "Rencontre",
            result: refusal ? "Refus" : "Réussite",
            next,
            parent: last?.id || "",
          }),
        );
      }
    }
    plans.sort((a, b) => b.score - a.score);
    if (choices)
      choices.push(...plans.filter((e) => !e.private && !e.news).slice(0, 6));
    const e = plans[0];
    if (!e) return;
    e.alternatives = plans
      .slice(1, 4)
      .map((x) => who(b, x.actor) + " · " + x.act + " (" + x.score + ")");
    e.lines = localLines(b, w, e);
    return e;
  };
}
function nextReview(w: World, groups: number) {
  const year = w.society.yearDays,
    next = w.tick + 1;
  const window = groups * 2 + 2,
    day = next % year;
  if (
    day <= window ||
    day >= year - 1 - window ||
    w.log.at(-1)?.saga?.stage === "Occasion"
  )
    return next;
  function due(period: number, index: number) {
    return (
      next + ((Math.min(index, period - 1) - (next % period) + period) % period)
    );
  }
  return Math.min(
    w.era ? annualSlot(w, next) : Infinity,
    caseSlot(w, next),
    due(Math.max(1, Math.min(7, Math.floor(year / 12))), 0),
    next + year - 1 - window - day,
    w.plots.enabled ? due(cadence(w), 2) : Infinity,
    w.saga.enabled ? due(Math.max(2, Math.round(year / 4)), 13) : Infinity,
  );
}
export function advance(b: Book, w: World, count: number, untilEvent = false) {
  voyage(b, w, count, untilEvent)();
}
export function voyage(
  b: Book,
  w: World,
  count: number,
  untilEvent = false,
  quantum = Infinity,
) {
  const steps = simulate(b, w, count, untilEvent, quantum);
  const cache = new Map();
  return () => indexed(w, () => steps.next(), cache);
}
function* simulate(
  b: Book,
  w: World,
  count: number,
  untilEvent: boolean,
  quantum: number,
) {
  let checkpoint = w.tick + quantum;
  const end = Math.min(slots(w), w.tick + count);
  if (w.pending || w.tick >= end) return;
  const state =
    w.society.houses.length || w.plots.enabled ? snapshot(w) : undefined;
  const chooseAgenda = () =>
    state && w.people.every((p) => citizen(state, p.who)?.died !== undefined)
      ? undefined
      : agenda(b, w);
  let choose = chooseAgenda();
  while (w.tick < end) {
    if (w.tick >= checkpoint) {
      yield state;
      checkpoint = w.tick + quantum;
    }
    if (state && w.play) {
      state.tick = w.tick;
      state.at = dayAt(w);
      const turn = personalTurn(w, state);
      if (turn === "death") {
        if (w.mode !== "C" || !w.play.auto) return;
        const heir = relayOptions(w, state)[0];
        if (!heir || !takeOver(w, heir.who, state, true)) return;
        if (untilEvent) return;
        continue;
      }
      if (w.heritage) {
        const prev = w.log.at(-1),
          first = w.log[0];
        if (
          w.heritage.story === 2 &&
          first?.echo?.choice === 2 &&
          first.kind !== "Auteur" &&
          first.result === "Réussite" &&
          w.tick >= 1 &&
          w.tick <= 3
        ) {
          const adoption = contract(b, w, state, {
            kind: "Adoption",
            who: "alix",
            to: quayChildren[w.tick - 1],
            form: "Familiale",
            home: "maison-anonyme",
            other: "quais",
          });
          if (adoption) {
            adoption.causes = [first.id];
            if (w.mode !== "C") {
              w.pending = adoption;
              return;
            }
            commit(b, w, adoption, state);
            applyAffair(state, adoption, true);
            if (untilEvent) return;
            continue;
          }
        }
        // Revisit old clauses on relevant changes and at calendar boundaries only.
        if (
          !prev ||
          w.tick % yearLength(w) === 0 ||
          (prev.tick === w.tick - 1 &&
            (prev.echo ||
              prev.dyn ||
              prev.lived ||
              prev.affair?.child ||
              ["Extinction", "Décès", "Succession"].includes(prev.act) ||
              prev.history?.stage === "Guerre" ||
              prev.court?.stage === "Guerre" ||
              prev.kind === "Rencontre"))
        ) {
          const inherited = familyTurn(w, state);
          if (inherited) {
            const mine = inherited.actor === ledgerOfLife(w).active;
            if (w.mode === "A" || (w.mode === "B" && mine && inherited.major)) {
              w.pending = inherited;
              return;
            }
            commit(b, w, inherited, state);
            applyAffair(state, inherited, true);
            if (untilEvent && mine) return;
            continue;
          }
        }
      }
      if (turn) {
        if (w.mode === "A" || (w.mode === "B" && turn.major)) {
          w.pending = turn;
          return;
        }
        commit(b, w, turn, state);
        applyAffair(state, turn);
        if (untilEvent && turn.major) return;
        continue;
      }
    }
    const e =
      (state &&
        ((w.dynasty && dynastyAgenda(b, w, state)) ||
          (w.era && historicAgenda(w, state)) ||
          (w.era?.feuds && feudAgenda(w, state)) ||
          sagaAgenda(b, w, state, where) ||
          plotAgenda(b, w, state) ||
          (w.society.houses.length
            ? collectiveAgenda(b, w, state)
            : undefined))) ||
      choose?.();
    if (!e) {
      // Only skip dates when every individual agenda is exhausted. Date calendars,
      // directed events and sub-day schedules still run one tick at a time.
      w.tick =
        !choose && state && w.clock === "Jour" && units(w) === 1
          ? Math.min(
              end,
              nextReview(w, state.houses.length),
              w.heritage
                ? (Math.floor(w.tick / yearLength(w)) + 1) * yearLength(w)
                : Infinity,
            )
          : w.tick + 1;
      continue;
    }
    if (state && w.dynasty && e.affair) {
      bindPromise(b, w, state, e);
      prepare(w, state, e, b);
    }
    if (w.era && state && e.affair && !e.plot && !e.saga) register(w, e, state);
    if (state && w.era?.version === 2 && e.affair) prepareScars(w, state, e);
    if (state && w.era?.feuds && e.affair) beginCase(w, state, e);
    const modes =
      e.affair && state
        ? collectiveModes(w, state, e)
        : w.people
            .filter((p) => [e.actor, e.target].includes(p.who))
            .map((p) => p.mode || w.mode);
    if (e.feud || e.dyn || e.court) modes.push(w.mode);
    if (e.scars) {
      modes.push(w.mode);
      for (const p of w.people)
        if (
          p.mode &&
          e.scars.some(
            (t) =>
              t.who === p.who ||
              t.parties?.some((f) => f.members.includes(p.who)),
          )
        )
          modes.push(p.mode);
    }
    if (e.saga) {
      modes.push(w.mode);
      if (e.saga.plots.length)
        for (const h of w.society.houses)
          if (
            h.mode &&
            w.log.some(
              (k) =>
                k.plot?.start?.house === h.id &&
                e.saga!.plots.includes(k.plot.id),
            )
          )
            modes.push(h.mode);
    }
    if (e.plot) {
      modes.push(w.mode);
      for (const p of w.people)
        if (p.mode && [e.actor, e.target, e.plot.start?.target].includes(p.who))
          modes.push(p.mode);
    }
    if (
      w.play
        ? needsConsent(w, e)
        : (e.saga && e.saga.stage !== "Décision" && w.saga.director === "B") ||
          (w.saga.enabled &&
            e.affair?.child &&
            e.affair.automatic &&
            ["Adoption", "Recrutement"].includes(e.act) &&
            w.plots.creation === "B") ||
          (e.plot?.hire && w.plots.creation === "B") ||
          modes.includes("A") ||
          (e.major && modes.includes("B"))
    ) {
      w.pending = e;
      return;
    }
    commit(b, w, e, state);
    if (state && e.affair) applyAffair(state, e, !!w.era);
    if (
      w.play
        ? (untilEvent || w.pauseMajor) && concerns(w, e)
        : untilEvent || (e.major && w.pauseMajor)
    )
      return;
    if (
      w.tick < end &&
      (e.plot ||
        !e.affair ||
        e.act === "Décès" ||
        e.scars?.some((t) =>
          ["Retour", "Disparition", "Captivité"].includes(t.status ?? ""),
        ) ||
        e.affair.votes.length)
    )
      choose = chooseAgenda();
  }
}
export function detect(b: Book, w: World) {
  const list = obligations(b, w)
    .filter((r) => r.due !== undefined && r.due < dayAt(w))
    .map((r) => who(b, r.who) + " · " + r.duty + " en retard · " + r.text);
  for (const p of w.people) {
    const seen = w.log.filter((e) => e.news && e.target === p.who);
    const subjects = new Map<string, Set<string>>();
    for (const e of seen) {
      const topic = w.signals.find((s) => s.id === e.news?.root)?.topic.trim();
      if (!topic) continue;
      const reports = subjects.get(topic) || new Set<string>();
      reports.add(e.what);
      subjects.set(topic, reports);
    }
    for (const [topic, reports] of subjects)
      if (reports.size > 1)
        list.push(
          who(b, p.who) + " · " + topic + " · plusieurs récits à confronter",
        );
    for (const g of aims(w, p))
      if (!completed(w, g) && g.due !== undefined && dayAt(w) > g.due)
        list.push(who(b, p.who) + " · objectif en retard · " + g.title);
  }
  for (const e of w.log)
    if (e.news && e.private)
      list.push(
        who(b, e.actor) +
          " a confié une information sensible à " +
          who(b, e.target),
      );
  return list;
}

export function availablePlans(b: Book, w: World) {
  const options: Incident[] = [];
  if (!w.pending && w.tick < slots(w)) agenda(b, w, options)();
  return options;
}
