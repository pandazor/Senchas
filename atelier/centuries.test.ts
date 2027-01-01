import { it, expect } from "vitest";
import { memoirsDemo } from "./memoirs";
import { advance } from "./world";
import { chronicle, milestones, millennial } from "./centuries";
import { snapshot } from "./society";
it("retrouve le journal 0.17 de Dûr après reprise sans persister d’index", () => {
  const b = memoirsDemo(),
    w = b.worlds[0];
  w.end = w.start + 365000 - 1;
  w.mode = w.plots.creation = w.saga.director = "C";
  advance(b, w, 18250);
  expect(w.log).toHaveLength(1206);
  const saved = JSON.stringify(b);
  const copy = JSON.parse(saved);
  const c = chronicle(w);
  expect(c.byDate.size).toBeGreaterThan(0);
  expect(JSON.stringify(b)).toBe(saved);
  advance(copy, copy.worlds[0], 18250);
  expect(copy.worlds[0].log).toHaveLength(2228);
  expect(snapshot(copy.worlds[0]).lives.length).toBeGreaterThan(
    snapshot(w).lives.length,
  );
}, 20000);
it("trois politiques d’un même univers et arbitrage par défaut", () => {
  const b = millennial(),
    w = b.worlds[0];
  expect(w.mode).toBe("B");
  expect(w.end - w.start + 1).toBe(365000);
  expect(milestones).toHaveLength(3);
});
