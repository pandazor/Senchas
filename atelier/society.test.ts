import { promote } from "./Generations";
import { contextFor } from "./story";
import { test, expect } from "vitest";
import { blank, newCard, bookSchema } from "./model";
import { active } from "./evolution";
import {
  createWorld,
  advance,
  decide,
  branchWorld,
  slots,
  worldTrack,
} from "./world";
import {
  activate,
  enroll,
  snapshot,
  visibleEvents,
  archiveTexts,
  age,
  visibleLinks,
} from "./society";
import { planOf, familyRules, archive, type Plan } from "./societyModel";
import { heirsDemo } from "./heirs";
function demo() {
  const b = blank("Clunks");
  b.clock = "Jour";
  const a = newCard("A"),
    n = newCard("N"),
    p = newCard("P");
  const c = newCard("Maison", "Clunk"),
    d = newCard("Maison B", "Clan");
  c.story.members = [
    { who: a.id, privileged: true },
    { who: n.id, privileged: false },
  ];
  d.story.members = [{ who: p.id, privileged: true }];
  b.cards.push(a, n, p, c, d);
  const w = createWorld(b, "Chronique", 1, 365 * 3);
  w.seed = 487;
  const h = activate(b, w, c),
    r = activate(b, w, d);
  const plan = planOf("Assurer la route", "Alliance", d.id);
  plan.budget = 100;
  h.plans.push(plan);
  return { a, n, p, b, c, d, w, h, r, plan };
}
test("Le conseil attend en B. Son veto ne crée ni alliance ni souvenir", () => {
  const { b, w, h } = demo();
  expect(h.type).toBe("Clunk");
  expect(w.mode).toBe("B");
  advance(b, w, 1);
  expect(w.pending?.affair?.votes).toHaveLength(3);
  expect(bookSchema.parse(b)).toEqual(b);
  decide(b, w, false);
  expect(snapshot(w).links.length).toBe(0);
  expect(worldTrack(b, w).rows).toHaveLength(0);
  expect(b.meetings.length).toBe(0);
});
test("Le mandat passe par un vote, un coût et un conseil jouable dans la variante", () => {
  const { b, w, c, d } = demo();
  advance(b, w, 1);
  for (const v of w.pending!.affair!.votes) v.yes = true;
  decide(b, w, true);
  const after = snapshot(w);
  expect(after.links[0]).toMatchObject({
    from: c.id,
    to: d.id,
    kind: "Alliance",
  });
  expect(b.meetings[0].events).toHaveLength(3);
  expect(active(b, { path: w.path })).not.toHaveLength(0);
  const prior = branchWorld(b, w, 0, "Avant");
  expect(snapshot(prior).links).toHaveLength(0);
  expect(bookSchema.parse(b)).toEqual(b);
});
test("Budget nul, protection et liberté de la cible ont priorité", () => {
  const { b, w, h, r, plan } = demo();
  w.mode = "C";
  r.mode = "A";
  advance(b, w, 1);
  expect(w.pending?.affair).toBeDefined();
  const before = branchWorld(b, w, 0, "Sans frais");
  before.society.houses[0].plans[0].budget = 0;
  advance(b, before, 1);
  expect(before.pending).toBeUndefined();
  expect(snapshot(before).links).toHaveLength(0);
  r.shield = true;
  delete w.pending;
  advance(b, w, 1);
  expect(w.pending).toBeUndefined();
  expect(h.plans[0].id).toBe(plan.id);
});
test("Le pouvoir officiel et le pouvoir réel se séparent, la dissidence peut rester secrète", () => {
  const { b, w, h, n, p } = demo();
  h.members[1].influence = 99;
  h.members[0].influence = 1;
  w.mode = "A";
  h.plans[0].hidden = true;
  h.plans[0].act = "Espionnage";
  h.members[1].privileged = true;
  advance(b, w, 1);
  expect(w.pending!.affair!.delegate).toBe(n.id);
  for (const v of w.pending!.affair!.votes) v.yes = true;
  decide(b, w, true);
  const s = snapshot(w);
  expect(visibleEvents(w, w.tick, "Publique", "")).toHaveLength(0);
  expect(visibleLinks(s, "Point de vue", p.id)).toHaveLength(0);
  expect(visibleLinks(s, "Point de vue", n.id)).toHaveLength(1);
});
test("Une archive ne livre jamais la vérité d’auteur, même à son chef", () => {
  const { w, h, a, n } = demo();
  h.records.push({
    ...archive("Registre"),
    public: "Version publique",
    inside: "Version interne",
    secret: "Sous scellés",
    truth: "La clé secrète",
  });
  const text = archiveTexts(w, w.tick, a.id).join(" ");
  expect(text).toContain("Sous scellés");
  expect(text).not.toContain("La clé secrète");
  expect(archiveTexts(w, w.tick, n.id).join(" ")).not.toContain("Sous scellés");
});
test("L’héritier recueille les biens, le parent protégé survit, le passé reste consultable", () => {
  const { b, w, h, a, n } = demo();
  w.mode = "C";
  w.society.generations = true;
  h.plans = [];
  h.leader = a.id;
  h.system = "Héréditaire";
  const life = w.society.lives.find((l) => l.who === a.id)!,
    child = w.society.lives.find((l) => l.who === n.id)!;
  life.wealth = 80;
  life.age = 82;
  child.age = 40;
  child.parents = [a.id];
  child.immortal = true;
  w.society.rules = [{ ...familyRules("Humain"), lifespan: 80 }];
  advance(b, w, slots(w));
  const s = snapshot(w);
  expect(s.lives.find((l) => l.who === a.id)?.died).toBeDefined();
  expect(s.lives.find((l) => l.who === n.id)?.wealth).toBeGreaterThanOrEqual(
    80,
  );
  expect(s.houses[0].leader).toBe(n.id);
  expect(snapshot(w, 0).houses[0].leader).toBe(a.id);
  expect(age(w, child, slots(w))).toBe(43);
});
test("Les Héritiers de Dûr couvrent trente ans, se rechargent et n’écrivent rien dans les autres parcours", () => {
  const b = heirsDemo(),
    w = b.worlds[0];
  expect(w.society.houses).toHaveLength(6);
  const previous = structuredClone(b.tracks.filter((t) => t.id !== w.path));
  w.mode = "C";
  advance(b, w, slots(w));
  expect(w.tick).toBe(slots(w));
  const s = snapshot(w);
  expect(s.lives.some((p) => p.born !== undefined)).toBe(true);
  expect(w.log.some((e) => e.affair?.successor)).toBe(true);
  expect(w.log.some((e) => e.affair?.votes.length)).toBe(true);
  const json = JSON.parse(JSON.stringify(b));
  expect(JSON.parse(JSON.stringify(bookSchema.parse(json)))).toEqual(json);
  expect(b.tracks.filter((t) => t.id !== w.path)).toEqual(previous);
  expect(JSON.stringify(b).length).toBeLessThan(11000000);
}, 25000);
test("Un document peut changer de mains, disparaître, puis revenir dans une version contestée", () => {
  const { b, w, h, n, a } = demo();
  const r = {
    ...archive("Livre"),
    public: "Original",
    truth: "Jamais livrée",
    personal: "Ma signature",
    keeper: a.id,
  };
  h.records.push(r);
  h.plans = ["Transmission", "Falsification", "Perte", "Redécouverte"].map(
    (act, i) => ({
      ...planOf("Suivre le registre", act as Plan["act"]),
      memo: r.id,
      other: n.id,
      version: "Copie",
      since: 1 + i * 14,
    }),
  );
  w.mode = "A";
  for (const act of [
    "Transmission",
    "Falsification",
    "Perte",
    "Redécouverte",
  ]) {
    for (let tries = 0; tries < 20; tries++) {
      advance(b, w, 90);
      if (w.pending?.act === act) break;
      decide(b, w, false);
    }
    expect(w.pending?.act).toBe(act);
    for (const v of w.pending!.affair!.votes) {
      v.yes = true;
      v.betrays = false;
    }
    decide(b, w, true);
    const texts = archiveTexts(w, w.tick, n.id);
    expect(texts).not.toContain("Jamais livrée");
    if (act === "Transmission") expect(texts).toContain("Ma signature");
    if (act === "Perte") expect(texts).toHaveLength(0);
    if (act === "Redécouverte") {
      expect(texts).toContain("Copie");
      expect(texts).not.toContain("Original");
    }
  }
  expect(archiveTexts(w, 0, n.id)).toEqual(["Original"]);
});
test("La partie adverse peut refuser un traité malgré l’accord du premier conseil", () => {
  const { b, w, p } = demo();
  advance(b, w, 1);
  const votes = w.pending!.affair!.votes;
  expect(votes.some((v) => v.who === p.id)).toBe(true);
  for (const v of votes) v.yes = v.who !== p.id;
  decide(b, w, true);
  expect(w.log[0].result).toBe("Échec");
  expect(snapshot(w).links).toHaveLength(0);
});
test("Les bilans annuels restent possibles pour plusieurs organisations sur une chronologie en années", () => {
  const b = blank("Époque");
  b.clock = "Année";
  const w = createWorld(b, "Deux ans", 100, 101);
  for (const n of ["Dûr", "Ilyr"]) {
    const c = newCard(n, "Clan");
    b.cards.push(c);
    activate(b, w, c);
  }
  w.mode = "C";
  advance(b, w, slots(w));
  for (const h of w.society.houses)
    expect(
      w.log.filter((e) => e.affair?.house === h.id && e.act === "Bilan"),
    ).toHaveLength(2);
});
test("Un refus bifurque vers un mandat de secours et reste isolé de l’autre histoire", () => {
  const { w, b, h, plan } = demo();
  const yes = planOf("Honorer le pacte"),
    no = planOf("Contacter les quais");
  yes.after = plan.id;
  no.after = plan.id;
  no.onFailure = true;
  h.plans.push(yes, no);
  w.mode = "A";
  w.people = [];
  advance(b, w, 1);
  const other = branchWorld(b, w, 0, "Si le pacte est signé");
  decide(b, w, false);
  advance(b, w, 40);
  expect(w.pending?.what).toBe(no.title);
  advance(b, other, 1);
  for (const v of other.pending!.affair!.votes) v.yes = true;
  decide(b, other, true);
  advance(b, other, 40);
  expect(other.pending?.what).toBe(yes.title);
});
test("Le même monde évolue de façon identique avec ou sans pause", () => {
  const b = heirsDemo(),
    w = b.worlds[0];
  w.mode = "C";
  const fork = structuredClone(b),
    v = fork.worlds[0];
  const facts = (k: typeof w) =>
    k.log.map((e) => [
      e.tick,
      e.act,
      e.what,
      e.result,
      e.affair?.votes.map((x) => [x.name, x.yes]),
    ]);
  advance(b, w, 1250);
  for (let i = 0; i < 10; i++) advance(fork, v, 125);
  expect(facts(v)).toEqual(facts(w));
  expect(snapshot(v).houses.map((h) => h.stock)).toEqual(
    snapshot(w).houses.map((h) => h.stock),
  );
});
test("Un héritier peut devenir agent sans apparaître dans les variantes antérieures", () => {
  const b = heirsDemo(),
    w = b.worlds[0];
  w.mode = "C";
  advance(b, w, 365 * 8);
  const child = snapshot(w).lives.find((p) => p.born !== undefined)!;
  expect(child).toBeDefined();
  promote(b, w, child.who);
  promote(b, w, child.who);
  expect(w.people.filter((a) => a.who === child.who)).toHaveLength(1);
  enroll(
    w,
    w.society.houses[0],
    b.cards.find((c) => c.id === child.who)!,
  );
  expect(snapshot(w).lives.filter((p) => p.who === child.who)).toHaveLength(1);
  const fork = branchWorld(b, w, child.born!, "Avant la naissance");
  expect(fork.people.some((a) => a.who === child.who)).toBe(false);
  expect(snapshot(fork).lives.some((x) => x.who === child.who)).toBe(false);
  expect(bookSchema.safeParse(b).success).toBe(true);
});
test("Le conseil partage seulement les versions autorisées avec le bon auditoire", () => {
  const { b, w, h, a, n, p } = demo();
  h.records.push({
    ...archive("Mémoire"),
    public: "Les remèdes",
    inside: "La cave du port",
    truth: "Traître",
    secret: "Cachette",
    personal: "Dette",
    keeper: a.id,
  });
  const scope = { path: w.path, tick: 0 };
  const inside = contextFor(b, a, scope, [n.id]);
  expect(inside.spoken.map((x) => x.text)).toContain("La cave du port");
  expect(inside.known.map((x) => x.text)).not.toContain("Traître");
  const mixed = contextFor(b, a, scope, [p.id, n.id]);
  expect(mixed.spoken.map((x) => x.text)).toEqual(["Les remèdes"]);
  expect(mixed.known.map((x) => x.text)).toContain("Cachette");
});
test("Chaque votant de Dûr porte sa propre parole au premier conseil", () => {
  const b = heirsDemo(),
    w = b.worlds[0];
  w.mode = "A";
  advance(b, w, 1);
  const lines = w.pending!.affair!.votes.map((v) => v.line);
  expect(new Set(lines).size).toBe(2);
  expect(lines.join(" ")).toContain("pansement");
});
