import { it, expect } from "vitest";
import {
  blank,
  bookSchema,
  freshScene,
  freshChoice,
  gameScene,
  removeScene,
  nextScene,
  learn,
  canSpeak,
} from "./model";
import { packBook, unpackBook } from "./portable";
import {
  sceneDraft,
  createCampaign,
  addQuest,
  assign,
  first,
  audit,
  ending,
} from "./quests";
import { passage, beacon } from "./showcase";

function setup() {
  const b = blank("Détroit");
  const [a, d, e] = (b.scenes = ["A", "D", "E"].map((title) => ({
    ...freshScene(),
    title,
    body: "…",
  })));
  d.after = a.id;
  d.chapter = 1;
  a.choices.push(freshChoice(), freshChoice());
  a.choices[1].next = e.id;
  for (const s of b.scenes) for (const c of s.choices) c.result = "Fin";
  return { b, a, d, e };
}
it("conserve l’automatisme ancien et peut terminer malgré une suite commune", () => {
  const { b, a, d, e } = setup();
  expect(unpackBook(packBook(b))).toEqual(b);
  expect(nextScene(b, a, a.choices[2])).toBe(d);
  expect(b.format).toBe(14);
  ending(b, a.choices[2], "@end");
  const r = unpackBook(packBook(b)),
    root = r.scenes[0];
  expect(r.format).toBe(21);
  expect(root.choices.map((c) => nextScene(r, root, c)?.title)).toEqual([
    "D",
    "E",
    undefined,
  ]);
  expect(gameScene(a).choices[2]).not.toHaveProperty("end");
  ending(b, a.choices[2], e.id);
  expect(nextScene(b, a, a.choices[2])).toBe(e);
  ending(b, a.choices[2], "");
  expect(nextScene(b, a, a.choices[2])).toBe(d);
});
it("une scène ne relève que d’une quête, les entrées sont modifiables et la suppression ne redirige pas", () => {
  const { b, a, d, e } = setup();
  const campaign = createCampaign(b, a);
  const q = addQuest(campaign, e);
  assign(b, d.id, q.id);
  first(q.scenes, d.id);
  expect(q.scenes).toEqual([d.id, e.id]);
  expect(unpackBook(packBook(b))).toEqual(b);
  campaign.quests[0].scenes.push(e.id);
  expect(bookSchema.safeParse(b).success).toBe(false);
  assign(b, e.id, q.id);
  removeScene(b, e.id);
  expect(q.scenes).toEqual([d.id]);
  expect(nextScene(b, a, a.choices[1])).toBeUndefined();
  expect(bookSchema.parse(b)).toEqual(b);
  q.scenes.push("inconnu");
  expect(bookSchema.safeParse(b).success).toBe(false);
});
it("écarte les conditions incompatibles, même cachées, et reconnaît les alternatives", () => {
  const { b, a, d, e } = setup();
  const campaign = createCampaign(b, a);
  addQuest(campaign, d);
  addQuest(campaign, e);
  a.choices[1].next = d.id;
  ending(b, a.choices[2], "@end");
  a.choices[0].set = ["gauche"];
  a.choices[1].set = ["droite"];
  const c = d.choices[0];
  c.need = [["gauche", "droite"]];
  c.hidden = true;
  c.next = e.id;
  const issues = () => audit(b, campaign).map((x) => x.kind);
  expect(issues()).toContain("condition");
  expect(issues()).toContain("unreachable");
  c.need = [["gauche"], ["droite"]];
  expect(issues()).toEqual([]);
  e.when = ["preuve"];
  expect(issues()).toContain("entry");
  e.when = [];
  e.after = e.id;
  expect(issues()).toContain("entry");
});
it("sépare boucle sans issue, cycle jouable, retour débloqué par un indice et scène isolée", () => {
  const { b, a, d, e } = setup();
  const campaign = createCampaign(b, a);
  addQuest(campaign, d);
  addQuest(campaign, e);
  d.choices[0].next = a.id;
  a.choices[1].next = d.id;
  const issues = () => audit(b, campaign).map((x) => x.kind);
  expect(issues()).toContain("loop");
  expect(issues()).toContain("unreachable");
  a.choices[1].need = [["vu"]];
  a.choices[1].next = e.id;
  d.choices[0].set = ["vu"];
  expect(issues()).toEqual([]);
  e.chapter = 2;
  e.after = a.id;
  expect(issues()).toContain("ambiguous");
  expect(audit(b, campaign, 1).map((x) => x.kind)).toContain("limit");
});
it("ne cumule pas les biens de deux branches et détecte une voie sans moyens", () => {
  const { b, a, d, e } = setup();
  const campaign = createCampaign(b, a);
  addQuest(campaign, d);
  addQuest(campaign, e);
  a.choices.forEach((c) => (c.cost = 12));
  d.choices[0].cost = 9;
  expect(
    audit(b, campaign).some((x) => x.kind === "condition" && x.scene === d.id),
  ).toBe(true);
});
it("le bac offre trois fins indépendantes", () => {
  const b = unpackBook(packBook(passage())),
    s = b.scenes[0];
  expect(s.choices.map((c) => nextScene(b, s, c))).toEqual([
    undefined,
    undefined,
    undefined,
  ]);
  expect(audit(b, b.campaigns![0])).toEqual([]);
});
it("la clef donne trois, une ou zéro quêtes, un indice et une confidence acquise uniquement en lecture", () => {
  const b = unpackBook(packBook(beacon())),
    s = b.scenes[0];
  expect(b.campaigns![0].quests).toHaveLength(5);
  expect(audit(b, b.campaigns![0])).toEqual([]);
  expect(
    s.choices.map((c) => {
      let n = nextScene(b, s, c);
      const titles = [];
      while (n && titles.length < 10) {
        titles.push(n.title);
        n = nextScene(b, n, n.choices[0]);
      }
      return titles;
    }),
  ).toEqual([
    ["Le gardien disparu", "Les registres interdits", "La lumière des noyés"],
    ["Le marchand aveugle"],
    [],
  ]);
  expect(
    b.scenes.some((s) => s.choices.some((c) => c.hidden && c.need.length)),
  ).toBe(true);
  const c = b.scenes.flatMap((x) => x.choices).find((c) => c.learn.length)!;
  const l = c.lines.find((l) => l.fact)!;
  expect(canSpeak(b, l)).toBe(false);
  expect(canSpeak(learn(b, c.learn), l)).toBe(true);
});

it("repère la mauvaise entrée même lorsque la bonne branche ouvre la même scène", () => {
  const { b, a, d, e } = setup();
  const campaign = createCampaign(b, a);
  addQuest(campaign, d);
  addQuest(campaign, e);
  d.when = ["autorisation"];
  a.choices[0].set = ["autorisation"];
  a.choices[2].label = "Forcer la porte";
  expect(
    audit(b, campaign).some(
      (issue) =>
        issue.kind === "entry" && issue.message.includes("Forcer la porte"),
    ),
  ).toBe(true);
});
it("une campagne ne redirige pas le contrôle vers l’autre", () => {
  const { b, a, d, e } = setup();
  const campaign = createCampaign(b, a);
  addQuest(campaign, d);
  const second = createCampaign(b, e, "L’autre rive");
  expect(audit(b, campaign).map((x) => x.kind)).toContain("outside");
  expect(audit(b, second)).toEqual([]);
  expect(bookSchema.safeParse({ ...b, format: 20 }).success).toBe(false);
  ending(b, e.choices[0], "@end");
  e.choices[0].next = d.id;
  expect(bookSchema.safeParse(b).success).toBe(false);
});

it("l’édition d’un choix isole le brouillon sans recopier une simulation", () => {
  const b = beacon(),
    d = sceneDraft(b),
    saved = packBook(b);
  const [s] = d.scenes;
  ending(d, s.choices[0], "@end");
  d.campaigns![0].title = "Version de travail";
  removeScene(d, d.scenes[1].id);
  expect(d.worlds).toBe(b.worlds);
  expect(b).toEqual(unpackBook(saved));
  const proof = b.scenes.flatMap((n) => n.choices).find((c) => c.learn.length)!;
  expect(learn(b, proof.learn).worlds).toBe(b.worlds);
  expect(canSpeak(b, proof.lines[0])).toBe(false);
});
