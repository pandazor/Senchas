import { it, expect } from "vitest";
import { livesOfDur, lifeBook, memoir, toNovel } from "./lifetimes";
import {
  person,
  outlook,
  takeOver,
  actAs,
  storyOf,
  phase,
  relayOptions,
  availableActs,
  ledgerOfLife,
  interpretAction,
} from "./incarnation";
import { snapshot, citizen } from "./society";
import { advance, decide, branchWorld } from "./world";
import { packBook, unpackBook } from "./portable";
import { bookSchema, blank, newCard } from "./model";
import { crownWars } from "./crowns";
import { life, member } from "./societyModel";
import { beginJourney, attach } from "./passage";

function family() {
  const b = livesOfDur(0),
    w = b.worlds[0],
    h = w.society.houses.find((g) => g.id === "maison-silas")!;
  for (const [id, n] of [
    ["lise", 10],
    ["paul", 17],
  ] as const) {
    const p = life(id, id, n);
    p.parents = ["iris"];
    p.adopted = id === "lise";
    h.members.push(member(id));
    w.society.lives.push(p);
  }
  w.mode = "C";
  return { b, w, h };
}
it("l’activation est explicite et laisse une copie autonome à l’auteur", () => {
  const b = crownWars(),
    old = packBook(b);
  const next = lifeBook(b, 0, { who: "iris" });
  expect(next.format).toBe(19);
  expect(next.worlds[0].play?.founder).toBe("iris");
  expect(packBook(b)).toEqual(old);
  expect(bookSchema.safeParse({ ...next, format: 18 }).success).toBe(false);
  expect(unpackBook(packBook(next)).worlds[0].play).toEqual(
    next.worlds[0].play,
  );
});
it("on peut créer son foyer dans un livre vide et naître dans une famille", () => {
  const b = lifeBook(blank("Chronique"), 0, {
    name: "Nia",
    race: "Elfe",
    years: 22,
  });
  const w = b.worlds[0];
  expect(person(w).name).toBe("Nia");
  expect(w.society.houses.length).toBeGreaterThan(0);
  const d = lifeBook(crownWars(), 0, {
    name: "Mousse",
    born: true,
    house: "maison-silas",
  });
  expect(person(d.worlds[0]).parents.length).toBeGreaterThan(0);
  expect(phase(d.worlds[0], person(d.worlds[0]))).toBe("Enfance");
  expect(availableActs(d.worlds[0], person(d.worlds[0]))).not.toContain(
    "Se marier",
  );
});
it("un choix en attente demeure jouable après rechargement et A attend plus souvent que B", () => {
  const b = livesOfDur(0),
    w = b.worlds[0];
  expect([w.mode, w.era?.climate, w.play?.auto]).toEqual([
    "B",
    "Équilibré",
    false,
  ]);
  const a = structuredClone(b);
  a.worlds[0].mode = "A";
  advance(a, a.worlds[0], 365 * 3);
  advance(b, w, 365 * 3);
  expect(a.worlds[0].pending?.lived).toBeTruthy();
  expect(w.pending?.lived).toBeTruthy();
  expect(w.tick).toBeGreaterThan(a.worlds[0].tick);
  const copy = unpackBook(packBook(b)),
    v = copy.worlds[0];
  const t = v.tick;
  decide(copy, v, true);
  expect(v.tick).toBe(t + 1);
  expect(v.pending).toBeUndefined();
});
it("les actes ont un coût et un délai, le refus n’a pas d’effet", () => {
  const { b, w } = family(),
    old = person(w).wealth;
  expect(actAs(b, w, "Travailler")).toBe(true);
  decide(b, w, false);
  expect(person(w).wealth).toBe(old);
  expect(actAs(b, w, "Travailler")).toBe(true);
  decide(b, w, true);
  expect(person(w).wealth).toBeGreaterThan(old);
  expect(actAs(b, w, "Travailler")).toBe(false);
  expect(unpackBook(packBook(b)).worlds[0].log.at(-1)?.lived).toBeTruthy();
});
it("la mort stoppe même C et le relais ne livre ni la mémoire secrète ni le titre du défunt", () => {
  const { b, w } = family();
  const p = w.society.lives.find((x) => x.who === "iris")!;
  p.age = 81;
  expect(actAs(b, w, "Journal", "", "neige interdite")).toBe(true);
  decide(b, w, true);
  advance(b, w, 35 * 365);
  expect(person(w).died).toBeDefined();
  expect(w.tick).toBeLessThan(365 * 5);
  const t = w.tick;
  advance(b, w, 365);
  expect(w.tick).toBe(t);
  expect(relayOptions(w).map((x) => x.who)).toContain("lise");
  const old = snapshot(w).houses.map((h) => h.leader);
  expect(takeOver(w, "iris")).toBe(false);
  expect(takeOver(w, "lise")).toBe(true);
  expect(person(w).who).toBe("lise");
  expect(
    outlook(w)
      .map((e) => e.what)
      .join(" "),
  ).not.toContain("neige interdite");
  expect(snapshot(w).houses.map((h) => h.leader)).toEqual(old);
  expect(branchWorld(b, w, t, "Avant").log.length).toBe(w.log.length - 1);
  expect(person(b.worlds.at(-1)!).who).toBe("iris");
  expect(person(unpackBook(packBook(b)).worlds[0]).who).toBe("lise");
}, 20000);
it("une confidence est réservée à son destinataire, une leçon lui reste", () => {
  const { b, w } = family();
  expect(actAs(b, w, "Confier un secret", "lise", "quai de minuit")).toBe(true);
  decide(b, w, true);
  advance(b, w, 35);
  expect(actAs(b, w, "Former", "lise")).toBe(true);
  decide(b, w, true);
  expect(
    outlook(w, "lise").some((e) => e.what.includes("quai de minuit")),
  ).toBe(true);
  expect(
    outlook(w, "paul").some((e) => e.what.includes("quai de minuit")),
  ).toBe(false);
  expect(storyOf(w, "lise").skills).toBeGreaterThan(0);
  expect(storyOf(w, "paul").skills).toBe(0);
  expect(ledgerOfLife(w).active).toBe("iris");
});
it("le calcul en arrière-plan conserve les relais et le bilan alimente le manuscrit", () => {
  let b = livesOfDur(2);
  const w = b.worlds[0];
  w.mode = "C";
  w.play!.auto = true;
  const task = beginJourney(
    structuredClone(b),
    { path: w.path, end: 110 * 365, seek: false },
    (x) => {
      if (x.slice) b = attach(b, x.slice);
    },
  );
  while (task()) {
    /* Le worker transmet les tranches. */
  }
  const v = b.worlds[0];
  expect(v.tick).toBe(110 * 365);
  expect(ledgerOfLife(v).past.length).toBeGreaterThan(0);
  const former = v.play!.founder;
  expect(memoir(v, former)).toContain(citizen(snapshot(v), former)!.name);
  toNovel(b, v, former);
  expect(b.manuscript.pages.length).toBeGreaterThan(3);
  expect(bookSchema.safeParse(b).success).toBe(true);
}, 45000);

it("l’intention facultative ne peut sélectionner qu’un geste disponible", () => {
  expect(interpretAction('"Étudier"', ["Étudier"])).toBe("Étudier");
  expect(interpretAction("Commander", ["Journal"])).toBeUndefined();
  expect(
    interpretAction("Étudier puis commander", ["Étudier"]),
  ).toBeUndefined();
});
it("l’import refuse une identité initiale ou une cible inexistante", () => {
  const { b, w } = family();
  w.play!.founder = "fantome";
  expect(bookSchema.safeParse(b).success).toBe(false);
  w.play!.founder = "iris";
  expect(actAs(b, w, "Écrire", "lise", "Tu as mon soutien.")).toBe(true);
  w.pending!.target = "fantome";
  w.pending!.lines[1].speaker = "fantome";
  expect(bookSchema.safeParse(b).success).toBe(false);
});
it("le destinataire conserve sa lettre et son témoignage sans les autres pages du journal", () => {
  const { b, w } = family();
  expect(actAs(b, w, "Écrire", "lise", "Nous nous reverrons.")).toBe(true);
  decide(b, w, true);
  expect(actAs(b, w, "Journal", "", "derrière la chapelle")).toBe(true);
  decide(b, w, true);
  expect(memoir(w, "lise")).toContain("Nous nous reverrons.");
  expect(memoir(w, "lise")).not.toContain("derrière la chapelle");
  expect(memoir(w, "iris")).toContain("Témoignages");
});
it("un jeune sans fortune peut étudier, un adulte ne peut séduire un proche", () => {
  const b = lifeBook(blank("Chronique"), 0, { name: "Nia", born: true });
  const w = b.worlds[0];
  expect(actAs(b, w, "Étudier")).toBe(true);
  decide(b, w, true);
  expect(person(w).wealth).toBe(0);
  expect(storyOf(w, person(w).who).skills).toBeGreaterThan(0);
  const d = family();
  expect(actAs(d.b, d.w, "Se rapprocher", "osric")).toBe(false);
});
it("un geste de cour et une adoption passent par les arbitres existants", () => {
  const b = livesOfDur(0),
    w = b.worlds[0];
  expect(actAs(b, w, "Proclamer", "arven")).toBe(true);
  decide(b, w, true);
  expect(w.log.at(-1)?.court?.speaker).toBe("iris");
  expect(actAs(b, w, "Adopter", "mira")).toBe(true);
  decide(b, w, true);
  const replay = unpackBook(packBook(b)).worlds[0];
  expect(citizen(snapshot(replay), "mira")!.parents).toContain("iris");
});

it("une fiche d’auteur reste intacte quand on lui crée une vie", () => {
  const b = blank("Nos voix");
  b.clock = "Date";
  const p = newCard("Aline");
  p.fields.find((x) => x.name === "Âge")!.value = "28";
  b.cards.push(p);
  const d = lifeBook(b, -2, { who: p.id });
  expect(d.worlds).toHaveLength(1);
  expect(person(d.worlds[0]).age).toBe(28);
  expect(b.worlds).toHaveLength(0);
  expect(unpackBook(packBook(d)).cards[0].name).toBe("Aline");
});
