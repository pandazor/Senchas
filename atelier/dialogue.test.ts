import { test, expect } from "vitest";
import { reply } from "./agents";
import { sample } from "./example";
test("Le secrétaire répond sans scène aux questions générales puis aux pluriels", () => {
  const b = sample(),
    s = b.cards[0];
  expect(reply(b, s, undefined, "Qu’est-ce que tu sais ?").answer).toMatch(
    /huit caisses/,
  );
  expect(reply(b, s, undefined, "Parle-moi des bordereaux").answer).toContain(
    "authentiques",
  );
  expect(
    reply(b, s, undefined, "Tu peux me dire ce que tu sais sur les reçus ?")
      .answer,
  ).toContain("authentiques");
});
test("Le témoin explique le risque et chaque choix a sa suite écrite", () => {
  const b = sample(),
    s = b.scenes.find((s) => s.id === "keeper")!;
  expect(s.lines.map((l) => l.line).join(" ")).toMatch(/matricule/);
  expect(s.choices.every((c) => c.lines.length)).toBe(true);
});
import {
  bookSchema,
  paragraphs,
  gameScene,
  learn,
  canSpeak,
  visibleFact,
} from "./model";
import { addWitness, canAddWitness } from "./witness";
import { recommend, reaction } from "./agents";
test("Un secret n’est pas cité, y compris par une réponse écrite ou une relance", () => {
  const b = sample(),
    c = b.cards[0],
    p = paragraphs(b)[0];
  p.secret = true;
  expect(reply(b, c, undefined, "manifeste").answer).not.toContain(
    "authentiques",
  );
  expect(reply(b, c, undefined, "et ta source ?", p.id).answer).not.toContain(
    "manifeste",
  );
  expect(reply(b, c, undefined, "manifeste", undefined, true).answer).toContain(
    "authentiques",
  );
  expect(visibleFact(p, c.id)).toContain("huit caisses");
  p.known[0].share = "Garder le silence";
  expect(
    reply(b, c, undefined, "manifeste", undefined, true).answer,
  ).not.toContain("authentiques");
});
test("La rumeur du quai ne révèle pas le registre. La preuve reste dans la simulation.", () => {
  const b = sample(),
    c = b.cards[0],
    s = b.scenes.find((n) => n.id === "keeper")!,
    choice = s.choices.find((n) => n.id === "listen")!;
  const fact = choice.learn[0].fact;
  const heard = reply(b, c, undefined, "des rumeurs ?", undefined, true);
  expect(heard.answer).toContain("On raconte");
  expect(heard.answer).not.toContain("dernière ligne");
  expect(
    reply(b, c, undefined, "ta source ?", heard.memory, true).answer,
  ).toContain("quai");
  const after = learn(b, choice.learn);
  expect(canSpeak(after, choice.lines[2])).toBe(false);
  expect(canSpeak(after, choice.lines[2], true)).toBe(true);
  expect(canSpeak(b, choice.lines[2], true)).toBe(false);
  const again = learn(after, [
    { ...choice.learn[0], level: "Rumeur", version: "faux" },
  ]);
  expect(
    visibleFact(
      paragraphs(again).find((p) => p.id === fact)!,
      c.id,
    ),
  ).toContain("dernière ligne");
  expect(gameScene(s).choices[1]).not.toHaveProperty("learn");
});
test("Les préférences désactivées et les tics désactivés ne transparaissent pas", () => {
  const b = sample(),
    c = b.cards[0],
    s = b.scenes[0];
  Object.assign(c.identity, {
    likes: "le café",
    tic: "Santé !",
    style: "Pirate alcoolique",
    temperament: "Tsundere",
  });
  expect(reply(b, c, undefined, "Qu’aimes-tu ?").answer).not.toMatch(
    /café|Santé/,
  );
  c.identity.tastes = c.identity.ticOn = true;
  c.identity.chance = 100;
  c.identity.pronoun = "Tutoiement";
  expect(reply(b, c, undefined, "Qu’aimes-tu ?").answer).toContain(
    "le café. Santé !",
  );
  const pick = recommend(c, s, ["pirate"], 0);
  expect(pick.id).toBe("tip");
  expect(reaction(c, s.choices[0], pick)).toMatch(/Pose ton verre.*Santé/);
});
test("La copie de l’ancien projet peut recevoir le témoin sans perdre ses modifications", () => {
  const b = sample();
  const s = b.scenes.find((n) => n.id === "keeper")!;
  s.lines = [];
  s.choices.forEach((c) => {
    c.lines = [];
    c.learn = [];
  });
  b.cards[0].traits.Pragmatisme = 4;
  b.cards[0].answers[0].keys = "mon déclencheur";
  const json = JSON.parse(
    JSON.stringify(b, (k, v) =>
      ["learn", "identity"].includes(k) ? undefined : v,
    ),
  );
  json.format = 1;
  const copy = bookSchema.parse(json),
    keeper = copy.scenes.find((n) => n.id === "keeper")!;
  expect(copy.format).toBe(14);
  expect(canAddWitness(copy, keeper)).toBe(true);
  addWitness(copy);
  addWitness(copy);
  expect(keeper.lines).toHaveLength(5);
  expect(copy.cards[0].traits.Pragmatisme).toBe(4);
  expect(copy.cards[0].answers[0].keys).toBe("mon déclencheur");
  expect(bookSchema.parse(copy)).toEqual(copy);
});
