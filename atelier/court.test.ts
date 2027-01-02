import { it, expect } from "vitest";
import * as demo from "./crowns";
import * as actions from "./dynasty";
import { advance, decide, branchWorld } from "./world";
import { snapshot, valid } from "./society";
import { rank, ledger } from "./lineage";
import { unpackBook, packBook } from "./portable";
import { bookSchema } from "./model";
import { life } from "./societyModel";
const home = "maison-silas";
function setup() {
  const b = demo.crowns(2),
    w = b.worlds[0];
  w.society.lives.push(life("pelerin", "La pèlerine", 33));
  return { b, w };
}
it("le format 17 reste inchangé tant que la cour n'est pas activée et refuse un journal nouveau", () => {
  const { b, w } = setup();
  expect(unpackBook(packBook(b)).format).toBe(17);
  expect(actions.openCourt?.(b, w)).toBe(true);
  expect(b.format).toBe(18);
  expect(bookSchema.safeParse({ ...b, format: 17 }).success).toBe(false);
  expect(actions.openCourt(b, w)).toBe(false);
});
it("un appui secret survit à la reprise sans divulguer la candidature au public, au passé ni au camp adverse", async () => {
  const { b, w } = setup();
  expect(actions.openCourt?.(b, w)).toBe(true);
  const { petition, visibleCourt, slate } = await import("./court");
  expect(petition(b, w, home, "lyra", "pelerin", "Financer en secret")).toBe(
    true,
  );
  const copy = unpackBook(packBook(b)),
    v = copy.worlds[0];
  expect(v.pending?.private).toBe(true);
  decide(copy, v, true);
  const s = snapshot(v),
    h = s.houses.find((g) => g.id === home)!;
  expect(visibleCourt(v, home, "iris", v.tick)).toHaveLength(0);
  expect(visibleCourt(v, home, "lyra", v.tick)).toHaveLength(1);
  expect(visibleCourt(v, home, "", v.tick)).toHaveLength(0);
  expect(rank(v, s, h, "osric").some((c) => c.id === "pelerin")).toBe(false);
  expect(slate(v, s, h, "osric").some((c) => c.id === "pelerin")).toBe(true);
  const fork = branchWorld(copy, v, 0, "Avant le pari");
  expect(visibleCourt(fork, home, undefined, fork.tick)).toHaveLength(0);
});
it("un veto ne crée aucun droit, interdit les coups de force des absents, mineurs, renonçants ou personnes protégées", async () => {
  const { b, w } = setup();
  expect(actions.openCourt?.(b, w)).toBe(true);
  const { petition, slate } = await import("./court");
  expect(petition(b, w, home, "lyra", "pelerin", "Proclamer")).toBe(true);
  decide(b, w, false);
  const s = snapshot(w),
    h = s.houses.find((g) => g.id === home)!;
  expect(slate(w, s, h, "osric").some((c) => c.id === "pelerin")).toBe(false);
  expect(petition(b, w, home, "lyra", "mira", "Proclamer")).toBe(false);
  expect(petition(b, w, home, "lyra", "fantome", "Proclamer")).toBe(false);
  w.society.lives.find((p) => p.who === "pelerin")!.protected = true;
  expect(petition(b, w, home, "lyra", "pelerin", "Proclamer")).toBe(false);
  expect(
    actions.request(b, w, { home, who: "soren", kind: "Renonciation" }),
  ).toBe(true);
  decide(b, w, true);
  expect(petition(b, w, home, "lyra", "soren", "Proclamer")).toBe(false);
});
it("des soutiens rendent possible une présidence inattendue sans réécrire le testament", async () => {
  const { b, w } = setup();
  expect(actions.openCourt?.(b, w)).toBe(true);
  const { petition } = await import("./court");
  advance(b, w, 30);
  decide(b, w, true);
  for (const id of ["lyra", "soren", "iris"]) {
    expect(petition(b, w, home, id, "pelerin", "Proclamer")).toBe(true);
    decide(b, w, true);
  }
  w.mode = w.plots.creation = w.saga.director = "C";
  advance(b, w, 14 * 365);
  expect(
    w.log
      .filter(valid)
      .some(
        (e) =>
          e.dyn?.kind === "Verdict" &&
          e.dyn.home === home &&
          e.dyn.who === "pelerin",
      ),
  ).toBe(true);
  const victory = w.log.find(
    (e) =>
      valid(e) &&
      e.dyn?.kind === "Verdict" &&
      e.dyn.home === home &&
      e.dyn.who === "pelerin",
  )!;
  expect(
    snapshot(w, victory.tick + 1).houses.find((g) => g.id === home)?.leader,
  ).toBe("pelerin");
  expect(ledger(snapshot(w)).laws.get(home)?.will).toBe("iris");
});
it("B soumet les ruptures à l’auteur et C mène une crise en plusieurs actes", () => {
  const b = demo.crownWars?.(2);
  expect(b?.format).toBe(18);
  const w = b!.worlds[0];
  expect([w.mode, w.plots.creation, w.saga.director, w.era?.climate]).toEqual([
    "B",
    "B",
    "B",
    "Équilibré",
  ]);
  for (let i = 0; i < 2000 && w.tick < 365 * 14; i++) {
    advance(b!, w, 365);
    if (w.pending?.court && w.pending.major) break;
    if (w.pending) decide(b!, w, true);
  }
  expect(w.pending?.court).toBeDefined();
  decide(b!, w, true);
  w.mode = w.plots.creation = w.saga.director = "C";
  advance(b!, w, 18 * 365);
  expect(w.pending).toBeUndefined();
  const log = w.log.filter((e) => valid(e) && e.court?.home === home);
  const stages = log.map((e) => e.court?.stage);
  expect(stages).toContain("Préparatifs");
  expect(stages).toContain("Négociations");
  expect(stages).toContain("Ultimatum");
  expect(stages).toContain("Règlement");
  expect(
    unpackBook(packBook(b!)).worlds[0].log.filter((e) => e.court?.home === home)
      .length,
  ).toBeGreaterThan(3);
}, 30000);
it("un serment solide peut tenir pendant une guerre et un financement ne se paie qu'une fois", async () => {
  const { b, w } = setup();
  actions.openCourt(b, w);
  const { petition, defectionRisk } = await import("./court");
  const h = w.society.houses.find((g) => g.id === home)!;
  expect(defectionRisk?.(5, 5, 0, false, false)).toBe(0);
  expect(defectionRisk(1, 1, 5, true, true)).toBeGreaterThan(70);
  const cash = () => snapshot(w).lives.find((l) => l.who === "lyra")!.wealth;
  const before = cash();
  expect(petition(b, w, h.id, "lyra", "pelerin", "Financer en secret")).toBe(
    true,
  );
  expect(cash()).toBe(before);
  decide(b, w, true);
  expect(cash()).toBe(before - 5);
  expect(petition(b, w, h.id, "lyra", "pelerin", "Financer en secret")).toBe(
    false,
  );
  expect(cash()).toBe(before - 5);
});
it("une voix dérobée n'entre pas dans un récit public ou l'entretien d'un tiers", async () => {
  const { b, w } = setup();
  actions.openCourt(b, w);
  const { petition, publicRecord } = await import("./court");
  expect(
    petition(
      b,
      w,
      home,
      "lyra",
      "pelerin",
      "Financer en secret",
      "Ce mémoire est scellé",
    ),
  ).toBe(true);
  decide(b, w, true);
  expect(publicRecord?.(w, home, w.tick)).toEqual([]);
  expect(petition(b, w, home, "lyra", "soren", "Proclamer")).toBe(true);
  decide(b, w, true);
  expect(publicRecord(w, home, w.tick).join(" ")).toContain("Soren");
  expect(publicRecord(w, home, w.tick).join(" ")).not.toContain("pèlerine");
});
it("les trois ouvertures donnent à la cour des enjeux différents dès les premières années", () => {
  for (const [i, expected] of [
    "éducation",
    "adoption",
    "testament",
  ].entries()) {
    const b = demo.crownWars(i),
      w = b.worlds[0];
    w.mode = w.plots.creation = w.saga.director = "C";
    advance(b, w, 2 * 365);
    expect(
      w.log
        .filter((e) => valid(e) && e.court?.stage === "Préparatifs")
        .some((e) => e.court!.motive.toLowerCase().includes(expected)),
    ).toBe(true);
  }
});
it("protéger quelqu’un ne dépose pas sa candidature à son insu", async () => {
  const { b, w } = setup();
  actions.openCourt(b, w);
  const { petition, slate } = await import("./court");
  expect(petition(b, w, home, "lyra", "pelerin", "Protéger")).toBe(true);
  decide(b, w, true);
  const s = snapshot(w);
  expect(
    slate(
      w,
      s,
      s.houses.find((h) => h.id === home)!,
      "osric",
    ).some((c) => c.id === "pelerin"),
  ).toBe(false);
});
it("les refus de complot ne redéposent pas le même projet tous les ans", () => {
  const b = demo.crownWars(2),
    w = b.worlds[0];
  for (let i = 0; i < 800 && w.tick < 365 * 4; i++) {
    advance(b, w, 60);
    if (w.pending) decide(b, w, w.pending.court?.stage !== "Complot");
  }
  const refus = w.log.filter(
    (e) =>
      e.kind === "Auteur" &&
      e.court?.home === home &&
      e.court?.stage === "Complot",
  );
  expect(refus).toHaveLength(1);
  expect(
    w.log.filter(
      (e) => valid(e) && e.court?.home === home && e.court.stage === "Complot",
    ),
  ).toHaveLength(0);
}, 30000);
it("la table ronde peut évoquer une proclamation, sans reprendre les notes de l’auteur ni le pacte secret", async () => {
  const { b, w } = setup();
  actions.openCourt(b, w);
  const { archiveContext } = await import("./society"),
    { petition } = await import("./court");
  petition(
    b,
    w,
    home,
    "lyra",
    "pelerin",
    "Financer en secret",
    "Les lingots disparus",
  );
  decide(b, w, true);
  petition(b, w, home, "lyra", "soren", "Proclamer", "La vraie raison");
  decide(b, w, true);
  const text = archiveContext(w, w.tick, "lyra", ["iris"])
    .filter((x) => x.allowed)
    .map((x) => x.text)
    .join(" ");
  expect(text).toContain("Soren");
  expect(text).not.toMatch(/lingots|pèlerine|vraie raison/);
});
it("une trêve interdit de lancer une guerre de succession contre cette maison", async () => {
  const { b, w } = setup();
  actions.openCourt(b, w);
  const { canFight } = await import("./court");
  const s = snapshot(w),
    a = s.houses.find((h) => h.id === home)!,
    other = s.houses.find((h) => h.id === "maison-du-phare")!;
  expect(canFight(w, a, other)).toBe(true);
  const { event } = await import("./worldModel");
  w.log.push(
    event.parse({
      id: "accord",
      tick: 0,
      at: w.start,
      actor: a.id,
      target: other.id,
      act: "Paix",
      what: "Paix",
      why: "",
      place: "",
      score: 90,
      major: true,
      kind: "Diplomatie",
      result: "Réussite",
      history: {
        stage: "Paix",
        year: 0,
        pair: [a.id, other.id],
        motive: "Trêve",
        tension: 0,
      },
    }),
  );
  w.tick = 1;
  expect(canFight(w, a, other)).toBe(false);
});
it("une coalition peut modifier le vote après la vacance du trône", async () => {
  const { b, w } = setup();
  actions.openCourt(b, w);
  const { petition } = await import("./court");
  w.mode = w.plots.creation = w.saga.director = "C";
  for (let i = 0; i < 3650 && !ledger(snapshot(w)).disputes.has(home); i += 30)
    advance(b, w, 30);
  expect(ledger(snapshot(w)).disputes.has(home)).toBe(true);
  const { camps } = await import("./court");
  const house = snapshot(w).houses.find((h) => h.id === home)!;
  for (const id of ["lyra", "iris", "soren"]) {
    const sworn = camps(w, house, "", w.tick).some(
      (e) => e.court!.speaker === id,
    );
    expect(
      petition(
        b,
        w,
        home,
        id,
        "pelerin",
        sworn ? "Changer de camp" : "Proclamer",
      ),
    ).toBe(true);
    decide(b, w, true);
  }
  advance(b, w, 1500);
  expect(
    w.log.find((e) => e.dyn?.kind === "Verdict" && e.dyn.home === home)?.dyn
      ?.who,
  ).toBe("pelerin");
}, 20000);
it("la maison protégée ne reçoit ni candidatures ni coups, même en C", async () => {
  const b = demo.crownWars(2),
    w = b.worlds[0];
  w.society.houses.find((g) => g.id === home)!.shield = true;
  w.mode = w.plots.creation = w.saga.director = "C";
  const { petition } = await import("./court");
  expect(petition(b, w, home, "lyra", "iris", "Financer en secret")).toBe(
    false,
  );
  advance(b, w, 12 * 365);
  expect(w.log.filter((e) => e.court?.home === home)).toEqual([]);
});
it("une candidature ne peut pas faire passer une personne qui refuse d'hériter devant les héritiers légitimes", async () => {
  const { b, w } = setup();
  actions.openCourt(b, w);
  const { petition } = await import("./court");
  w.plots.protected.push("pelerin");
  expect(petition(b, w, home, "lyra", "pelerin", "Proclamer")).toBe(false);
});
it("rejouer une guerre rétablit une succession en attente sans les défections futures", async () => {
  const b = demo.crownWars(2),
    w = b.worlds[0];
  w.mode = w.plots.creation = w.saga.director = "C";
  advance(b, w, 60 * 365);
  const war = w.log.find((e) => e.court?.stage === "Guerre")!;
  expect(war).toBeDefined();
  const { candidatesFor } = await import("./court");
  const during = branchWorld(b, w, war.tick + 1, "Guerre");
  const state = snapshot(during);
  const house = state.houses.find((g) => g.id === war.court!.home)!;
  expect(new Set(candidatesFor(during, state, house))).toEqual(
    new Set([war.court!.candidate, war.court!.target]),
  );
  const before = branchWorld(b, w, war.tick, "Veille");
  expect(before.log.every((e) => e.tick < war.tick)).toBe(true);
  expect(ledger(snapshot(before)).disputes.has(war.court!.home)).toBe(true);
  expect(
    w.log.filter(
      (e) => e.court?.stage === "Campagne" && e.court.source === war.id,
    ).length,
  ).toBeGreaterThan(0);
}, 30000);
