import { it, expect } from "vitest";
import { millennial } from "./centuries";
import { advance, decide, branchWorld } from "./world";
import { snapshot, valid, archiveContext } from "./society";
import { packBook, unpackBook } from "./portable";
import { politics, market, legacy, recollection } from "./horizons";
import { trace, makeSaga } from "./historyBook";
import { enableHistory } from "./horizonModel";

const auto = (i = 0) => {
  const b = millennial(i),
    w = b.worlds[0];
  w.mode = w.plots.creation = w.saga.director = "C";
  return { b, w };
};
it("conserve le moteur classique et propose une variante indépendante", () => {
  const book = millennial(0, undefined, false),
    w = book.worlds[0];
  expect(w.era).toBeUndefined();
  advance(book, w, 500);
  const copy = branchWorld(book, w, w.tick, "Essai");
  enableHistory(book, copy);
  expect(w.era).toBeUndefined();
  expect(copy.era?.climate).toBe("Équilibré");
  expect(copy.mode).toBe("B");
  expect(unpackBook(packBook(book)).worlds[0].era).toBeUndefined();
});
it("n'applique jamais une fondation refusée", () => {
  const { b, w } = auto();
  w.mode = "B";
  advance(b, w, 365);
  expect(w.pending?.affair?.mandate).toBe(w.era?.mandate);
  decide(b, w, false);
  expect(politics(w).foundation).toBeUndefined();
});
it("rejoue les crises au même jour après un export ou une bifurcation", () => {
  const { b, w } = auto(2);
  advance(b, w, 20 * 365);
  const restored = unpackBook(packBook(b)),
    v = restored.worlds[0];
  const point = w.tick;
  advance(b, w, 40 * 365);
  advance(restored, v, 40 * 365);
  const digest = (x: typeof w) =>
    x.log.map((e) => [e.tick, e.act, e.what, e.result]);
  expect(digest(v)).toEqual(digest(w));
  expect(politics(w).foundation).toBeTruthy();
  expect(market(w, snapshot(w), politics(w)).length).toBeGreaterThan(0);
  const past = branchWorld(b, w, point, "Retour");
  expect(past.log.every((e) => e.tick < point)).toBe(true);
  expect(politics(past).years.length).toBeLessThan(politics(w).years.length);
}, 30000);
it("lie les faits aux causes et protège les secrets dans le manuscrit", () => {
  const { b, w } = auto(2);
  advance(b, w, 45 * 365);
  const target = w.log
    .filter((e) => valid(e) && e.history?.stage === "Crise")
    .at(-1)!;
  expect(target).toBeDefined();
  const chain = trace(w, target.id);
  expect(chain.length).toBeGreaterThan(1);
  chain[0].private = true;
  const t = makeSaga(b, w, "Le chenal", chain);
  expect(t).toBeGreaterThan(0);
  expect(b.manuscript.pages.some((p) => p.origin === chain[0].id)).toBe(false);
  expect(unpackBook(packBook(b)).worlds[0].era?.stories.length).toBe(1);
}, 25000);

it("permet de rejeter l’ultimatum sans imposer de guerre ni de pertes", () => {
  const { b, w } = auto(2);
  w.mode = "B";
  for (let i = 0; i < 60 && !w.pending?.history?.war; i++) {
    advance(b, w, 365 * 6);
    if (w.pending && !w.pending.history?.war) decide(b, w, true);
  }
  expect(w.pending?.history?.stage).toBe("Guerre");
  const before = snapshot(w).houses.map((h) => h.population);
  decide(b, w, false);
  expect(snapshot(w).houses.map((h) => h.population)).toEqual(before);
  expect(politics(w).camps.size).toBe(0);
  expect(politics(w).pressures.size).toBe(0);
}, 15000);

it("applique les durées, la couverture économique et le point de vue du témoin", () => {
  const { b, w } = auto(2);
  w.era!.duration = "Immédiate";
  advance(b, w, 365 * 4);
  const p = politics(w),
    x = p.foundation!.history!;
  expect(legacy(p, x.year)).toBe("Fermeture");
  expect(legacy(p, x.year + 5)).toBeUndefined();
  expect(recollection(x, x.year + 12, w.era!)).toBe(0);
  const g = w.era!.supplies[0];
  expect(p.balances.get(g.id)).toBeLessThan(g.reserve);
  const m = p.years.find((e) => e.history?.stage === "Crise")!;
  const [a, c] = m.history!.pair;
  m.history!.hidden = "Note secrète de l’auteur";
  const read = (who: string, tick = w.tick) =>
    archiveContext(w, tick, who)
      .map((r) => r.text)
      .join(" ");
  expect(read(a, m.tick)).not.toContain(m.history!.versionA);
  expect(read(a, m.tick + 1)).toContain(m.history!.versionA);
  expect(read(c, m.tick + 1)).toContain(m.history!.versionB);
  expect(read(a, m.tick + 1)).not.toContain("Note secrète");
});

it("bloque une guerre armée quand un seul des deux camps accepte les armes", () => {
  const { b, w } = auto(2);
  w.era!.profiles[0].armed = false;
  w.era!.climate = "Brutal";
  advance(b, w, 365 * 12);
  expect(politics(w).years.some((e) => e.history?.front === "Militaire")).toBe(
    false,
  );
});
