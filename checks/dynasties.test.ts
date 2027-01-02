import { it, expect } from "vitest";
import { env } from "node:process";
import { writeFileSync } from "node:fs";
import { crowns } from "../atelier/crowns";
import { paths } from "../atelier/dynastyModel";
import { voyage } from "../atelier/world";
import { valid, snapshot, living } from "../atelier/society";
import { packBook, unpackBook } from "../atelier/portable";
for (const [i, title] of paths.entries())
  it(
    title,
    () => {
      let b = crowns(i),
        w = b.worlds[0];
      expect(w.mode).toBe("B");
      w.mode = w.plots.creation = w.saga.director = "C";
      const years = env.SHORT ? 60 : 1000;
      for (const y of [years / 2, years]) {
        const run = voyage(b, w, y * 365 - w.tick, false, 140);
        while (!run().done) {}
        expect(w.tick).toBe(y * 365);
        expect(w.pending).toBeUndefined();
        const s = snapshot(w);
        const data = packBook(b);
        const log = w.log.filter(valid),
          t = log.filter((e) => e.dyn);
        const acts = Array.from(new Set(t.map((e) => e.dyn!.kind)));
        console.log(
          title,
          y,
          data.length,
          "octets",
          w.log.length,
          "faits",
          JSON.stringify(
            Object.fromEntries(
              acts.map((k) => [k, t.filter((e) => e.dyn!.kind === k).length]),
            ),
          ),
          "guerres de succession",
          log.filter((e) => e.history?.stage === "Guerre" && e.history.dynasty)
            .length,
        );
        if (env.OUT)
          writeFileSync(
            env.OUT + "/Couronnes-" + i + "-" + y + ".sillage",
            data,
          );
        expect(new Set(s.lives.map((l) => l.who)).size).toBe(s.lives.length);
        const live = new Set(s.lives.filter(living).map((l) => l.who));
        for (const h of s.houses.filter((h) => h.enabled && h.leader))
          expect(live.has(h.leader), h.name).toBe(true);
        const before = s.houses.map((h) => h.leader);
        b = unpackBook(data);
        w = b.worlds[0];
        expect(snapshot(w).houses.map((h) => h.leader)).toEqual(before);
        expect(
          t.some(
            (e) =>
              e.dyn?.kind === ["Union", "Adoption", "Loi"][i] &&
              e.dyn?.order === 0,
          ),
        ).toBe(true);
        if (i === 1) expect(acts).toContain("Révélation");
        if (i === 2) expect(acts).toContain("Contestation");
      }
    },
    900000,
  );
