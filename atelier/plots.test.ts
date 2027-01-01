import { blank, newCard } from "./model";
import { steer, createWorld, worldTrack } from "./world";
import { createChange } from "./evolution";
import { test, expect } from "vitest";
import { shadowsDemo } from "./shadows";
import { heirsDemo } from "./heirs";
import { advance, decide, branchWorld, slots } from "./world";
import { bookSchema } from "./model";
import { snapshot, visibleEvents } from "./society";
import { event } from "./worldModel";
import { dossiers, chronicle, plotView, plotAgenda } from "./plots";
test("0.8 garde exactement son parcours et n'active pas les intrigues", () => {
  const old = JSON.parse(JSON.stringify(heirsDemo()));
  old.format = 8;
  delete old.worlds[0].plots;
  const b = bookSchema.parse(old);
  expect(b.format).toBe(14);
  expect(b.worlds[0].plots).toMatchObject({ creation: "B", enabled: false });
  expect(b).toMatchObject({ ...old, format: 14 });
});
test("validation B indépendante du monde C, édition, veto et bifurcation", () => {
  const b = shadowsDemo(),
    w = b.worlds[0];
  expect(w.mode).toBe("B");
  expect(w.plots.creation).toBe("B");
  w.mode = "C";
  advance(b, w, 3650);
  const e = w.pending!;
  expect(e?.plot?.hire).toBeTruthy();
  const id = e.affair!.child!.who;
  expect(snapshot(w).lives.some((l) => l.who === id)).toBe(false);
  e.affair!.child!.name = "Céleste";
  const copy = bookSchema.parse(JSON.parse(JSON.stringify(b)));
  decide(copy, copy.worlds[0], false);
  expect(snapshot(copy.worlds[0]).lives.some((l) => l.who === id)).toBe(false);
  decide(b, w, true);
  expect(snapshot(w).lives.find((l) => l.who === id)?.name).toBe("Céleste");
  const split = branchWorld(b, w, e.tick, "Avant l'accord");
  expect(snapshot(split).lives.some((l) => l.who === id)).toBe(false);
  expect(bookSchema.parse(b).worlds.length).toBe(b.worlds.length);
});
test("A monde fermé et limites d'auteur", () => {
  const b = shadowsDemo(),
    w = b.worlds[0];
  w.mode = "C";
  w.plots.creation = "A";
  w.plots.forbidden = ["Économique"];
  advance(b, w, 365 * 6);
  expect(w.log.some((e) => e.plot?.hire)).toBe(false);
  const ds = dossiers(w);
  expect(ds.length).toBeGreaterThan(0);
  expect(ds.some((d) => d.plan.kind === "Économique")).toBe(false);
  const secret = ds.find((d) => d.plan.secret)!;
  expect(plotView(secret, "étranger").some((e) => e.private)).toBe(false);
  expect(visibleEvents(w, w.tick, "Publique", "").some((e) => e.private)).toBe(
    false,
  );
});
test("cent ans en C · évolutions, ripostes, succession, chronique publique et relecture", () => {
  const b = shadowsDemo(),
    w = b.worlds[0];
  w.mode = "C";
  w.plots.creation = "C";
  advance(b, w, slots(w));
  expect(w.tick).toBe(36500);
  const ds = dossiers(w);
  const n = (act: string) =>
    w.log.filter((e) => e.plot && e.act === act).length;
  expect(ds.length).toBeLessThan(400);
  expect(w.log.filter((e) => e.plot?.hire)).toHaveLength(w.plots.maxHires);
  expect(w.log.some((e) => e.plot && e.tick > 365 * 90)).toBe(true);
  expect(ds.some((d) => d.plan.counter)).toBe(true);
  expect(n("Héritage")).toBeGreaterThan(0);
  expect(n("Recrutement")).toBeGreaterThan(0);
  expect(chronicle(w).length).toBe(10);

  expect(bookSchema.parse(JSON.parse(JSON.stringify(b))).worlds[0].log).toEqual(
    w.log,
  );
}, 60000);
test("interrompre, exporter et reprendre reproduit la même suite de faits", () => {
  const b = shadowsDemo(),
    w = b.worlds[0];
  w.mode = "C";
  w.plots.creation = "C";
  advance(b, w, 860);
  const c = bookSchema.parse(JSON.parse(JSON.stringify(b))),
    v = c.worlds[0];
  advance(b, w, 2300);
  for (let n = 0; n < 10; n++) advance(c, v, 230);
  const facts = (run: typeof w) =>
    run.log.map((e) => [e.tick, e.act, e.what, e.result, e.plot?.status]);
  expect(facts(v)).toEqual(facts(w));
});
test("un indice déclenche une riposte sans livrer le mobile, les interventions restent datées", () => {
  const b = shadowsDemo(),
    w = b.worlds[0];
  w.mode = "C";
  w.plots.creation = "A";
  const only = w.plots.drives[0];
  only.title = "CENDRE · dossiers internes";
  w.plots.drives = [only];
  w.plots.spontaneous = false;
  advance(b, w, 5);
  const d = dossiers(w)[0];
  steer(b, w, d.id, "Suspendre", "Attendre la relève");
  advance(b, w, 300);
  expect(dossiers(w)[0].events).toHaveLength(2);
  steer(b, w, d.id, "Reprendre", "");
  const before = w.tick;
  steer(b, w, d.id, "Divulguer", "Le sceau est fendu.");
  advance(b, w, 100);
  const group = dossiers(w);
  expect(group[1].plan.counter).toBe(d.id);
  expect(group[1].plan.cause).toBe("Le sceau est fendu.");
  expect(JSON.stringify(group[1].events)).not.toContain("CENDRE");
  expect(JSON.stringify(plotView(group[0], only.target))).not.toContain(
    "CENDRE",
  );
  expect(JSON.stringify(chronicle(w))).not.toContain("CENDRE");
  expect(dossiers(w, before)).toHaveLength(1);
  expect(plotView(dossiers(w, before)[0], only.target)).toHaveLength(0);
});
test("une parole brisée nourrit un projet personnel, sans imposer d’organisation", () => {
  const b = blank("Les deux frères");
  b.clock = "Jour";
  const a = newCard("A"),
    p = newCard("B");
  b.cards.push(a, p);
  const w = createWorld(b, "Échéance", 1, 500);
  w.plots.enabled = true;
  w.mode = "C";
  w.pace = "Narratif";
  worldTrack(b, w).rows.push(
    createChange(a.id, 1, "Engagement", {
      status: "Retenu",
      other: p.id,
      text: "Je vous rendrai la barque",
      due: 1,
    }),
  );
  advance(b, w, 10);
  expect(dossiers(w)[0].plan.motive).toBe("Rédemption");
  expect(dossiers(w)[0].plan.target).toBe(p.id);
  expect(bookSchema.parse(b).worlds[0].log).toHaveLength(w.log.length);
});
test("refuser une décision grave clôt le plan sans appliquer ses effets", () => {
  const b = shadowsDemo(),
    w = b.worlds[0];
  w.mode = "C";
  w.plots.creation = "A";
  w.plots.spontaneous = false;
  w.plots.drives = [w.plots.drives[1]];
  advance(b, w, 200);
  w.mode = "B";
  for (let i = 0; i < 60; i++) {
    advance(b, w, 1200);
    if (w.pending?.plot) break;
    decide(b, w, true);
  }
  expect(w.pending?.major).toBe(true);
  const stock = snapshot(w).houses.map((h) => h.stock);
  decide(b, w, false);
  expect(dossiers(w)[0].last.plot.status).toBe("Abandonnée");
  expect(snapshot(w).houses.map((h) => h.stock)).toEqual(stock);
  expect(bookSchema.parse(b).worlds[0].pending).toBeUndefined();
});
test("un dossier endormi ne se réveille que sur une découverte connue, puis expire après cinquante ans sans piste", () => {
  const b = shadowsDemo(),
    w = b.worlds[0];
  w.mode = "C";
  w.plots.creation = "A";
  w.plots.spontaneous = false;
  w.plots.drives = [w.plots.drives[0]];
  advance(b, w, 5);
  const first = dossiers(w)[0],
    asleep = first.last.plot;
  // Fixture at the moment of dormancy. Running 50 years of unrelated deaths would change the holder.
  asleep.status = "Dormante";
  asleep.due = first.last.tick + 1;
  const after = first.last.tick + 60;
  w.tick = after;
  const discovery = event.parse({
    id: crypto.randomUUID(),
    tick: after - 1,
    at: w.start + after - 1,
    kind: "Archives",
    result: "Réussite",
    act: "Redécouverte",
    what: "Le sceau resurgit",
    why: "Archives",
    actor: first.plan.target,
    target: "",
    place: "",
    score: 0,
    major: false,
    private: true,
    affair: { house: first.plan.target, witnesses: [] },
  });
  w.log.push(discovery);
  expect(plotAgenda(b, w, snapshot(w))).toBeUndefined();
  discovery.affair!.witnesses.push(asleep.holder);
  expect(plotAgenda(b, w, snapshot(w))?.act).toBe("Réveil");
  w.log.pop();
  w.tick = first.last.tick + Math.ceil((365 * 50) / 60) * 60;
  const state = snapshot(w);
  const e = plotAgenda(b, w, state);
  expect(e?.plot?.status).toBe("Abandonnée");
  expect(e?.why).toContain("cinquante ans");
});
