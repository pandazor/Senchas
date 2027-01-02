import { it, expect } from "vitest";
import { millennial } from "./centuries";
import { affairs, proposeCase } from "./feuds";
import { advance, branchWorld, decide } from "./world";
import { retained, defaults, packBook, unpackBook } from "./portable";
import { bookSchema } from "./model";
import { memories } from "./scarMemory";
import { valid } from "./society";
function mediation() {
  const b = millennial(2, undefined, true, 0),
    w = b.worlds[0];
  for (let i = 0; i < 500; i++) {
    advance(b, w, 365 * 90);
    if (w.pending?.feud?.action === "Proposition") {
      const root = w.pending.feud.root;
      decide(b, w, true);
      return { b, w, root };
    }
    if (!w.pending) break;
    decide(b, w, true);
  }
  throw Error("Proposition attendue");
}
it("une contre-offre change de camp, la signature ne vaut pas règlement", () => {
  const { b, w, root } = mediation(),
    before = w.tick;
  const offer = affairs(w).latest.get(root)!.feud!;
  expect(proposeCase(w, root, "Contre-proposer", "Monument commun")).toBe(true);
  expect(w.pending!.feud!.turn).not.toBe(offer.turn);
  decide(b, w, true);
  expect(proposeCase(w, root, "Accepter")).toBe(true);
  decide(b, w, true);
  expect(affairs(w).latest.get(root)!.feud?.closed).toBe(false);
  expect(proposeCase(w, root, "Honorer")).toBe(false);
  expect(affairs(w, before).latest.get(root)?.feud).toEqual(offer);
  const alt = branchWorld(b, w, before, "Autrement");
  expect(proposeCase(alt, root, "Refuser")).toBe(true);
  decide(b, alt, true);
  const [base, copy] = unpackBook(packBook(b)).worlds;
  expect(affairs(base).latest.get(root)?.feud?.action).toBe("Accord");
  expect(affairs(copy).latest.get(root)?.feud?.action).toBe("Refus");
}, 30000);
it("le veto, une origine invalide et les protections ne créent pas de pacte", () => {
  const { b, w, root } = mediation(),
    before = affairs(w).latest.get(root)!;
  expect(proposeCase(w, root, "Accepter")).toBe(true);
  decide(b, w, false);
  expect(affairs(w).latest.get(root)).toBe(before);
  expect(valid(w.log.at(-1)!)).toBe(false);
  const id = before.feud!.sides[0].house;
  w.society.houses.find((h) => h.id === id)!.shield = true;
  expect(proposeCase(w, root, "Accepter")).toBe(false);
  before.feud!.root = "introuvable";
  expect(bookSchema.safeParse(b).success).toBe(false);
}, 30000);
it("un témoignage ne donne ni motif caché ni conditions secrètes", () => {
  const { w, root } = mediation();
  const v = affairs(w);
  const f = v.latest.get(root)!.feud!;
  const a = f.sides[0];
  a.who = "lecteur";
  a.story = "LETTRE-A";
  f.sides[1].story = "LETTRE-B";
  const source = v.roots.get(root)!;
  if (source.history) source.history.hidden = "MOTIF-MASQUÉ";
  const story = () => JSON.stringify(memories(w, w.tick, a.who, new Set(), []));
  expect(story()).toContain("LETTRE-A");
  expect(story()).not.toContain("LETTRE-B");
  expect(story()).not.toContain("MOTIF-MASQUÉ");
  f.clauses = ["Pacte secret"];
  expect(story()).not.toContain("LETTRE-A");
}, 30000);
it("la rotation des quatre points de sécurité conserve les manuels et la série automatique", () => {
  const keep = retained(
    [
      { at: 1, manual: true },
      { at: 2, manual: false },
      ...Array.from({ length: 6 }, (_, i) => ({
        at: i + 3,
        manual: false,
        safeguard: true,
      })),
    ],
    defaults,
  );
  expect([...keep].sort()).toEqual([1, 2, 5, 6, 7, 8]);
});
