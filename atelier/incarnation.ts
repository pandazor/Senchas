import { recordOf } from "./familyMemory";
import type { Book } from "./model";
import {
  type World,
  type Incident,
  event,
  dayAt,
  units,
  yearLength,
  slots,
} from "./worldModel";
import type { Life } from "./societyModel";
import {
  type State,
  citizen,
  age,
  living,
  rule,
  roster,
  norm,
  childrenOf,
  valid,
  visibleEvents,
  snapshot,
} from "./society";
import { type Verb, verbs, activities, lived } from "./incarnationModel";
import { ledger, policy, free, kin } from "./lineage";
import { projection } from "./indexes";
import { petition } from "./court";
import { request } from "./dynasty";
import { pact } from "./dynastyModel";

function initial() {
  return {
    skills: 0,
    health: 90,
    influence: 0,
    reputation: 50,
    debt: 0,
    army: false,
    profession: "Sans métier",
    place: "",
    until: 0,
    last: -1,
    ties: new Map<string, number>(),
    wards: new Set<string>(),
  };
}
type Story = ReturnType<typeof initial>;
function entry(map: Map<string, Story>, id: string) {
  if (!map.has(id)) map.set(id, initial());
  return map.get(id)!;
}
const lives = projection(
  () => ({
    active: "",
    past: [] as string[],
    people: new Map<string, Story>(),
    since: 0,
  }),
  (v, e) => {
    if (e.echo && valid(e)) {
      const v1 = entry(v.people, e.echo.holder);
      if (
        e.kind === "Transmission" &&
        e.echo.stage === "Fondation" &&
        e.echo.subject &&
        e.echo.subject === e.target
      ) {
        const q = entry(v.people, e.target);
        if (e.act === "Fonder une école") q.skills = norm(q.skills + 8);
        q.ties.set(
          e.actor,
          Math.max(
            -100,
            Math.min(100, (q.ties.get(e.actor) ?? 0) + e.echo.sign * 12),
          ),
        );
      }
      v1.skills = norm(v1.skills + e.echo.skill);
      v1.reputation = norm(v1.reputation + e.echo.esteem);
      v1.influence = norm(v1.influence + e.echo.influence);
      if (
        e.echo.stage === "Fondation" &&
        e.echo.choice === 0 &&
        e.echo.tradition === "Solidarité"
      )
        for (const ward of e.echo.benefit ?? []) v1.wards.add(ward);
    }
    const a = e.lived;
    if (!a) return;
    const p = entry(v.people, e.actor);
    p.last = e.tick;
    if (!valid(e)) return;
    if (a.verb === "Relais") {
      v.active = e.target;
      v.past.push(e.actor);
      v.since = e.tick;
      return;
    }
    p.until = e.tick + a.duration;
    p.debt += a.debt;
    p.health = norm(p.health + a.health);
    p.skills = norm(p.skills + a.skills);
    p.reputation = norm(p.reputation + a.reputation);
    p.influence = norm(p.influence + a.influence);
    if (a.location) p.place = a.location;
    if (a.verb === "Travailler")
      p.profession = p.skills > 35 ? "Maître artisan" : "Artisan";
    if (a.verb === "S’engager") {
      p.army = true;
      p.profession = "Soldat";
    }
    if (a.verb === "Commander") p.profession = "Officier";
    if (a.verb === "Déserter") {
      p.army = false;
      p.profession = "Déserteur";
    }
    if (e.target) {
      const q = entry(v.people, e.target);
      q.skills = norm(q.skills + a.lesson);
      if (a.bond)
        for (const [x, id] of [
          [p, e.target],
          [q, e.actor],
        ] as const)
          x.ties.set(
            id,
            Math.max(-100, Math.min(100, (x.ties.get(id) ?? 0) + a.bond)),
          );
      if (a.verb === "Prendre sous son aile") p.wards.add(e.target);
    }
  },
);
export function ledgerOfLife(w: World) {
  const l = lives(w);
  return {
    ...l,
    active: l.active || w.play!.founder,
    since: l.since || w.play!.since,
  };
}
export const person = (w: World, s = snapshot(w)) =>
  citizen(s, ledgerOfLife(w).active)!;
export const storyOf = (w: World, id: string) =>
  lives(w).people.get(id) ?? initial();
export { yearLength } from "./worldModel";
export function phase(w: World, p: Life) {
  const a = age(w, p),
    r = rule(w, p);
  if (a < Math.floor((r.adult * 2) / 3)) return "Enfance";
  if (a < r.adult) return "Adolescence";
  if (a < r.lifespan * 0.52) return "Âge adulte";
  return a < r.lifespan * 0.8 ? "Maturité" : "Vieillesse";
}
const personal = (e: Incident, id: string) =>
  e.scars?.some((t) => t.who === id) ||
  e.dyn?.shares?.some((x) => x.id === id) ||
  e.dyn?.to === id ||
  e.affair?.child?.parents.includes(id) ||
  e.actor === id ||
  e.target === id ||
  e.affair?.subject === id ||
  e.affair?.child?.who === id ||
  e.affair?.partner === id ||
  e.court?.speaker === id ||
  e.court?.candidate === id ||
  e.dyn?.who === id;
export function outlook(
  w: World,
  id = ledgerOfLife(w).active,
  s = snapshot(w),
) {
  const p = citizen(s, id);
  if (!p) return [];
  const from = p.born ?? 0;
  const groups = new Set(
    s.houses
      .filter((h) => h.members.some((m) => m.who === id))
      .map((h) => h.id),
  );
  return visibleEvents(
    w,
    Math.min(w.tick, (p.died ?? w.tick) + 1),
    "Point de vue",
    id,
  ).filter(
    (e) =>
      e.tick >= from &&
      e.kind !== "Auteur" &&
      e.lived?.verb !== "Relais" &&
      (personal(e, id) ||
        (!!e.private && e.affair?.witnesses.includes(id)) ||
        (!e.private && e.major && groups.has(e.affair?.house || ""))),
  );
}
function playable(w: World, s: State, p: Life) {
  return (
    free(w, s, p.who) &&
    !w.plots.protected.includes(p.who) &&
    s.houses.some(
      (h) =>
        h.enabled && !h.shield && roster(s, h).some((m) => m.who === p.who),
    )
  );
}
export function eligibleLives(w: World, s = snapshot(w)) {
  return s.lives.filter(
    (p) => (p.born ?? 0) <= w.tick && living(p) && playable(w, s, p),
  );
}
export function relayOptions(w: World, s = snapshot(w)) {
  const p = person(w, s),
    story = storyOf(w, p.who),
    members = new Set(
      s.houses
        .filter((h) => h.members.some((m) => m.who === p.who))
        .flatMap((h) => h.members.map((m) => m.who)),
    );
  const eldest = new Set(childrenOf(s, p.who).map((x) => x.who));
  const next = new Set(
    childrenOf(s, p.who).flatMap((x) => childrenOf(s, x.who).map((k) => k.who)),
  );
  const partner = ledger(s).widow.get(p.who);
  const picks = eligibleLives(w, s)
    .filter((x) => x !== p)
    .map((x) => {
      const kin = eldest.has(x.who)
        ? x.adopted
          ? "Enfant adopté"
          : "Enfant"
        : next.has(x.who)
          ? "Petit-enfant"
          : story.wards.has(x.who)
            ? "Protégé"
            : partner === x.who
              ? "Conjoint"
              : members.has(x.who)
                ? "Même maison"
                : "Autre maison";
      const rank = [
        "Enfant",
        "Enfant adopté",
        "Petit-enfant",
        "Protégé",
        "Conjoint",
        "Même maison",
        "Autre maison",
      ].indexOf(kin);
      return { ...x, kin, rank: rank === 1 ? 0 : rank };
    });
  return picks.sort(
    (a, b) =>
      a.rank - b.rank ||
      (story.ties.get(b.who) || 0) - (story.ties.get(a.who) || 0) ||
      age(w, b) - age(w, a),
  );
}
export function takeOver(w: World, id: string, s = snapshot(w), auto = false) {
  if (!w.play || w.pending || w.tick >= slots(w)) return false;
  const p = person(w, s);
  if (!p || living(p)) return false;
  const next = relayOptions(w, s).find((x) => x.who === id);
  if (!next) return false;
  w.log.push(
    event.parse({
      id: crypto.randomUUID(),
      tick: w.tick,
      at: dayAt(w),
      actor: p.who,
      target: id,
      place: "",
      act: "Relais",
      what: next.name + " prend le relais",
      why: next.kin,
      score: 0,
      major: true,
      private: true,
      kind: "Action",
      result: "Réussite",
      lived: { verb: "Relais", auto },
    }),
  );
  w.tick++;
  return true;
}
export function availableActs(w: World, p: Life): Verb[] {
  const r = rule(w, p),
    years = age(w, p);
  if (years < r.adult)
    return [
      "Journal",
      "Étudier",
      "Se reposer",
      "Rencontrer",
      "Écrire",
      "Présenter ses excuses",
      ...(years >= (r.adult * 2) / 3
        ? (["Travailler", "Enquêter"] as const)
        : []),
    ];
  return verbs;
}
export const directed: Verb[] = [
  "Rencontrer",
  "Écrire",
  "Présenter ses excuses",
  "Se rapprocher",
  "Défier",
  "Former",
  "Prendre sous son aile",
  "Confier un secret",
  "Faire un don",
  "Se marier",
  "Adopter",
  "Accueillir un enfant",
  "Testament",
  "Espionner",
  ...activities.Politique.filter((x) => x !== "Revendiquer"),
];
const terms: Partial<Record<Verb, [number, number]>> = {
  Étudier: [10, -1],
  Travailler: [7, 5],
  "Se reposer": [3, 0],
  Voyager: [10, -3],
  Former: [14, -2],
  "Faire un don": [1, -5],
  Investir: [30, -10],
  Emprunter: [1, 10],
  Rembourser: [1, -12],
  Espionner: [6, -2],
  "S’engager": [30, 8],
  Commander: [15, 4],
  "Prendre sous son aile": [7, -2],
  "Financer en secret": [1, -5],
};
export const price = (v: Verb, minor = false): [number, number] =>
  v === "Étudier" && minor ? [10, 0] : (terms[v] ?? [1, 0]);
const duration = (w: World, v: Verb) =>
  Math.max(
    1,
    w.clock === "Année"
      ? Math.ceil((price(v)[0] * units(w)) / 365)
      : price(v)[0] * units(w),
  );

export function interpretAction(text: string, pool: Verb[]) {
  const word = text.trim().replace(/^"|"$/g, "").toLowerCase();
  return pool.find((v) => v.toLowerCase() === word);
}
export function kinHouse(s: State, who: string) {
  return (
    s.houses.find((h) => h.leader === who && h.enabled && !h.shield) ??
    s.houses.find(
      (h) => h.enabled && !h.shield && roster(s, h).some((m) => m.who === who),
    )
  );
}
function plan(
  w: World,
  s: State,
  p: Life,
  v: Verb,
  to = "",
  note = "",
  auto = false,
) {
  const me = p.who,
    st = storyOf(w, me),
    h = kinHouse(s, me),
    q = citizen(s, to),
    money = price(v, age(w, p) < rule(w, p).adult)[1],
    fee = duration(w, v);
  if (
    !h ||
    !living(p) ||
    w.tick < st.until ||
    p.wealth + money < 0 ||
    !availableActs(w, p).includes(v) ||
    !free(w, s, me) ||
    w.plots.protected.includes(me)
  )
    return;
  if (
    directed.includes(v) &&
    (!q || q === p || !free(w, s, to) || w.plots.protected.includes(to))
  )
    return;
  if (
    (v === "Former" || v === "Prendre sous son aile") &&
    (!q || age(w, q) >= age(w, p))
  )
    return;
  if (v === "Défier" && (!q || !free(w, s, to, true))) return;
  if (v === "Se rapprocher" && (!q || !free(w, s, to, true) || kin(s, p, q)))
    return;
  if (
    (v === "Emprunter" && st.debt) ||
    (v === "Rembourser" && !st.debt) ||
    (v === "Commander" && (!st.army || st.skills < 10)) ||
    (v === "Déserter" && !st.army) ||
    (v === "S’engager" && st.army)
  )
    return;
  if (v === "Confier un secret" && !note.trim()) return;
  if (st.health < 12 && !["Se reposer", "Journal", "Écrire"].includes(v))
    return;
  const data = lived.parse({
    verb: v,
    duration: fee,
    money,
    auto,
    home: h.id,
    detail: note.trim().slice(0, 1200),
  });
  const n = q?.name ?? "",
    bond = st.ties.get(to) || 0;
  const chance = (w.seed + w.tick * 17 + me.length * 7 + to.length * 11) % 100;
  let response = "",
    message = "",
    why = "",
    text: string;
  switch (v) {
    case "Journal":
      text = "J’ai pris le temps d’écrire.";
      break;
    case "Étudier":
      text = "J’ai consacré mes journées à l’étude.";
      data.skills = 5;
      break;
    case "Travailler":
      text = "Je gagne ma vie sur les quais.";
      data.health = -5;
      data.money += Math.floor(st.skills / 10);
      data.skills = 1;
      break;
    case "Se reposer":
      text = "Je me suis accordé quelques jours de repos.";
      data.health = 18;
      break;
    case "Voyager":
      data.location =
        note.trim().slice(0, 100) ||
        w.places.find((x) => x.name !== st.place)?.name ||
        "Les terres voisines";
      text = "Je pars pour " + data.location + ".";
      data.health = -3;
      data.influence = 3;
      break;
    case "Rencontrer":
    case "Écrire":
    case "Défier":
    case "Présenter ses excuses":
    case "Se rapprocher": {
      const refuse =
        bond < -35 ||
        (v === "Se rapprocher" && chance > 55 + bond) ||
        (v === "Présenter ses excuses" && chance > 75 + bond);
      message =
        data.detail ||
        {
          Rencontrer: "Tu as un moment pour moi ?",
          Écrire: "Donne-moi de tes nouvelles.",
          Défier: "Je te défie devant les tiens.",
          "Présenter ses excuses": "Accepteras-tu mes excuses ?",
          "Se rapprocher": "Je tiens à toi. Et toi ?",
        }[v];
      response = refuse
        ? "Laisse-moi du temps."
        : v === "Défier"
          ? "Tu répondras de ces paroles."
          : v === "Se rapprocher"
            ? "Je n’osais pas te le dire."
            : v === "Présenter ses excuses"
              ? "Nous pouvons repartir à zéro."
              : q!.honor >= 4
                ? "Je te le promets, je serai là."
                : "Parlons un peu, toi et moi.";
      text = (v === "Écrire" ? "Ma lettre à " : "Mon échange avec ") + n + ".";
      data.bond = refuse ? -3 : v === "Défier" ? -20 : 12;
      why = refuse ? "Refus de " + n : "Réponse de " + n;
      break;
    }
    case "Prendre sous son aile":
      text = "Je prends " + n + " sous ma protection.";
      data.bond = 12;
      break;
    case "Former":
      text = "J’enseigne à " + n + " ce que j’ai appris.";
      data.lesson = 3 + Math.floor(st.skills / 5);
      data.bond = 6;
      break;
    case "Confier un secret":
      text = "J’ai confié à " + n + " ce secret.";
      data.bond = 8;
      break;
    case "Faire un don":
      text = "J’ai donné cinq pièces à " + n + ".";
      data.bond = 10;
      break;
    case "Investir": {
      const gain = chance < 55 + st.skills / 3;
      data.money += gain ? 16 : 2;
      text = gain
        ? "Mon placement a porté ses fruits."
        : "J’ai perdu une partie de ma mise.";
      data.influence = gain ? 3 : 0;
      break;
    }
    case "Emprunter":
      text = "Je reçois dix pièces et en dois douze.";
      data.debt = 12;
      break;
    case "Rembourser":
      text = "J’ai remboursé ma dette.";
      data.debt = -12;
      data.reputation = 6;
      break;
    case "S’engager":
      text = "J’ai rejoint la garnison.";
      data.skills = 4;
      data.influence = 3;
      data.health = -6;
      break;
    case "Commander":
      text = "J’ai pris le commandement d’une patrouille.";
      data.influence = 6;
      data.health = -8;
      break;
    case "Déserter":
      text = "J’ai quitté mon poste.";
      data.reputation = -20;
      data.influence = -8;
      break;
    case "Enquêter":
    case "Espionner": {
      const found = [...w.log]
        .reverse()
        .find(
          (e) =>
            valid(e) &&
            !e.private &&
            e.tick >= (p.born ?? 0) &&
            e.act !== "Bilan" &&
            (!to || personal(e, to)),
        );
      text =
        found && chance < 50 + st.skills / 2
          ? "Je retrouve une trace publique. " + found.what
          : "Je rentre sans preuve.";
      data.skills = 2;
      if (v === "Espionner" && !found) {
        data.bond = -6;
        data.reputation = -4;
      }
      break;
    }
    case "Dissimuler":
      text = "J’ai brouillé les pistes auprès de la maison.";
      data.reputation = -4;
      data.influence = 3;
      break;
    default:
      return;
  }
  if (w.heritage) {
    const r = recordOf(w, me),
      t = r.customs;
    if (v === "Étudier" && t.has("Études")) data.skills += 3;
    if (v === "Travailler")
      data.money +=
        (t.has("Commerce") ? 2 : 0) + Math.trunc((r.local - 50) / 10);
    if (v === "Se reposer" && t.has("Médecine")) data.health += 8;
    if (v === "Commander" || v === "S’engager")
      data.influence +=
        (t.has("Armée") ? 3 : 0) + Math.trunc((r.institution - 50) / 8);
    if (
      (v === "Enquêter" && t.has("Méfiance")) ||
      (v === "Espionner" && t.has("Clandestinité"))
    )
      data.skills += 3;
    if (v === "Former" || v === "Faire un don")
      data.bond +=
        (t.has("Solidarité") ? 4 : 0) + Math.trunc((r.family - 50) / 10);
    if (v === "Rembourser" && t.has("Honneur")) data.reputation += 5;
  }
  if (data.detail && !message && v !== "Voyager") text += " " + data.detail;
  return event.parse({
    id: crypto.randomUUID(),
    at: dayAt(w),
    tick: w.tick,
    actor: me,
    target: to,
    place: st.place,
    kind: message ? "Rencontre" : "Action",
    private: true,
    major: false,
    act: v,
    what: text,
    why: why || "Choix personnel",
    result: "Réussite",
    score: 0,
    lived: data,
    lines: message
      ? [
          { speaker: me, text: message },
          { speaker: to, text: response },
        ]
      : [],
  });
}
export function actAs(
  b: Book,
  w: World,
  v: Verb,
  target = "",
  note = "",
  court = "",
) {
  if (!w.play || w.pending || w.tick >= slots(w)) return false;
  const s = snapshot(w),
    p = person(w, s),
    who = p.who,
    home = kinHouse(s, who),
    q = citizen(s, target);
  if (
    !home ||
    !playable(w, s, p) ||
    storyOf(w, who).until > w.tick ||
    !availableActs(w, p).includes(v)
  )
    return false;
  if (
    directed.includes(v) &&
    (!q || !free(w, s, target) || w.plots.protected.includes(target))
  )
    return false;
  const h = home.id;
  if (
    target &&
    (v === "Se marier" || v === "Se rapprocher") &&
    (storyOf(w, who).ties.get(target) ?? 0) <= -40
  )
    return false;
  if (v === "Revendiquer")
    return request(b, w, { home: court || h, kind: "Revendication", who });
  if (
    v === "Proclamer" ||
    v === "Négocier" ||
    v === "Dénoncer" ||
    v === "Protéger" ||
    v === "Financer en secret" ||
    v === "Changer de camp"
  )
    return petition(b, w, court || h, who, target, v, note);
  if (v === "Testament")
    return (
      home.leader === who &&
      target !== who &&
      request(b, w, {
        home: h,
        kind: "Loi",
        law: {
          ...policy(s, home),
          testament: true,
          will: target,
          property: target,
        },
      })
    );
  if (v === "Adopter" || v === "Accueillir un enfant" || v === "Se marier") {
    const other = kinHouse(s, target)?.id;
    return request(b, w, {
      home: h,
      other: v === "Accueillir un enfant" ? undefined : other,
      kind:
        v === "Adopter"
          ? "Adoption"
          : v === "Se marier"
            ? "Union"
            : "Naissance",
      who,
      to: target,
      form: v === "Adopter" ? "Familiale" : undefined,
      pact: v === "Se marier" ? pact.parse({}) : undefined,
    });
  }
  const action = plan(w, s, p, v, directed.includes(v) ? target : "", note);
  if (!action) return false;
  w.pending = action;
  return true;
}
// Only personal decisions can interrupt the point-of-view simulation. Ordinary
// political events proceed on their own, without disclosing their proposals.
export function personalTurn(w: World, s: State) {
  const now = ledgerOfLife(w),
    p = citizen(s, now.active);
  if (!p || !living(p)) return "death";
  const st = storyOf(w, p.who),
    y = yearLength(w);
  const months = Math.max(1, Math.floor(y / 12));
  const due = Math.max(
    st.until,
    st.last < now.since
      ? now.since + (w.mode === "A" ? 1 : months * 3)
      : st.last + (w.mode === "A" ? months : Math.max(3, Math.floor(y / 2))),
  );
  if ((y === 1 && w.tick === st.last + 1) || w.tick < due || !free(w, s, p.who))
    return;
  const year = Math.floor((w.tick - now.since) / y);
  const major =
    st.last < now.since ||
    Math.floor((st.last - now.since) / (3 * y)) < Math.floor(year / 3);
  const minor = age(w, p) < rule(w, p).adult;
  const kids = childrenOf(s, p.who).filter((x) => free(w, s, x.who));
  const child =
    kids.find((x) => age(w, x) < age(w, p)) ??
    citizen(s, [...st.wards][0] || "");
  const v: Verb =
    st.health < 40
      ? "Se reposer"
      : minor
        ? "Étudier"
        : p.wealth < 4
          ? "Travailler"
          : child && major
            ? "Former"
            : p.ambition >= 4 && !st.army
              ? "S’engager"
              : p.ambition >= 4 && st.skills >= 10
                ? "Commander"
                : p.honor >= 4 && child && p.wealth >= 15
                  ? "Faire un don"
                  : (year + w.tick) % 3 === 0
                    ? "Investir"
                    : st.skills < 40
                      ? "Étudier"
                      : "Travailler";
  const a =
    plan(w, s, p, v, directed.includes(v) ? child?.who : "", "", true) ??
    plan(w, s, p, "Se reposer", "", "", true);
  if (a) {
    a.major = major;
    a.why = minor
      ? "Grandir et apprendre"
      : child && directed.includes(v)
        ? "Préparer la relève"
        : st.health < 40
          ? "Reprendre des forces"
          : p.wealth < 4
            ? "Assurer sa subsistance"
            : p.ambition >= 4
              ? "Faire ses preuves"
              : "Trouver sa place";
  }
  return a;
}
export function needsConsent(w: World, e: Incident) {
  if (w.mode === "C" || !w.play || !valid(e) || e.act === "Décès") return false;
  const id = ledgerOfLife(w).active;
  if (!concerns(w, e)) return false;
  if (
    e.court?.speaker === id ||
    (e.dyn?.who === id &&
      [
        "Union",
        "Séparation",
        "Adoption",
        "Renonciation",
        "Revendication",
        "Naissance",
      ].includes(e.dyn.kind))
  )
    return true;
  if (
    (e.act === "Mariage" ||
      e.act === "Mariage politique" ||
      e.dyn?.kind === "Union") &&
    (e.affair?.partner === id || e.affair?.subject === id || e.dyn?.to === id)
  )
    return true;
  return (
    e.actor === id &&
    !e.affair &&
    !e.saga &&
    !e.plot &&
    (w.mode === "A" || e.major)
  );
}
export function concerns(w: World, e: Incident) {
  const id = ledgerOfLife(w).active;
  if (e.lived) return e.actor === id && e.major;
  if (
    e.private &&
    !(
      e.saga?.witnesses ??
      e.plot?.knows ??
      e.affair?.witnesses ?? [e.actor, e.target]
    ).includes(id)
  )
    return false;
  return personal(e, id) || e.affair?.child?.parents.includes(id);
}
