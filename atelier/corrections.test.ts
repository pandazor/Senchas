import { test, expect } from "vitest";
import { sample } from "./example";
import { bookSchema } from "./model";
import { mood, reply } from "./agents";

test("Une marque d’affection après les goûts n’est pas une répétition", () => {
  const b = sample(),
    c = b.cards[0];
  Object.assign(c.identity, {
    style: "Majordome",
    temperament: "Yandere",
    tastes: true,
    likes: "le respect",
  });
  const first = reply(b, c, undefined, "Qu’aimes-tu ?");
  expect(first.answer).toContain("le respect");
  for (const question of [
    "et si je dit que je t'aime bien ?",
    "Je vous apprécie beaucoup.",
    "Je t’adore !",
  ]) {
    const emotion = mood(question, c);
    const next = reply(b, c, undefined, question, undefined, false, {
      emotion,
      index: 1,
      previous: [first.answer],
      trusted: false,
    });
    expect(next.reason).toBe("Affection");
    expect(emotion).toBe("Gêne");
    expect(next.answer).toContain("autres");
  }
  expect(reply(b, c, undefined, "Je ne t’aime pas").reason).not.toBe(
    "Affection",
  );
});
test("La bibliothèque appartient au projet et ne remplace pas les rubriques", () => {
  const b = sample();
  const next = bookSchema.parse({
    ...b,
    examples: [{ id: "a", aspect: "Passé", text: "A vécu sur le port" }],
  });
  expect(next.examples[0].text).toBe("A vécu sur le port");
  expect(next.cards).toEqual(b.cards);
});
