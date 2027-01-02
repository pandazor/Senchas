import { it, expect } from "vitest";
import { millennial } from "../atelier/centuries";
import { voyage, decide } from "../atelier/world";
import { packBook, unpackBook } from "../atelier/portable";
import { snapshot, valid } from "../atelier/society";
import { bookSchema, type Book } from "../atelier/model";
import type { World } from "../atelier/worldModel";
import { env } from "node:process";
import { writeFileSync } from "node:fs";

function run(b: Book, w: World, year: number) {
  const next = voyage(b, w, 365 * year - w.tick, false, 120);
  while (!next().done) {
    if (w.tick > 365 * year) throw Error("Dépassement");
  }
}
it("activation explicite, B par défaut et refus de l’auteur conservé", () => {
  const old = millennial(2);
  expect(bookSchema.parse(old).format).toBe(15);
  const b = millennial(2, undefined, true, 0),
    w = b.worlds[0];
  expect(b.format).toBe(16);
  expect([w.mode, w.plots.creation, w.saga.director]).toEqual(["B", "B", "B"]);
  expect(w.era?.climate).toBe("Équilibré");
  for (let i = 0; i < 500; i++) {
    run(b, w, 90);
    if (w.pending?.feud?.action === "Proposition") {
      const event = w.pending;
      decide(b, w, false);
      expect(valid(w.log.at(-1)!)).toBe(false);
      expect(w.log.at(-1)?.id).toBe(event.id);
      expect(unpackBook(packBook(b)).worlds[0].log.at(-1)?.result).toBe(
        "Refus",
      );
      return;
    }
    if (!w.pending) break;
    decide(b, w, true);
  }
  throw Error("Aucune médiation en B");
}, 60000);
for (const [i, title] of [
  "Les enfants du pardon",
  "Le prix du sang",
  "Les mensonges de nos pères",
].entries()) {
  it(
    title,
    () => {
      let b = millennial(2, undefined, true, i),
        w = b.worlds[0];
      expect(b.title).toContain(title);
      w.mode = w.plots.creation = w.saga.director = "C";
      const years = env.SHORT ? 110 : 1000;
      const start = performance.now();
      for (const target of [years / 2, years]) {
        run(b, w, target);
        expect(w.tick).toBe(target * 365);
        expect(w.pending).toBeUndefined();
        const at = w.log.at(-1)?.id;
        const bytes = packBook(b);
        if (env.OUT)
          writeFileSync(
            env.OUT + "/Vendetta-" + i + "-" + target + ".sillage",
            bytes,
          );
        b = unpackBook(bytes);
        w = b.worlds[0];
        expect(w.log.at(-1)?.id).toBe(at);
      }
      const entries = w.log.filter((e) => valid(e) && e.feud);
      const acts = entries.map((e) => e.feud!.action);
      expect(acts).toContain("Ouverture");
      expect(acts).toContain("Proposition");
      const seen = new Set<string>();
      for (const e of w.log) {
        if (e.feud && valid(e)) {
          const f = e.feud;
          if (f.action !== "Ouverture") expect(seen.has(f.root)).toBe(true);
          expect(e.private).toBe(false);
          for (const side of f.sides)
            expect(side.trust).toBeGreaterThanOrEqual(0);
        }
        if (valid(e)) seen.add(e.id);
      }
      const causes = w.log.filter(
        (e) => valid(e) && e.history?.stage === "Guerre" && e.history.feud,
      );
      const metric = {
        années: years,
        secondes: Math.round((performance.now() - start) / 1000),
        guerres: causes.length,
        actions: Object.fromEntries(
          [...new Set(acts)].map((a) => [
            a,
            acts.filter((g) => g === a).length,
          ]),
        ),
        relais: Math.max(
          ...entries.flatMap((e) => e.feud!.sides.map((x) => x.generation)),
        ),
        groupes: snapshot(w).houses.length,
      };
      console.log(title, JSON.stringify(metric));
      if (!env.SHORT) {
        expect(acts).toContain("Respect");
        expect(metric.relais).toBeGreaterThan(0);
        if (i === 1) expect(causes.length).toBeGreaterThan(0);
        if (i === 2) expect(acts).toContain("Archives");
      }
    },
    600000,
  );
}
