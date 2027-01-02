import { it, expect } from "vitest";
import { env } from "node:process";
import { join } from "node:path";
import { writeFileSync } from "node:fs";
import { heirsOfDur } from "../atelier/inheritanceBook";
import { traces, openings } from "../atelier/heritage";
import { voyage } from "../atelier/world";
import { ledgerOfLife } from "../atelier/incarnation";
import { packBook, unpackBook } from "../atelier/portable";
for (const [i, tale] of openings.entries()) {
  it(
    tale.title,
    () => {
      let b = heirsOfDur(i),
        w = b.worlds[0];
      expect([w.mode, w.era?.climate, w.play?.auto]).toEqual([
        "B",
        "Équilibré",
        false,
      ]);
      w.mode = w.plots.creation = w.saga.director = "C";
      w.play!.auto = true;
      for (const year of [500, 1000]) {
        const run = voyage(b, w, 365 * year - w.tick, false, 120);
        while (!run().done) {
          /* resume in slices */
        }
        const lines = traces(w),
          events = w.log.filter((e) => e.echo?.stage === "Réponse");
        console.log(
          tale.name,
          year,
          w.tick,
          "vies",
          ledgerOfLife(w).past.length + 1,
          "origines",
          lines.length,
          "éveils",
          events.length,
          "G2+",
          events.filter((e) => e.echo!.generation > 1).length,
          "départ",
          lines[0].steps.map((x) => [x.act, x.echo.generation, x.why]),
        );
        expect(w.tick).toBe(365 * year);
        expect(w.pending).toBeUndefined();
        expect(new Set(events.map((e) => e.echo!.origin)).size).toBe(
          events.length,
        );
        if (year === 1000) {
          expect(lines[0].root.echo.title).toBe(tale.title);
          expect(lines[0].last.echo.stage).toBe("Réponse");
          expect(lines[0].last.echo.generation).toBeGreaterThanOrEqual(
            i === 1 ? 3 : 2,
          );
          expect(lines[0].last.echo.holder).not.toBe(lines[0].root.echo.holder);
          expect(lines[0].last.echo.influence).not.toBe(0);
        }
        const bytes = packBook(b);
        const previous = ledgerOfLife(w).active;
        b = unpackBook(bytes);
        w = b.worlds[0];
        expect(ledgerOfLife(w).active).toBe(previous);
        expect(traces(w).length).toBe(lines.length);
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
}
