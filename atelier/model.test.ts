import { test, expect } from "vitest";
import labels from "../examples/galaxtrein/conditions.json";
import catalogue from "../examples/galaxtrein/intrigues.json";
import { sample } from "./example";
import { gate, gates } from "./gates";
import {
  bookSchema,
  gameScene,
  problems,
  usable,
  removeCard,
  removeScene,
  paragraphs,
  visibleFact,
  canSpeak,
  nextScene,
} from "./model";
import { recommend, reply } from "./agents";

test("Les 24 scènes embarquées conservent leurs champs et leurs identifiants", () => {
  const b = sample();
  expect(bookSchema.parse(JSON.parse(JSON.stringify(b)))).toEqual(b);
  expect(catalogue).toHaveLength(24);
  expect(b.scenes.slice(1).map(gameScene)).toMatchObject(catalogue);
  const s = gameScene(b.scenes[0]);
  expect(s).not.toHaveProperty("notes");
  expect(s.choices[0]).not.toHaveProperty("later");
  expect(nextScene(b, b.scenes[1], b.scenes[1].choices[0])?.id).toBe("stamp");
});
test("Le dictionnaire de conditions correspond au catalogue de démonstration", () => {
  expect(labels).toEqual(gates);
  expect(gate("promesse personnelle")).toBe("promesse personnelle");
});
test("Priorité et alternatives de La huitième caisse", () => {
  const s = sample().scenes[0];
  expect(problems(s, Object.keys(gates))).toEqual([]);
  expect(problems({ ...s, priority: 0 }, Object.keys(gates))).toHaveLength(1);
  const [free, cost, secret] = s.choices;
  expect(usable(free, [], 0)).toBe(true);
  expect(usable(cost, [], 20)).toBe(false);
  expect(usable(cost, ["stable"], 19)).toBe(false);
  expect(usable(cost, ["stable"], 20)).toBe(true);
  expect(usable(secret, ["tip"], 0)).toBe(false);
  expect(usable(secret, ["tip", "sent"], 0)).toBe(true);
  expect(usable(secret, ["pirate"], 0)).toBe(true);
});
test("Un soupçon et un savoir partiel ne révèlent pas la vérité", () => {
  const b = sample(),
    p = paragraphs(b)[1];
  for (const k of ["desk", "broker", "dagna", "nelo"])
    expect(visibleFact(p, k)).not.toContain("blessés");
  const [desk, dagna, , broker] = b.cards;
  expect(reply(b, dagna, undefined, "remorqueur").memory).toBe("");
  expect(reply(b, broker, undefined, "remorqueur").answer).toContain(
    "indicatif",
  );
  expect(reply(b, broker, undefined, "précise", p.id).answer).not.toContain(
    "blessés",
  );
  expect(reply(b, desk, undefined, "manifeste").answer).toContain(
    "authentiques",
  );
  const line = b.scenes[0].lines[1];
  expect(canSpeak(b, line)).toBe(true);
  paragraphs(b)[0].known[0].level = "Incapable de l’imaginer";
  expect(canSpeak(b, line)).toBe(false);
  expect(reply(b, desk, undefined, "manifeste").answer).not.toContain(
    "authentiques",
  );
});
test("Les suppressions nettoient les liens et les imports cassés sont refusés", () => {
  const b = sample();
  removeCard(b, "desk");
  removeScene(b, "debt");
  expect(bookSchema.safeParse(b).success).toBe(true);
  b.links[0].from = "introuvable";
  expect(bookSchema.safeParse(b).success).toBe(false);
  b.links = [];
  b.cards[0].image = "https://invalid/image.png";
  expect(bookSchema.safeParse(b).success).toBe(false);
});

test("Les conseils tiennent compte de la personnalité et du contexte", () => {
  const b = sample(),
    s = b.scenes[0];
  const [desk, dagna, , broker] = b.cards;
  expect(recommend(dagna, s, [], 20)?.id).toBe("compare");
  expect(recommend(dagna, s, ["stable"], 20)?.id).toBe("replace");
  expect(recommend(desk, s, ["stable"], 20)?.id).toBe("compare");
  expect(recommend(broker, s, ["pirate"], 0)?.id).toBe("tip");
});
