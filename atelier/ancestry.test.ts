import { it, expect } from "vitest";
import { bookSchema } from "./model";
import { livesOfDur } from "./lifetimes";
import { advance, decide } from "./world";

it("un parcours au format 20 interrompt B sur le choix fondateur d’Iris avant la routine", () => {
  const src = livesOfDur(0);
  const b = bookSchema.parse({
    ...src,
    format: 20,
    worlds: src.worlds.map((w) => ({ ...w, heritage: { since: 0, story: 0 } })),
  });
  const w = b.worlds[0];
  advance(b, w, 90);
  expect(w.pending?.act).toBe("Le serment de la couronne");
  expect(w.tick).toBe(0);
  decide(b, w, false);
  advance(b, w, 1);
  expect(w.pending?.act).not.toBe("Le serment de la couronne");
});
