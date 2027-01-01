import { it, expect } from "vitest";
import { millennial } from "./centuries";
import { advance } from "./world";
import { snapshot, valid, living } from "./society";
import { unpackBook, packBook } from "./portable";
import { statistics, traces, relatedEvents, surviving } from "./inheritance";
import * as tree from "./inheritance";
it("les descendants ne remontent pas le temps et les fratries restent distinctes", () => {
  const b = millennial(2),
    w = b.worlds[0];
  w.mode = w.plots.creation = w.saga.director = "C";
  advance(b, w, 365 * 65);
  const s = snapshot(w),
    child = s.lives.find((p) => p.parents.length)!;
  expect(child).toBeDefined();
  const people = tree.descendants(s, child.parents[0]);
  expect(people.has(child.who)).toBe(true);
  expect(
    tree.descendants(snapshot(w, child.born), child.parents[0]).has(child.who),
  ).toBe(false);
  expect(tree.descendants(s, child.who).has(child.parents[0])).toBe(false);
  const ending = statistics(w, s);
  expect(ending.actives).toBeGreaterThan(0);
  expect(traces(w, 1)).toEqual([]);
  expect(
    relatedEvents(w, traces(w), child.born!).every(
      (e) => e.tick < child.born! && valid(e) && !e.private,
    ),
  ).toBe(true);
  for (const { t } of traces(w).filter(surviving(w, s))) {
    if (t.who)
      expect(s.lives.some((p) => p.who === t.who && living(p))).toBe(true);
    if (t.parties)
      expect(t.parties.map((f) => f.power).reduce((a, b) => a + b)).toBe(100);
  }
}, 15000);
it("la table ronde écarte les disparus, conserve la date et refuse de dupliquer les sièges", async () => {
  const b = millennial(2),
    w = b.worlds[0];
  w.mode = w.plots.creation = w.saga.director = "C";
  advance(b, w, 365 * 90);
  const s = snapshot(w),
    dead = s.lives.find((p) => !living(p))!,
    here = s.lives
      .filter((p) => living(p) && !s.absent?.has(p.who))
      .slice(0, 2);
  const keys = [dead.who, here[0].who, ...here.map((p) => p.who)];
  const id = tree.reunion(b, w, keys, "Retour au port");
  const meeting = unpackBook(packBook(b)).meetings.find((m) => m.id === id)!;
  expect(meeting.frame?.path).toBe(w.path);
  expect(meeting.frame?.tick).toBe(w.tick - 1);
  expect(meeting.seats.map((s) => s.who)).toEqual(here.map((p) => p.who));
  expect(tree.reunion(b, w, [dead.who, here[0].who], "Autre")).toBeUndefined();
}, 15000);
it("remonte chaque transmission jusqu’au premier témoin sans inclure les autres lignées du bilan", () => {
  const b = millennial(2),
    w = b.worlds[0];
  w.mode = w.plots.creation = w.saga.director = "C";
  advance(b, w, 365 * 145);
  const list = traces(w);
  const last = list.find(
    (m) => m.t.kind === "Transmission" && (m.t.generation ?? 0) >= 3,
  )!;
  expect(last).toBeDefined();
  const expected = new Set([last.t.root, last.e.id]);
  let current = last;
  while (current.t.from) {
    const source = list.find(
      (m) =>
        m.e.id === current.t.source &&
        m.t.who === current.t.from &&
        m.t.root === current.t.root,
    )!;
    expected.add(source.e.id);
    current = source;
  }
  expect(new Set(relatedEvents(w, [last], w.tick).map((e) => e.id))).toEqual(
    expected,
  );
}, 15000);
