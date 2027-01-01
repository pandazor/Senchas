import { contextFor } from "./story";
import { active } from "./evolution";
import { intervene } from "./world";
import { installUncertain } from "./uncertain";
import { test, expect } from "vitest";
import { blank, newCard, bookSchema, removeCard } from "./model";
import {
  createWorld,
  advance,
  decide,
  branchWorld,
  dayAt,
  relayChain,
  worldTrack,
  slots,
  where,
  detect,
  addSignal,
} from "./world";
import { profile, goal, place } from "./worldModel";
import { receiptDemo } from "./Studio";
function fixture() {
  const b = blank("Roman");
  b.clock = "Jour";
  const a = newCard("Aline"),
    n = newCard("Noé"),
    x = newCard("Sol");
  b.cards.push(a, n, x);
  const w = createWorld(b, "Test", 1, 100);
  w.people[0].goals.push(goal("Retrouver le carnet", n.id));
  return { b, w, a, n, x };
}
test("L’ancien projet reste indépendant de son essai et le mode B attend une décision majeure", () => {
  const { b, w } = fixture();
  expect(w.mode).toBe("B");
  w.people[0].goals[0].major = true;
  advance(b, w, 100);
  expect(w.pending?.major).toBe(true);
  const saved = bookSchema.parse(JSON.parse(JSON.stringify(b)));
  expect(saved).toEqual(b);
  const before = w.tick;
  advance(b, w, 100);
  expect(w.tick).toBe(before);
  decide(b, w, false);
  expect(w.pending).toBeUndefined();
  expect(b.tracks[0].rows).toHaveLength(0);
});
test("A attend, C tranche et le réglage individuel le plus prudent prime pour une rencontre", () => {
  const { b, w } = fixture();
  w.mode = "C";
  w.people[0].mode = "A";
  advance(b, w, 20);
  expect(w.pending).toBeDefined();
  decide(b, w, true);
  w.people[0].mode = "C";
  advance(b, w, slots(w));
  expect(w.tick).toBe(slots(w));
  expect(w.pending).toBeUndefined();
  expect(w.log.some((e) => e.meeting)).toBe(true);
});
test("Calendrier bissextile et périodes détaillées", () => {
  const { w } = fixture();
  w.clock = "Date";
  w.start = 20280228;
  w.end = 20280301;
  w.pace = "Détaillé";
  expect(dayAt(w, 24)).toBe(20280229);
  expect(slots(w)).toBe(72);
});
test("Un lieu fermé ou réservé ne donne aucun accès", () => {
  const { w, a, n } = fixture();
  const p = place("Bureau");
  p.allowed = [n.id];
  p.open = 10;
  p.close = 18;
  w.places.push(p);
  w.people[0].schedule.fill(p.id);
  w.people[1].schedule.fill(p.id);
  w.pace = "Détaillé";
  expect(where(w, a.id, 12)).not.toBe(p.id);
  expect(where(w, n.id, 12)).toBe(p.id);
  expect(where(w, n.id, 23)).not.toBe(p.id);
});
test("Les jours incertains ne connaissent aucune des trois fins écrites", () => {
  const b = receiptDemo();
  const w = b.worlds[0];
  expect(w.people).toHaveLength(8);
  expect(w.start).toBe(10);
  expect(b.tracks).toHaveLength(4);
  installUncertain(b);
  expect(b.tracks).toHaveLength(4);
  expect(worldTrack(b, w).rows.every((r) => r.at <= 10)).toBe(true);
  const reference = structuredClone(b.tracks.slice(0, 3));
  w.mode = "C";
  advance(b, w, slots(w));
  expect(b.tracks.slice(0, 3)).toEqual(reference);
  expect(w.log.some((e) => e.meeting)).toBe(true);
  expect(w.log.some((e) => e.news)).toBe(true);
  const branch = branchWorld(b, w, w.log[0].tick + 1, "Essai parallèle");
  expect(branch.log).toHaveLength(1);
  expect(bookSchema.parse(b)).toEqual(b);
});
test("Dix ans de simulation autonome sans scénario, ni accumulation par heure", () => {
  const { b, w } = fixture();
  w.mode = "C";
  w.people.forEach((p) => (p.goals = []));
  w.pace = "Détaillé";
  w.end = 3653;
  advance(b, w, slots(w));
  expect(w.tick).toBe(87672);
  expect(w.log.length).toBeGreaterThan(0);
  expect(w.log.length).toBeLessThan(1500);
  expect(JSON.stringify(b).length).toBeLessThan(9000000);
});
test("La propagation garde sa racine et un secret verrouillé reste à la source", () => {
  const { b, w, a } = fixture();
  w.mode = "C";
  const s = addSignal(w, a.id, "Le navire a sombré.");
  s.rule = "Jamais";
  const r = addSignal(w, a.id, "Une voile au large.");
  r.rule = "Libre";
  advance(b, w, slots(w));
  expect(w.log.some((e) => e.news?.root === s.id)).toBe(false);
  const e = w.log.find((e) => e.news?.root === r.id)!;
  expect(relayChain(w, e)[0].news?.root).toBe(r.id);
  expect(detect(b, w)).toBeDefined();
  removeCard(b, a.id);
  expect(bookSchema.parse(b)).toEqual(b);
  expect(profile("test").goals).toEqual([]);
});
test("Un secret confié reste un aparté, même après l’ouverture de la table", () => {
  const { b, w, a, n } = fixture();
  w.mode = "C";
  const s = addSignal(w, a.id, "Le mandat a été falsifié.");
  s.rule = "Confident";
  s.confidant = n.id;
  advance(b, w, slots(w));
  const e = w.log.find((x) => x.news?.root === s.id)!;
  const m = b.meetings.find((m) => m.id === e.meeting)!;
  expect(e.target).toBe(n.id);
  expect(m.events.every((line) => line.kind === "Aparté")).toBe(true);
  expect(w.log.filter((x) => x.news?.root === s.id)).toHaveLength(1);
});
test("Le veto de l’auteur ne laisse ni souvenir ni variation de confiance", () => {
  const { b, w } = fixture();
  w.mode = "A";
  advance(b, w, 1);
  decide(b, w, false);
  expect(worldTrack(b, w).rows).toHaveLength(0);
  expect(w.log[0].result).toBe("Refus");
});
test("Une personne protégée ne peut pas subir de trahison en C", () => {
  const { b, w } = fixture();
  w.mode = "C";
  w.people[0].goals[0].action = "Trahir";
  w.people[1].protected = true;
  advance(b, w, slots(w));
  expect(w.log.some((e) => e.act === "Trahir")).toBe(false);
});
test("À graine identique les pas de temps et les ellipses coïncident", () => {
  const b = receiptDemo(),
    w = b.worlds[0];
  w.mode = "C";
  const c = structuredClone(b),
    v = c.worlds[0];
  advance(b, w, slots(w));
  for (let i = 0; i < slots(v); i++) advance(c, v, 1);
  const summary = (r: typeof v) =>
    r.log.map((e) => [e.tick, e.actor, e.target, e.result, e.what, e.lines]);
  expect(summary(w)).toEqual(summary(v));
});
test("Une scène du matin ignore les souvenirs acquis le soir du même jour", () => {
  const { b, w, a } = fixture();
  w.mode = "C";
  advance(b, w, 1);
  const m = b.meetings[0];
  intervene(b, w, a.id, "Nouvelle du soir");
  expect(
    active(b, m.frame).some((r) => r.text.includes("Nouvelle du soir")),
  ).toBe(false);
});
test("Une action réussie conditionne la suite, l’expiration abandonne une piste", () => {
  const { b, w } = fixture();
  w.mode = "C";
  const g = w.people[0].goals[0];
  g.chance = 100;
  const follow = goal("Parler au capitaine");
  follow.requires = g.title;
  follow.chance = 100;
  const abandon = goal("Trop tard");
  abandon.due = 0;
  w.people[0].goals.push(follow, abandon);
  advance(b, w, 20);
  expect(w.log.find((e) => e.goal === abandon.id)?.result).toBe("Abandon");
  expect(w.log.find((e) => e.goal === follow.id)!.tick).toBeGreaterThan(
    w.log.find((e) => e.goal === g.id)!.tick,
  );
});
test("Une information privée existe pour sa source seule et n’entre pas dans les paroles publiques", () => {
  const { b, w, a, n } = fixture();
  const s = addSignal(w, a.id, "Mon coffre est vide.");
  s.rule = "Jamais";
  const frame = { at: 1, path: w.path };
  expect(contextFor(b, a, frame).known.map((x) => x.text)).toContain(s.text);
  expect(contextFor(b, a, frame, [n.id], s.text, true).spoken).toHaveLength(0);
  expect(contextFor(b, n, frame).known).toHaveLength(0);
});
test("Le calendrier de Dûr n’impose aucune fin et plusieurs graines divergent", () => {
  const outcomes = new Set();
  for (const seed of [1, 2, 3, 7, 9, 13, 16, 27]) {
    const b = receiptDemo();
    const w = b.worlds[0];
    w.seed = seed;
    w.mode = "C";
    advance(b, w, slots(w));
    const promise = w.log.find(
      (e) => e.what === "Retrouver la huitième caisse",
    )!;
    outcomes.add(promise.result);
    expect(
      worldTrack(b, w).rows.some(
        (r) => r.kind === "Issue" && r.text === "Tenue",
      ),
    ).toBe(promise.result === "Réussite");
  }
  expect(outcomes.size).toBeGreaterThan(1);
});
test("Une rumeur provoque une vérification chez un auditeur curieux sans lui fournir la preuve", () => {
  const { b, w, a, n, x } = fixture();
  w.people[0].goals = [];
  w.mode = "C";
  n.traits.Curiosité = x.traits.Curiosité = 5;
  const s = addSignal(w, a.id, "De la lumière sur le récif.");
  s.certainty = 1;
  advance(b, w, slots(w));
  const first = w.log.find((e) => e.news?.root === s.id)!;
  expect(
    w.log.some(
      (e) =>
        e.parent === first.id &&
        e.act === "Vérifier" &&
        e.actor === first.target,
    ),
  ).toBe(true);
  expect(w.log.filter((e) => e.news).every((e) => e.news!.certainty <= 1)).toBe(
    true,
  );
});
test("Un objectif persistant est repris après un revers mais jamais après un veto", () => {
  const { b, w } = fixture();
  const g = w.people[0].goals[0];
  g.fixed = true;
  g.chance = 0;
  advance(b, w, 16);
  expect(w.log.filter((e) => e.goal === g.id).length).toBeGreaterThan(1);
  w.mode = "A";
  advance(b, w, 50);
  while (w.pending && w.pending.goal !== g.id) {
    decide(b, w, true);
    advance(b, w, 50);
  }
  expect(w.pending?.goal).toBe(g.id);
  decide(b, w, false);
  const end = w.tick;
  w.mode = "C";
  advance(b, w, slots(w));
  expect(w.log.some((e) => e.goal === g.id && e.tick >= end)).toBe(false);
});
