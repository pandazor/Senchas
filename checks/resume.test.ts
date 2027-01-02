import { it, expect } from "vitest";
import { packBook, unpackBook } from "../atelier/portable";
import { shift } from "../atelier/worldModel";
import { voyage } from "../atelier/world";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { env } from "node:process";
import { createHash } from "node:crypto";
const dir = env.RESUME_FOLDER;
const digest = (a: unknown) =>
  createHash("sha256").update(JSON.stringify(a)).digest("hex");
const files = dir
  ? readdirSync(dir, { withFileTypes: true })
      .filter((p) => p.isDirectory() || p.name.endsWith(".sillage"))
      .map((p) =>
        p.isDirectory()
          ? join(dir, p.name, "actuel.sillage")
          : join(dir, p.name),
      )
      .filter((p) => existsSync(p))
  : [];
if (!files.length && dir) throw Error("Aucun projet à vérifier");
if (!dir) it.skip("Reprise d’archives existantes via RESUME_FOLDER", () => {});
for (const [i, f] of files.entries()) {
  it(
    "Reprise d’une copie locale " + i,
    () => {
      const src = readFileSync(f);
      const b = unpackBook(src),
        old = digest(b),
        bytes = packBook(b),
        again = unpackBook(bytes);
      expect(digest(again)).toBe(old);
      console.log(
        i,
        bytes.length,
        b.format,
        b.worlds.map((w) => [w.tick, w.log.length, !!w.pending]),
        "archive identique",
        src.equals(bytes),
      );
      const w = again.worlds[0];
      if (w && !w.pending) {
        const before = w.tick;
        w.end = shift(w.clock, w.end, 365);
        const run = voyage(again, w, 365, false, 120);
        while (!run().done) {}
        expect(w.tick > before || !!w.pending).toBe(true);
        console.log("Continuation", w.tick - before);
        if (w.era?.version === 2) {
          again.format = 16;
          w.era.feuds = "Libre";
          w.mode = w.plots.creation = w.saga.director = "B";
          const returned = unpackBook(packBook(again));
          expect(returned.worlds[0].tick).toBe(w.tick);
        }
      }
    },
    180000,
  );
}
