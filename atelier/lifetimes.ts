import type { Book } from "./model";
import { type World, dayAt, slots, shift } from "./worldModel";
import { crownWars } from "./crowns";
import { millennial } from "./centuries";
import { createWorld } from "./world";
import {
  age,
  citizen,
  enroll,
  elapsedYears,
  living,
  personName,
  rule,
  snapshot,
  roster,
  valid,
} from "./society";
import { house, member, life } from "./societyModel";
import { openCourt } from "./dynasty";
import { eligibleLives, kinHouse, outlook, storyOf } from "./incarnation";
import { enableHistory } from "./horizonModel";
import { appendPage } from "./manuscript";

export const tales = [
  {
    title: "Le poids de la couronne",
    name: "Iris",
    hook: "Osric vous destine le titre. Soren commande les soldats et Lyra tient les comptes. Qui vous restera fidèle ?",
  },
  {
    title: "Le dernier des oubliés",
    name: "Noé",
    hook: "Votre mère a perdu sa place au conseil. À douze ans, vous avez son nom et une maison à relever.",
  },
  {
    title: "La maison sans nom",
    name: "Alix",
    hook: "Sur les quais de Dûr, vous n’avez ni fortune ni appuis. Quel avenir offrirez-vous aux vôtres ?",
  },
];
export type Origin = {
  who?: string;
  name?: string;
  house?: string;
  born?: boolean;
  race?: string;
  years?: number;
  parent?: string;
};
export function embody(b: Book, w: World, who: string) {
  if (w.play || w.pending)
    throw Error("Réglez la décision en cours ou choisissez un autre monde.");
  const s = snapshot(w),
    home = kinHouse(s, who);
  if (!home || !eligibleLives(w, s).some((x) => x.who === who))
    throw Error("Cette personne est indisponible.");
  if (!w.society.generations && w.tick)
    throw Error("Activez d’abord les générations dans Vie du monde.");
  w.society.generations = true;
  if (w.tick >= slots(w)) {
    w.end = shift(
      w.clock,
      w.end,
      w.clock === "Année"
        ? 100
        : w.clock === "Date"
          ? 36500
          : w.society.yearDays * 100,
    );
    if (w.tick >= slots(w))
      throw Error("La limite du calendrier est atteinte.");
  }
  if (!w.era) enableHistory(b, w);
  if (w.dynasty?.court === undefined && !openCourt(b, w))
    throw Error("Impossible d’ouvrir la cour.");
  w.play = { founder: who, since: w.tick, auto: false, home: home.id };
  w.mode = w.plots.creation = w.saga.director = "B";
  if (b.format < 19) b.format = 19;
}
// Each start gets an independent book. No extra population is spliced into a recorded past.
export function lifeBook(source: Book, index: number, o: Origin) {
  const b = structuredClone(source);
  let w = b.worlds[index];
  if (!w) {
    w = createWorld({ ...b, clock: "Jour" }, "Une vie", 1, 365000);
    w.pace = "Narratif";
    w.society.generations = true;
    if (index === -2) {
      const c = b.cards.find((x) => x.id === o.who && x.kind === "Personnage");
      if (!c) throw Error("Fiche de personnage introuvable.");
      const g = house(crypto.randomUUID(), "Maison de " + c.name, "Famille");
      w.society.houses.push(g);
      enroll(w, g, c);
    }
    if (!b.worlds.slice(0, -1).length && !b.timeline.length && !b.cards.length)
      b.clock = "Jour";
  }
  let who = o.who;
  if (!who) {
    if (!o.name?.trim()) throw Error("Donnez un nom au personnage.");
    if (w.tick || w.pending)
      throw Error("Créez un personnage au début d’un monde.");
    const groups = w.society.houses.filter(
      (h) => h.enabled && !h.shield && h.family,
    );
    const s = snapshot(w);
    const parents = (id: string) =>
      roster(
        s,
        s.houses.find((g) => g.id === id)!,
      )
        .map((m) => citizen(s, m.who)!)
        .filter(
          (p) =>
            age(w, p) >= rule(w, p).adult && rule(w, p).birth && !p.protected,
        );
    const possible = groups.filter((h) => parents(h.id).length > 0);
    let g = groups.find((h) => h.id === o.house);
    if (o.born && !g) g = possible[Math.floor(Math.random() * possible.length)];
    if (!g) {
      if (o.house || (o.born && groups.length))
        throw Error("Aucun parent disponible dans cette famille.");
      g = house(crypto.randomUUID(), "Maison de " + o.name.trim(), "Famille");
      if (o.born) {
        const parent = life(crypto.randomUUID(), "Camille", 32);
        parent.race = o.race || "Humain";
        parent.wealth = 15;
        g.members.push(member(parent.who));
        g.leader = parent.who;
        w.society.lives.push(parent);
      }
      w.society.houses.push(g);
    }
    const p = life(
      crypto.randomUUID(),
      o.name.trim(),
      o.born ? 0 : (o.years ?? 18),
    );
    p.born = 0;
    p.race = o.race?.trim() || "Humain";
    if (o.born) {
      const pool = s.houses.some((h) => h.id === g.id)
        ? parents(g.id)
        : w.society.lives.filter((x) => x.who === g.leader);
      const parent = pool.find((x) => x.who === o.parent) || pool[0];
      if (!parent) throw Error("Cette famille n’a pas de parent disponible.");
      p.parents = [parent.who];
      if (parent.partner && pool.some((x) => x.who === parent.partner))
        p.parents.push(parent.partner);
      p.wealth = 0;
      p.race = parent.race;
    }
    w.society.lives.push(p);
    g.members.push({ ...member(p.who), influence: o.born ? 0 : 10 });
    if (!g.leader && !o.born) g.leader = p.who;
    who = p.who;
  }
  embody(b, w, who);
  b.title = source.title + " · " + personName(snapshot(w), who);
  return b;
}
export function livesOfDur(route = 0) {
  const b =
    route === 2 ? millennial(0, undefined, true, 0) : crownWars(route ? 0 : 2);
  const w = b.worlds[0];
  let who = "iris";
  if (route === 1) {
    const mother = w.society.lives.find((p) => p.who === "lyra")!;
    const line = house("maison-oubliee", "Les Oubliés", "Famille");
    line.leader = mother.who;
    const p = life("noe", "Noé", 12);
    p.born = 0;
    p.parents = [mother.who];
    p.wealth = 1;
    p.ambition = 5;
    line.members.push(member(mother.who), { ...member(p.who), influence: 3 });
    line.stock.Richesse = 6;
    line.stock.Influence = 4;
    const silas = w.society.houses.find((h) => h.id === "maison-silas")!;
    silas.members = silas.members.filter((x) => x.who !== mother.who);
    w.dynasty!.opening = [];
    w.society.links.push({
      from: silas.id,
      to: line.id,
      kind: "Branche",
      hidden: false,
      witnesses: [],
      tick: 0,
    });
    w.society.lives.push(p);
    w.society.houses.push(line);
    who = p.who;
  } else if (route === 2) {
    const line = house("maison-anonyme", "La maison sans nom", "Famille"),
      p = life("alix", "Alix", 19);
    p.born = 0;
    p.wealth = 0;
    line.members.push({ ...member(p.who), influence: 0 });
    line.leader = p.who;
    line.stock.Richesse = 0;
    line.stock.Influence = 0;
    line.population = 1;
    w.society.lives.push(p);
    w.society.houses.push(line);
    who = p.who;
  }
  embody(b, w, who);
  b.title = "Dûr · " + tales[route].title;
  b.tracks.find((t) => t.id === w.path)!.name = b.title;
  return b;
}
export function chapters(w: World, id: string) {
  const s = snapshot(w),
    p = citizen(s, id)!;
  const list = outlook(w, id, s),
    st = storyOf(w, id);
  const line = (e: (typeof list)[number]) =>
    "An " + (1 + elapsedYears(w, e.tick)) + " · " + e.what;
  const notes = list.filter((e) => e.lived && e.actor === id && valid(e));
  const witnesses = new Map<string, string>();
  for (const e of notes) {
    if (!e.target) continue;
    const reply = e.lines.find((l) => l.speaker === e.target)?.text;
    const echo = reply
      ? "« " + reply + " »"
      : e.lived?.lesson
        ? "J’ai reçu son enseignement."
        : e.lived?.verb === "Faire un don"
          ? "Un jour, j’ai reçu cinq pièces de sa main."
          : e.lived?.verb === "Prendre sous son aile"
            ? "Cette protection m’a ouvert une porte."
            : "";
    if (echo) witnesses.set(e.target, personName(s, e.target) + " — " + echo);
  }
  const dialog = list
    .filter((e) => e.lines.length && [e.actor, e.target].includes(id))
    .map((e) =>
      [
        line(e),
        ...e.lines.map((l) => personName(s, l.speaker) + " — " + l.text),
      ].join("\n"),
    );
  const voice = [...st.ties].map(
    ([key, v]) =>
      personName(s, key) +
      " · " +
      (v < 0 ? "Rivalité" : v > 25 ? "Affection" : "Confiance") +
      " (" +
      v +
      ")",
  );
  const ending = notes.filter(
    (e) =>
      e.lived?.verb === "Prendre sous son aile" &&
      !notes.some(
        (a) =>
          a.lived?.verb === "Former" &&
          a.target === e.target &&
          a.tick > e.tick,
      ),
  );
  const details = list
    .filter(
      (e) =>
        valid(e) &&
        (e.echo || (e.lived && (!e.lived.auto || e.major || e.target === id))),
    )
    .map(line);
  const death = list.find((e) => e.act === "Décès" && e.affair?.subject === id);
  const milestones = list.filter(
    (e) =>
      !e.lived &&
      e.major &&
      e !== death &&
      (e.affair?.subject === id ||
        e.dyn?.who === id ||
        e.affair?.child?.parents.includes(id)),
  );
  const closing = [
    death?.affair?.outcome,
    ...voice,
    ...ending.map((e) => "Formation à poursuivre · " + personName(s, e.target)),
    ...(st.debt ? ["Dette personnelle · " + st.debt + " pièces"] : []),
  ]
    .filter(Boolean)
    .join("\n");
  const moments = [
    ...new Set([
      ...notes.filter((e) => !e.lived?.auto),
      ...notes.filter((e) => e.lived?.auto).slice(0, 2),
      ...milestones,
    ]),
  ].sort((a, b) => a.tick - b.tick);
  const overview =
    moments.length > 10
      ? [...moments.slice(0, 5), ...moments.slice(-5)]
      : moments;
  return [
    {
      title: "Autobiographie",
      text: [
        "Je m’appelle " +
          p.name +
          ". " +
          (living(p)
            ? "J’ai " + age(w, p) + " ans."
            : "Ma vie s’est achevée à " + age(w, p) + " ans."),
        ...overview.map(line),
      ].join("\n\n"),
    },
    { title: "Journal intime", text: details.join("\n") },
    { title: "Rencontres et correspondance", text: dialog.join("\n\n") },
    { title: "Témoignages", text: [...witnesses.values()].join("\n") },
    {
      title: "Chronologie",
      text: list
        .filter((e) => e.major || (e.lived && !e.lived.auto))
        .map(line)
        .join("\n"),
    },
    { title: "Liens et affaires inachevées", text: closing },
  ];
}
export const memoir = (w: World, id: string) =>
  chapters(w, id)
    .filter((c) => c.text)
    .map((c) => "## " + c.title + "\n\n" + c.text)
    .join("\n\n");
export function toNovel(b: Book, w: World, id: string) {
  const m = b.manuscript;
  const volume = appendPage(
    m,
    "Tome",
    "",
    "La vie de " + personName(snapshot(w), id),
  );
  for (const part of chapters(w, id).filter((p) => p.text)) {
    const ch = appendPage(m, "Chapitre", volume.id, part.title);
    const page = appendPage(m, "Scène", ch.id, part.title);
    page.text = part.text;
    page.path = w.path;
    page.at = dayAt(w);
    page.tick = w.tick;
  }
  return volume.id;
}
