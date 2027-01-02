import { it, expect } from "vitest";
import { packBook, unpackBook } from "../atelier/portable";
import { freshScene } from "../atelier/model";
import { createCampaign, ending } from "../atelier/quests";
import { shift } from "../atelier/worldModel";
import { enable, openCourt } from "../atelier/dynasty";
import { inheritanceBook } from "../atelier/inheritanceBook";
import { lifeBook } from "../atelier/lifetimes";
import { person, eligibleLives } from "../atelier/incarnation";
import { voyage, decide } from "../atelier/world";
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
      // Migrer uniquement le premier exemplaire en mémoire. La reprise se fait sur le second.
      const previousFormat = b.format;
      const probe = freshScene();
      b.scenes.push(probe);
      const group = createCampaign(b, probe, "Contrôle de reprise");
      ending(b, probe.choices[0], "@end");
      const migrated = unpackBook(packBook(b));
      expect(migrated.format).toBe(21);
      expect(migrated.campaigns?.at(-1)).toEqual(group);
      expect(migrated.scenes.at(-1)?.choices[0].end).toBe(true);
      // Zod place les nouveaux champs selon l’ordre du schéma. Retirer seulement
      // les ajouts contrôlés avant la comparaison exacte avec le projet initial.
      expect(migrated.scenes.pop()).toEqual(probe);
      migrated.campaigns!.pop();
      if (!again.campaigns) delete migrated.campaigns;
      migrated.format = previousFormat;
      expect(digest(migrated)).toBe(old);
      expect(digest(again)).toBe(old);
      const w = again.worlds[0];
      if (env.PLAY && w?.society.generations && !w.pending && !w.play) {
        const first = eligibleLives(w)[0];
        if (first) {
          const original = lifeBook(again, 0, { who: first.who }),
            game = env.HERITAGE
              ? inheritanceBook(original, original.worlds[0].path)
              : original,
            path = game.worlds[0];
          const go = voyage(game, path, 365, false, 48);
          while (!go().done) {}
          const after = unpackBook(packBook(game)).worlds[0];
          expect(after.tick > w.tick || !!after.pending).toBe(true);
          expect(person(after).who).toBe(first.who);
          expect(digest(after.log.slice(0, w.log.length))).toBe(digest(w.log));
          expect(digest(again)).toBe(old);
          console.log(
            "Incarnation sur copie",
            w.tick,
            after.tick,
            !!after.pending,
          );
        }
      }
      if (w?.pending) {
        expect(w.pending).toEqual(b.worlds[0].pending);
        const t = w.tick;
        decide(again, w, true);
        expect(w.tick).toBe(t + 1);
        expect(unpackBook(packBook(again)).worlds[0].tick).toBe(w.tick);
        console.log("Décision en attente reprise sur copie", w.tick);
      } else if (w) {
        const before = w.tick;
        const prefix = w.log.length,
          journal = digest(w.log);
        if (!w.dynasty && w.society.generations) {
          expect(enable(again, w)).toBe(true);
          expect(w.mode).toBe("B");
          expect(again.format).toBe(Math.max(17, previousFormat));
          expect(w.dynasty?.since).toBe(before);
        }
        if (
          w.dynasty &&
          w.dynasty.court === undefined &&
          w.society.generations
        ) {
          expect(openCourt(again, w)).toBe(true);
          expect(w.dynasty.court).toBe(before);
          expect(again.format).toBe(Math.max(18, previousFormat));
          expect(w.mode).toBe("B");
        }
        if (w.tick === before && w.end === b.worlds[0].end)
          w.end = shift(w.clock, w.end, 365);
        const run = voyage(again, w, 365, false, 120);
        while (!run().done) {}
        expect(w.tick > before || !!w.pending).toBe(true);
        console.log(
          "Reprise en cours",
          w.tick - before,
          "arbitrage",
          !!w.pending,
        );
        const returned = unpackBook(packBook(again));
        expect(returned.worlds[0].tick).toBe(w.tick);
        expect(digest(returned.worlds[0].log.slice(0, prefix))).toBe(journal);
        expect(returned.worlds[0].pending).toEqual(w.pending);
        expect(returned.worlds[0].dynasty).toEqual(w.dynasty);
        const copy = returned.worlds[0];
        if (copy.pending) decide(returned, copy, true);
        expect(copy.tick).toBeGreaterThan(before);
        console.log("Reprise après arbitrage", copy.tick - before);
        expect(digest(copy.log.slice(0, prefix))).toBe(journal);
      }
    },
    300000,
  );
}
