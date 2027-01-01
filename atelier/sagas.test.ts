import { test, expect } from "vitest";
import { shadowsDemo } from "./shadows";
import { memoirsDemo } from "./memoirs";
import { bookSchema } from "./model";
import { receiptDemo } from "./Studio";
import { createWorld, advance, decide, branchWorld, slots } from "./world";
import { objectsAt, transfer, testimony } from "./relics";
import { dossiers } from "./plots";
import { snapshot, visibleEvents } from "./society";
import { causalIndex, threads, generations } from "./sagaHistory";
test("la reprise 0.9 préserve les choix et le journal en attente", () => {
  const b = shadowsDemo();
  advance(b, b.worlds[0], 2000);
  const old = JSON.parse(JSON.stringify(b));
  old.format = 9;
  delete old.worlds[0].saga;
  const copy = bookSchema.parse(old);
  expect(copy).toMatchObject({ ...old, format: 14 });
  expect(copy.worlds[0].saga).toMatchObject({ enabled: false, director: "B" });
});
test("B arbitre une occasion, y compris si le reste est autonome", () => {
  const b = memoirsDemo(),
    w = b.worlds[0];
  expect(w.saga.director).toBe("B");
  w.mode = w.plots.creation = "C";
  advance(b, w, 365 * 10);
  const pending = w.pending!;
  expect(pending?.saga?.stage).toBe("Occasion");
  const other = bookSchema.parse(JSON.parse(JSON.stringify(b))),
    v = other.worlds[0];
  decide(other, v, false);
  advance(other, v, 1);
  expect(v.log.at(-1)?.saga?.stage).not.toBe("Décision");
  decide(b, w, true);
  advance(b, w, 1);
  const last = w.log.at(-1)!;
  expect(last.saga?.stage).toBe("Décision");
  expect(last.parent).toBe(pending.id);
  expect(visibleEvents(w, w.tick, "Publique", "")).not.toContain(last);
  expect(
    branchWorld(b, w, pending.tick, "La veille").log.some(
      (x) => x.id === last.id,
    ),
  ).toBe(false);
});
test("une copie et un faux ne réécrivent jamais l'original", () => {
  const b = memoirsDemo(),
    w = b.worlds[0],
    r = w.saga.objects[0];
  transfer(w, r.id, "Falsification", w.people[1].who, "Huit caisses.");
  expect(objectsAt(w, 0)).toHaveLength(7);
  const copies = objectsAt(w);
  expect(copies).toHaveLength(8);
  expect(copies[0].content).toBe(r.content);
  expect(copies.at(-1)?.content).toBe("Huit caisses.");
  expect(bookSchema.parse(b).worlds[0].log).toHaveLength(1);
});
test("trois siècles en C, ramifications et mémoire datée", () => {
  const b = memoirsDemo(),
    w = b.worlds[0];
  w.mode = w.plots.creation = w.saga.director = "C";
  for (let i = 0; i < 6; i++) advance(b, w, slots(w) / 6);
  expect(w.tick).toBe(109500);
  const state = snapshot(w);
  expect(Math.max(...generations(state).values())).toBeGreaterThan(2);
  for (const e of w.log.filter(
    (v) => v.saga?.stage === "Décision" && v.result === "Réussite",
  )) {
    for (const k of e.saga!.witnesses) {
      const p = state.lives.find((l) => l.who === k)!;
      expect(p.born ?? 0).toBeLessThanOrEqual(e.tick);
      expect(p.died ?? Infinity).toBeGreaterThan(e.tick);
    }
  }
  const events = w.log.filter((e) => e.saga?.stage === "Décision");
  expect(events.length).toBeGreaterThan(1);
  expect(events.at(-1)!.tick).toBeGreaterThan(73000);
  const hit = events.find((e) => e.result === "Réussite")!;
  const index = causalIndex(w.log);
  expect(index.before.get(hit.id)!.length).toBeGreaterThanOrEqual(2);
  expect(index.after.get(hit.id)?.length).toBeGreaterThan(0);
  expect(
    threads(w).some((t) => t.id.startsWith("saga-") && t.plots.length > 2),
  ).toBe(true);
  expect(
    dossiers(w).every((d) => d.events.filter((e) => e.plot.clue).length <= 1),
  ).toBe(true);
  expect(w.log.some((e) => e.legacies?.length)).toBe(true);
  expect(
    bookSchema.parse(JSON.parse(JSON.stringify(b))).worlds[0].log.length,
  ).toBe(w.log.length);
}, 120000);
test("A observe les dossiers sans provoquer de réunion ni de découverte", () => {
  const b = memoirsDemo(),
    w = b.worlds[0];
  w.saga.director = "A";
  w.plots.creation = w.mode = "C";
  advance(b, w, 365 * 3);
  expect(dossiers(w).length).toBeGreaterThan(1);
  expect(w.log.some((e) => e.saga)).toBe(false);
});
test("la possession n'accorde ni la lecture ni la vérité de l’auteur", () => {
  const b = memoirsDemo(),
    w = b.worlds[0],
    r = w.saga.objects[0],
    heir = w.people[1].who;
  r.truth = "CONFIDENTIEL";
  r.content = "Sept colis du dispensaire";
  transfer(w, r.id, "Vol", heir);
  const stolen = objectsAt(w)[0];
  expect(stolen.owner).toBe(r.owner);
  expect(stolen.holder).toBe(heir);
  expect(testimony(w, 1, heir).some((x) => x.text === r.content)).toBe(false);
  transfer(w, r.id, "Lecture", heir);
  expect(testimony(w, 2, heir)).toContainEqual({
    text: r.content,
    allowed: false,
    reason: r.title,
  });
  expect(JSON.stringify(testimony(w, 2, heir))).not.toContain("CONFIDENTIEL");
  const branch = branchWorld(b, w, 1, "Avant la lecture");
  expect(testimony(branch, 1, heir).some((x) => x.text === r.content)).toBe(
    false,
  );
  transfer(w, r.id, "Perte", "");
  expect(objectsAt(w)[0].lost).toBe(true);
  transfer(w, r.id, "Redécouverte", heir);
  transfer(w, r.id, "Destruction", "");
  transfer(w, r.id, "Redécouverte", heir);
  expect(objectsAt(w)[0].destroyed).toBe(true);
  expect(w.tick).toBe(5);
  expect(bookSchema.parse(b).worlds.length).toBe(2);
});
test("Le mode A d’un participant reste prioritaire", () => {
  const b = memoirsDemo(),
    w = b.worlds[0];
  w.plots.creation = w.mode = "C";
  advance(b, w, 3650);
  const first = w.pending!;
  expect(first.saga?.stage).toBe("Occasion");
  w.people.find((p) => p.who === first.actor)!.mode = "A";
  decide(b, w, true);
  advance(b, w, 1);
  expect(w.pending?.saga?.stage).toBe("Décision");
  expect(w.pending?.tick).toBe(first.tick + 1);
  const count = b.meetings.length,
    objects = objectsAt(w);
  decide(b, w, false);
  expect(objectsAt(w)).toEqual(objects);
  expect(b.meetings.length).toBe(count);
});
test("le regard d'un tiers ne donne ni motif d'auteur ni accès à l'aparté", () => {
  const b = memoirsDemo(),
    w = b.worlds[0];
  w.mode = w.plots.creation = w.saga.director = "C";
  advance(b, w, 365 * 6);
  const hit = w.log.find(
    (e) => e.saga?.stage === "Décision" && e.lines.length,
  )!;
  expect(hit.meeting).toBeTruthy();
  const meeting = b.meetings.find((m) => m.id === hit.meeting)!;
  expect(
    meeting.events.every((e) => e.kind === "Aparté" && e.audience.length === 2),
  ).toBe(true);
  const stranger = w.people.find(
    (p) => ![hit.actor, hit.target].includes(p.who),
  )!;
  expect(visibleEvents(w, w.tick, "Point de vue", stranger.who)).not.toContain(
    hit,
  );
  expect(visibleEvents(w, w.tick, "Point de vue", hit.actor)).toContain(hit);
  expect(
    visibleEvents(w, w.tick, "Point de vue", hit.actor).some(
      (e) => e.id === hit.parent,
    ),
  ).toBe(false);
  const split = branchWorld(b, w, hit.tick, "Avant l'aparté");
  expect(split.log.at(-1)?.id).toBe(hit.parent);
  advance(b, split, 1);
  expect(split.log.at(-1)?.what).toBe(hit.what);
  expect(split.log.at(-1)?.meeting).not.toBe(hit.meeting);
  expect(bookSchema.parse(b).worlds).toHaveLength(2);
});

test("les participants sans organisation gardent leurs noms lors du croisement", () => {
  const b = receiptDemo();
  const w = createWorld(b, "Récit indépendant", 30, 3680);
  w.seed = 13;
  w.plots.enabled = w.saga.enabled = true;
  w.mode = w.plots.creation = "C";
  advance(b, w, slots(w));
  expect(w.pending?.saga?.stage).toBe("Occasion");
  expect(w.pending?.what).not.toContain("Sans titulaire");
  decide(b, w, true);
  advance(b, w, 1);
  expect(w.log.at(-1)?.saga?.stage).toBe("Décision");
  expect(w.log.at(-1)?.what).not.toContain("Sans titulaire");
});
