import { it, expect } from "vitest";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { env } from "node:process";
import { livesOfDur, tales, memoir } from "../atelier/lifetimes";
import { person, ledgerOfLife } from "../atelier/incarnation";
import { voyage } from "../atelier/world";
import { snapshot, citizen } from "../atelier/society";
import { packBook, unpackBook } from "../atelier/portable";
for (const [i, tale] of tales.entries())
  it(
    tale.title,
    () => {
      let b = livesOfDur(i),
        w = b.worlds[0];
      expect([w.mode, w.era?.climate, w.play?.auto]).toEqual([
        "B",
        "Équilibré",
        false,
      ]);
      w.mode = w.plots.creation = w.saga.director = "C";
      w.play!.auto = true;
      for (const year of env.SHORT ? [70, 140] : [500, 1000]) {
        const run = voyage(b, w, year * 365 - w.tick, false, 120);
        while (!run().done) {
          /* Continue through each simulation slice. */
        }
        const s = snapshot(w),
          chain = ledgerOfLife(w),
          relays = w.log.filter((e) => e.lived?.verb === "Relais");
        console.log(
          tale.title,
          year,
          w.tick,
          w.log.length,
          "vies",
          1 + relays.length,
          "gestes",
          w.log.filter((e) => e.lived && e.lived.verb !== "Relais").length,
          "guerres",
          w.log.filter((e) => e.court?.stage === "Guerre").length,
          relays.reduce(
            (r, e) => ({ ...r, [e.why]: (r[e.why] || 0) + 1 }),
            {} as Record<string, number>,
          ),
        );
        expect(w.tick).toBe(year * 365);
        expect(w.pending).toBeUndefined();
        expect(new Set([...chain.past, chain.active]).size).toBe(
          relays.length + 1,
        );
        if (year >= 140) expect(relays.length).toBeGreaterThan(0);
        for (const e of relays) {
          expect(citizen(s, e.actor)!.died).toBeLessThan(e.tick);
          expect(citizen(s, e.target)!.died ?? Infinity).toBeGreaterThan(
            e.tick,
          );
          expect(citizen(s, e.target)!.born ?? 0).toBeLessThan(e.tick);
        }
        const bytes = packBook(b),
          who = person(w, s).who;
        expect(memoir(w, who)).toContain(person(w, s).name);
        expect(memoir(w, w.play!.founder)).toContain(
          citizen(s, w.play!.founder)!.name,
        );
        expect(bytes.length).toBeLessThan(192 * 1024 * 1024);
        b = unpackBook(bytes);
        w = b.worlds[0];
        expect(person(w).who).toBe(who);
        expect(ledgerOfLife(w).past).toEqual(chain.past);
        if (env.OUT)
          writeFileSync(
            join(
              env.OUT,
              i +
                1 +
                "-" +
                tale.title.replaceAll(" ", "-") +
                "-" +
                year +
                ".sillage",
            ),
            bytes,
          );
      }
    },
    900000,
  );
