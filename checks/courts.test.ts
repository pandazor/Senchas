import { it, expect } from "vitest";
import { env } from "node:process";
import { writeFileSync } from "node:fs";
import { routes } from "../atelier/courtModel";
import { crownWars } from "../atelier/crowns";
import { voyage } from "../atelier/world";
import { snapshot, valid, living } from "../atelier/society";
import { packBook, unpackBook } from "../atelier/portable";
for (const [i, title] of routes.entries())
  it(
    title,
    () => {
      let b = crownWars(i),
        w = b.worlds[0];
      expect([
        w.mode,
        w.plots.creation,
        w.saga.director,
        w.era?.climate,
      ]).toEqual(["B", "B", "B", "Équilibré"]);
      w.mode = w.plots.creation = w.saga.director = "C";
      const end = env.SHORT ? 60 : 1000;
      for (const y of [end / 2, end]) {
        const run = voyage(b, w, y * 365 - w.tick, false, 140);
        while (!run().done) {}
        expect(w.tick).toBe(y * 365);
        expect(w.pending).toBeUndefined();
        const log = w.log.filter(valid),
          acts = log.filter((e) => e.court);
        const stats = Object.fromEntries(
          [...new Set(acts.map((e) => e.court!.stage))].map((k) => [
            k,
            acts.filter((e) => e.court!.stage === k).length,
          ]),
        );
        const wars = log.filter(
          (e) => e.history?.stage === "Guerre" && e.history.dynasty,
        );
        const s = snapshot(w);
        const alive = new Set(s.lives.filter(living).map((p) => p.who));
        for (const h of s.houses.filter((h) => h.enabled && h.leader))
          expect(alive.has(h.leader), h.name).toBe(true);
        const bytes = packBook(b);
        console.log(
          title,
          y,
          bytes.length,
          w.log.length,
          JSON.stringify(stats),
          "campagnes extérieures",
          wars.length,
        );
        if (y === 1000) {
          for (const stage of [
            "Complot",
            "Campagne",
            "Guerre",
            "Règlement",
            "Défection",
            "Exil",
          ])
            expect(stats[stage], stage).toBeGreaterThan(0);
          expect(stats["Guerre"]).toBeGreaterThan(stats["Défection"]);
        }
        const byId = new Map(log.map((e) => [e.id, e]));
        for (const e of acts)
          if (e.court?.source)
            expect(byId.get(e.court.source)?.tick).toBeLessThan(e.tick);

        if (env.OUT)
          writeFileSync(
            env.OUT +
              "/" +
              (i + 1) +
              "-" +
              title.replaceAll(" ", "-") +
              "-" +
              y +
              ".sillage",
            bytes,
          );
        expect(acts.some((e) => e.court!.stage === "Préparatifs")).toBe(true);
        expect(acts.some((e) => e.court!.stage === "Négociations")).toBe(true);
        expect(
          log.some(
            (e) =>
              e.dyn?.kind === ["Union", "Adoption", "Loi"][i] &&
              e.dyn?.order === 0,
          ),
        ).toBe(true);
        const prior = s.houses.map((h) => h.leader);
        b = unpackBook(bytes);
        w = b.worlds[0];
        expect(w.log.filter((e) => valid(e) && e.court)).toHaveLength(
          acts.length,
        );
        expect(snapshot(w).houses.map((h) => h.leader)).toEqual(prior);
      }
    },
    900000,
  );
