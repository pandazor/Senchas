import { it, expect } from "vitest";
import { createHash } from "node:crypto";
import { appendFileSync, writeFileSync } from "node:fs";
import { env } from "node:process";
import { memoirsDemo } from "../atelier/memoirs";
import { millennial, chronicle, milestones } from "../atelier/centuries";
import { snapshot, living } from "../atelier/society";
import { voyage } from "../atelier/world";
import { packBook, unpackBook } from "../atelier/portable";

const base = memoirsDemo();
for (const [i, title] of milestones.entries()) {
  if (env.CASE && env.CASE !== String(i)) continue;
  it(
    "Mille ans · " + title,
    () => {
      let b = millennial(i, structuredClone(base)),
        w = b.worlds[0];
      w.mode = w.plots.creation = w.saga.director = "C";
      let ms = 0;
      for (const n of [300, 500, 1000]) {
        const begin = performance.now(),
          next = voyage(b, w, n * 365 - w.tick, false, 120);
        while (!next().done) {
          if (w.tick > n * 365) throw Error("Dépassement du calendrier");
        }
        ms += performance.now() - begin;
        expect(w.tick).toBe(n * 365);
        const digest = createHash("sha256")
          .update(
            w.log
              .map((e) =>
                [e.tick, e.act, e.kind, e.result, e.what, e.why, e.score].join(
                  "|",
                ),
              )
              .join("\n"),
          )
          .digest("hex");
        if (i === 0 && n === 500)
          expect(digest).toBe(
            "f148768d6ab0c53b1a2a37fdf176879a530adbaf3dafa4ed883fde534b40b632",
          );
        if (i === 0 && n === 1000)
          expect(digest).toBe(
            "cf005ffc351defe639f0b96488673db5d661750a99ff3a8b05704e3a5d207e5e",
          );
        const s = snapshot(w);
        const message =
          [
            title,
            n,
            Math.round(ms) + " ms",
            w.log.length + " faits",
            s.lives.filter(living).length + "/" + s.lives.length + " personnes",
            s.houses.filter((h) => h.enabled).length + " groupes",
            JSON.stringify(chronicle(w).counts),
          ].join(" · ") + "\n";
        console.log(message.trim());
        if (env.OUT) appendFileSync(env.OUT + "/mesures.txt", message);
        if (n === 300) continue;
        const saved = packBook(b);
        const last = w.log.at(-1)?.id;
        if (n === 1000 && env.OUT)
          writeFileSync(env.OUT + "/Dur-" + i + ".sillage", saved);
        b = unpackBook(saved);
        w = b.worlds[0];
        expect(w.log.at(-1)?.id).toBe(last);
        expect(w.pending).toBeUndefined();
      }
    },
    600000,
  );
}
