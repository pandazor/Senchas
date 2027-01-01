import { it, expect } from "vitest";
import { advance } from "../atelier/world";
import { profile } from "../atelier/horizons";
import { valid, snapshot } from "../atelier/society";
import { millennial } from "../atelier/centuries";
import { memoirsDemo } from "../atelier/memoirs";

it("compare les mêmes 24 graines dans trois climats sans forcer une déclaration de guerre", () => {
  const base = memoirsDemo(),
    results: number[] = [];
  for (const climate of ["Paisible", "Équilibré", "Brutal"] as const) {
    let conflicts = 0,
      peace = 0,
      mediations = 0;
    for (let i = 0; i < 24; i++) {
      const book = millennial(i % 3, structuredClone(base)),
        w = book.worlds[0];
      w.seed = 487 + i;
      w.mode = w.plots.creation = w.saga.director = "C";
      const r = w.era!;
      r.climate = climate;
      advance(book, w, 365 * 20);
      const log = w.log.filter(valid);
      const wars = log.filter((e) => e.history?.stage === "Guerre");
      for (const e of wars) {
        expect(
          log.some(
            (p) =>
              p.history?.stage === "Mobilisation" && e.causes?.includes(p.id),
          ),
        ).toBe(true);
        if (e.history?.front === "Militaire") {
          // A successor or a new branch can change a regime. Check the situation at the declaration.
          const s = snapshot(w, e.tick);
          for (const id of e.history.pair) {
            const h = s.houses.find((o) => o.id === id)!;
            expect(
              profile(r, h).armed,
              [climate, w.seed, h.name, h.system, e.history.year].join(" "),
            ).toBe(true);
          }
        }
      }
      conflicts += wars.length;
      if (!wars.length) peace++;
      mediations += log.filter((e) => e.history?.stage === "Médiation").length;
    }
    results.push(conflicts);
    console.log(
      climate,
      "· guerres",
      conflicts,
      "· parcours sans guerre",
      peace,
      "· médiations",
      mediations,
    );
  }
  expect(results[0]).toBeLessThan(results[1]);
  expect(results[1]).toBeLessThan(results[2]);
}, 300000);
