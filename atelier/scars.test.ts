import { it, expect } from "vitest";
import { millennial } from "./centuries";
import { advance, decide, branchWorld } from "./world";
import { snapshot, archiveContext, valid, citizen } from "./society";
import { packBook, unpackBook } from "./portable";
import { makeSaga, trace } from "./historyBook";
import type { World } from "./worldModel";

function setup() {
  const b = millennial(2),
    w = b.worlds[0];
  w.mode = w.saga.director = w.plots.creation = "C";
  return { b, w };
}
const marked = (w: World) => w.log.filter((e) => valid(e) && e.scars?.length);
it("lie les témoins à la guerre et garde les confidences hors du tome et des dialogues publics", () => {
  const { b, w } = setup();
  advance(b, w, 365 * 12);
  const war = w.log.find((e) => e.history?.stage === "Guerre")!;
  const entry = marked(w).find((e) =>
    e.scars!.some((t) => t.who && t.root === war.id),
  )!;
  expect(entry).toBeDefined();
  const t = entry.scars!.find((t) => t.who)!;
  t.family = "Code des archives privées";
  expect(
    archiveContext(w, entry.tick, t.who!).some((c) =>
      c.text.includes(t.voice!),
    ),
  ).toBe(false);
  const ctx = archiveContext(w, entry.tick + 1, t.who!);
  expect(ctx.some((c) => c.allowed && c.text.includes(t.voice!))).toBe(true);
  expect(
    ctx.filter((c) => c.allowed).some((c) => c.text.includes(t.family!)),
  ).toBe(false);
  expect(makeSaga(b, w, "Témoins", marked(w))).toBeGreaterThan(0);
  expect(JSON.stringify(b.manuscript.pages)).not.toContain(t.family!);
  expect(
    unpackBook(packBook(b)).worlds[0].log.find((e) => e.id === entry.id)?.scars,
  ).toEqual(entry.scars);
});
it("un veto en B annule toutes les conséquences proposées, même après rechargement", () => {
  const { b, w } = setup();
  w.mode = "B";
  for (let i = 0; i < 100 && !w.pending?.scars?.length; i++) {
    if (w.pending) decide(b, w, true);
    advance(b, w, 365 * 8 - w.tick);
  }
  expect(w.pending?.scars?.length).toBeGreaterThan(0);
  expect(w.pending?.major).toBe(true);
  const copy = unpackBook(packBook(b)),
    v = copy.worlds[0],
    before = snapshot(v);
  decide(copy, v, false);
  expect(marked(v)).toHaveLength(0);
  expect(snapshot(v).lives).toEqual(before.lives);
  expect(snapshot(v).houses).toEqual(before.houses);
});
it("les protégés restent hors des séquelles personnelles, même en C", () => {
  const { b, w } = setup();
  for (const p of w.society.lives) p.protected = true;
  advance(b, w, 365 * 18);
  expect(marked(w).length).toBeGreaterThan(0);
  const ids = w.society.lives.map((p) => p.who);
  for (const e of marked(w))
    for (const t of e.scars!) expect(ids).not.toContain(t.who);
});
it("les courants et les héritages survivent aux reprises mais jamais à un retour avant la guerre", () => {
  const { b, w } = setup();
  advance(b, w, 365 * 65);
  const copy = unpackBook(packBook(b)),
    v = copy.worlds[0];
  advance(b, w, 365 * 145 - w.tick);
  advance(copy, v, 365 * 145 - v.tick);
  const data = (z: World) =>
    marked(z).flatMap((e) =>
      e.scars!.map((t) => [e.tick, t.kind, t.title, t.voice, t.generation]),
    );
  expect(data(v)).toEqual(data(w));
  const rows = marked(w).flatMap((e) => e.scars!);
  expect(rows.some((t) => t.kind === "Courant" && t.power)).toBe(true);
  expect(rows.some((t) => t.kind === "Transmission" && t.generation)).toBe(
    true,
  );
  expect(rows.some((t) => t.kind === "Archives")).toBe(true);
  const first = marked(w)[0],
    early = branchWorld(b, w, first.tick, "Avant les combats");
  expect(marked(early)).toHaveLength(0);
  const late = marked(w).find((e) =>
    e.scars?.some((t) => t.kind === "Transmission"),
  )!;
  expect(trace(w, late.id).some((e) => e.history?.stage === "Guerre")).toBe(
    true,
  );
  const impact = marked(w)
    .flatMap((e) => e.scars!.map((t) => ({ e, t })))
    .find(({ t }) => t.who && t.honor)!;
  const who = impact.t.who!;
  expect(citizen(snapshot(w, impact.e.tick + 1), who)?.honor).toBe(
    Math.max(
      0,
      Math.min(
        5,
        citizen(snapshot(w, impact.e.tick), who)!.honor + impact.t.honor!,
      ),
    ),
  );
}, 40000);
it("la reprise d’une histoire 0.19 ne génère pas rétroactivement de destins", () => {
  const { b, w } = setup();
  w.era!.version = 1;
  delete w.era!.scars;
  const copy = unpackBook(packBook(b));
  advance(copy, copy.worlds[0], 365 * 14);
  expect(marked(copy.worlds[0])).toHaveLength(0);
  expect(copy.worlds[0].log.some((e) => e.history?.stage === "Guerre")).toBe(
    true,
  );
});
it("une saga contient la conséquence publique, sans annexer les confidences du témoin", () => {
  const { b, w } = setup();
  advance(b, w, 365 * 12);
  const entry = marked(w).find((e) => e.scars!.some((t) => t.who))!;
  const t = entry.scars!.find((t) => t.who)!;
  t.family = "TÉMOIN PRIVÉ";
  makeSaga(b, w, "Famille", [entry]);
  const scene = b.manuscript.pages.find((p) => p.origin === entry.id)!;
  expect(scene.text).toContain(t.account);
  expect(scene.text).not.toContain("TÉMOIN PRIVÉ");
});
it("désactiver les accidents de guerre et les bouleversements conserve les caractéristiques", () => {
  const { b, w } = setup();
  w.era!.scars = {
    injuries: false,
    disappearances: false,
    upheavals: false,
    fatalities: false,
  };
  advance(b, w, 365 * 12);
  for (const t of marked(w).flatMap((e) => e.scars!)) {
    expect([
      "Blessure",
      "Captivité",
      "Disparition",
      "Exil",
      "Séparation",
      "Ruine",
      "Fortune",
    ]).not.toContain(t.status);
    if (t.who) {
      expect(t.ambition || 0).toBe(0);
      expect(t.loyalty || 0).toBe(0);
      expect(t.pressure).toBe(0);
    }
  }
});
it("une conviction oriente les initiatives du témoin et un absent disparaît des rencontres", async () => {
  const { b, w } = setup();
  advance(b, w, 365 * 12);
  const { where } = await import("./world");
  const { initiativeBias } = await import("./scarMemory");
  const e = marked(w).find((e) =>
    e.scars!.some((t) => t.who && w.people.some((a) => a.who === t.who)),
  )!;
  const t = e.scars!.find(
    (k) => k.who && w.people.some((a) => a.who === k.who),
  )!;
  const id = t.who!;
  t.status = "Captivité";
  for (let tick = e.tick + 1; tick < e.tick + 12; tick++)
    expect(where(w, id, tick)).toBe("");
  expect(initiativeBias(w, id, "Protéger", false, e.tick)).toBe(0);
  t.pressure = -2;
  expect(initiativeBias(w, id, "Protéger", false, e.tick + 1)).toBeGreaterThan(
    0,
  );
  expect(initiativeBias(w, id, "Trahir", true, e.tick + 1)).toBeLessThan(0);
});
it("le tome d’une famille écarte les autres témoignages du même événement", () => {
  const { b, w } = setup();
  advance(b, w, 365 * 10);
  const entry = marked(w)[0];
  const t = entry.scars![0];
  const accidental = "DÉTAIL NON SÉLECTIONNÉ";
  const sibling = entry.scars![1];
  sibling.account = accidental;
  const copy = structuredClone(b);
  makeSaga(copy, copy.worlds[0], "Une famille", [entry], [t]);
  expect(
    copy.manuscript.pages.find((p) => p.origin === entry.id)?.text,
  ).toContain(t.account);
  expect(
    copy.manuscript.pages.find((p) => p.origin === entry.id)?.text,
  ).not.toContain(accidental);
});
it("chaque départ propose B et le climat équilibré, A demande même les actes mineurs", () => {
  for (let i = 0; i < 3; i++) {
    const w = millennial(i).worlds[0];
    expect([w.mode, w.plots.creation, w.saga.director]).toEqual([
      "B",
      "B",
      "B",
    ]);
    expect(w.era?.climate).toBe("Équilibré");
  }
  const { b, w } = setup();
  w.mode = "A";
  for (let i = 0; i < 100; i++) {
    advance(b, w, 365 * 3 - w.tick);
    if (!w.pending) break;
    if (!w.pending.major) return;
    decide(b, w, true);
  }
  throw Error("Aucun arbitrage mineur proposé");
});
it("une confidence exige la même mémoire chez tous les invités et un secret reste privé", async () => {
  const { b, w } = setup();
  advance(b, w, 365 * 12);
  const { memories } = await import("./scarMemory");
  const e = marked(w).find((e) => e.scars!.filter((t) => t.who).length > 1)!;
  const [t, sibling] = e.scars!.filter((t) => t.who);
  t.family = "Notre promesse";
  t.heritage = "Moral";
  sibling.kin = t.kin;
  const mayTell = (ids: string[]) =>
    memories(w, e.tick + 1, t.who!, new Set(), ids).some(
      (m) => m.text === t.family && m.allowed,
    );
  expect(mayTell([sibling.who!])).toBe(true);
  expect(mayTell([sibling.who!, "extérieur"])).toBe(false);
  t.heritage = "Secret";
  expect(mayTell([sibling.who!])).toBe(false);
});
