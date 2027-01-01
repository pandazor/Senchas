import { test, expect } from "vitest";
import {
  bookSchema,
  blank,
  newCard,
  removeCard,
  paragraphs,
  id,
} from "./model";
import {
  interpret,
  prepare,
  requestFor,
  initialConnection,
  type Situation,
} from "./inference";
import { contextFor, feelingsOf, newFeeling } from "./story";
import { draftMeeting, plan, remember, record } from "./round";
import { roundRequest } from "./roundAI";
function setup() {
  const b = blank("Roman"),
    a = newCard("A"),
    n = newCard("N"),
    f = newCard("Clan", "Clunk");
  b.cards.push(a, n, f);
  Object.assign(f.story, {
    public: "Place commune",
    inside: "Abri interne",
    restricted: "Serment secret",
    secret: "Vérité absolue",
    members: [{ who: a.id, start: 2, end: 6, privileged: true }],
  });
  return { b, a, n, f };
}
test("L’ancien format se charge sans enrichir le projet avec des données d’exemple", () => {
  const book = bookSchema.parse({
    format: 4,
    cards: [],
    links: [],
    scenes: [],
    parts: [],
    title: "Original",
  });
  expect(book.format).toBe(12);
  expect(book.sources).toEqual([]);
  expect(book.feelings).toEqual([]);
});
test("Appartenance datée, départ, droit de parole et auteur", () => {
  const { b, a, n, f } = setup();
  const know = (at: number, who = a) =>
    JSON.stringify(contextFor(b, who, { at }).known);
  expect(know(1)).not.toContain("Abri interne");
  expect(know(4)).toContain("Serment secret");
  expect(know(4)).not.toContain("Vérité absolue");
  expect(know(7)).toContain("Abri interne");
  f.story.since = 7;
  expect(know(8)).not.toContain("Abri interne");
  expect(know(8, n)).toContain("Place commune");
  f.story.since = 3;
  expect(
    JSON.stringify(contextFor(b, a, { at: 5 }, [n.id]).spoken),
  ).not.toContain("Serment secret");
  f.story.members.push({ who: n.id, privileged: false });
  const sent = JSON.stringify(contextFor(b, a, { at: 5 }, [n.id]).spoken);
  expect(sent).toContain("Abri interne");
  expect(sent).not.toContain("Serment secret");
});
test("La version personnelle et la date d’apprentissage priment sur la vérité d’auteur", () => {
  const { b, a, n } = setup();
  b.timeline.push({
    id: id(),
    period: 1,
    place: "",
    moment: "",
    title: "La perte",
    text: "AUTEUR SEUL",
    reveal: 2,
    witnesses: [
      {
        who: a.id,
        learned: 4,
        text: "Trois colis",
        source: "Reçu 7",
        emotion: "Gêne",
        confidence: 2,
        share: true,
      },
    ],
  });
  const s: Situation = {
    book: b,
    c: a,
    history: [],
    question: "Les colis ?",
    conditions: [],
    emotion: "",
    trusted: false,
  };
  const msg = (at: number) => {
    s.frame = { at };
    return JSON.stringify(
      requestFor(s, prepare(s), initialConnection, "Immersion"),
    );
  };
  expect(msg(3)).not.toContain("Trois colis");
  expect(msg(4)).toContain("Trois colis");
  expect(msg(5)).not.toMatch(/AUTEUR SEUL|Serment secret/);
  s.c = n;
  expect(msg(5)).not.toContain("Trois colis");
  expect(bookSchema.parse(b)).toEqual(b);
});
test("Les sentiments restent dirigés et les sources respectent les dates et les lecteurs", () => {
  const { b, a, n } = setup();
  const link = newFeeling(a.id, n.id);
  link.values.Amour = 5;
  link.values.Haine = 4;
  b.feelings.push(link);
  expect(feelingsOf(b, n.id, a.id)).toBeUndefined();
  b.sources.push({
    id: id(),
    title: "Archives",
    author: "X",
    origin: "p. 7",
    text: "Un rayon de lumière",
    at: 9,
    readers: [a.id],
    everyone: false,
    share: true,
  });
  const m = draftMeeting(b);
  m.frame = { at: 8, freedom: "Documentaire" };
  m.topic = "lumière";
  expect(plan(b, m)).toBeUndefined();
  m.frame.at = 9;
  const p = plan(b, m)!;
  expect(p.c.id).toBe(a.id);
  expect(p.text).toContain("Un rayon de lumière");
  m.frame.freedom = "Interprétation";
  const r = roundRequest(b, m, { ...p, target: n.id }, initialConnection);
  expect(JSON.stringify(r.payload)).toContain(
    '"Amour":5'.replaceAll('"', '\\"'),
  );
  expect(JSON.stringify(r.payload)).not.toContain("Abri interne");
  expect(bookSchema.parse(b)).toEqual(b);
});
test("Un souvenir retenu en séance reste dans son époque, y compris si on le rend public", () => {
  const { b, a, n } = setup();
  const m = draftMeeting(b);
  m.frame = { at: 8 };
  const event = record(b, m, {
    kind: "Incarnation",
    speaker: n.id,
    text: "Les abeilles ont disparu.",
    emotion: "Surprise",
  });
  remember(b, m, event, a.id, "Souvenir");
  remember(b, m, event, a.id, "Lore");
  a.identity.memories[0].share = "Public";
  expect(a.identity.memories[0].learned).toBe(8);
  expect(paragraphs(b)[0].known[0].learned).toBe(8);
  const s: Situation = {
    book: b,
    c: a,
    history: [],
    question: "Les abeilles ?",
    conditions: [],
    emotion: "",
    trusted: false,
    frame: { at: 6 },
  };
  expect(prepare(s).local.answer).not.toContain("abeilles");
  expect(
    JSON.stringify(requestFor(s, prepare(s), initialConnection, "Immersion")),
  ).not.toContain("disparu");
  s.frame = { at: 8 };
  expect(prepare(s).local.answer).toContain("abeilles");
});
test("Un tiers qui entre ne reçoit pas les échanges internes et les notes sont protégées", () => {
  const { b, n, f } = setup();
  const x = newCard("Pia");
  b.cards.push(x);
  f.story.members.push({ who: n.id, privileged: false });
  const m = draftMeeting(b);
  m.frame = { at: 4 };
  m.topic = "Abri";
  m.seats.find((s) => s.who === x.id)!.present = false;
  const p = plan(b, m)!;
  const first = roundRequest(b, m, p, initialConnection);
  expect(JSON.stringify(first.payload)).toContain("Abri interne");
  expect(() =>
    interpret(
      first.s,
      first.r,
      "Immersion",
      "Simulé",
      "Voilà la Vérité absolue !",
    ),
  ).toThrow();
  m.events.push(
    record(b, m, { kind: "Incarnation", speaker: n.id, text: "Abri interne" }),
  );
  m.events.push(
    record(b, m, { kind: "Entrée", speaker: x.id, text: "Arrivée" }),
  );
  const later = roundRequest(b, m, p, initialConnection);
  expect(JSON.stringify(later.payload)).not.toContain("Abri interne");
});
test("Un document hors sujet ne remplace ni la réponse ni sa provenance", () => {
  const { b, a } = setup();
  b.sources.push({
    id: id(),
    title: "Procès verbal",
    author: "X",
    origin: "p. 7",
    text: "Trois alouettes au nord.\n\nUne baleine au sud.",
    at: -2,
    readers: [a.id],
    everyone: false,
    share: true,
  });
  const s: Situation = {
    book: b,
    c: a,
    history: [],
    question: "Les baleines ?",
    conditions: [],
    emotion: "",
    trusted: false,
    frame: { at: 0, freedom: "Documentaire" },
  };
  const answer = prepare(s).local;
  expect(answer.answer).toContain("baleine");
  s.history = [answer];
  s.question = "Ta source ?";
  expect(prepare(s).local.answer).toContain("p. 7");
  expect(prepare(s).local.answer).not.toContain("alouettes");
  s.question = "Un renard ?";
  expect(prepare(s).local.answer).not.toContain("baleine");
});
test("Une fiche retirée ne laisse aucun lien, témoin, lecteur ni membre invalide", () => {
  const { b, a, n } = setup();
  b.feelings.push(newFeeling(n.id, a.id));
  b.sources.push({
    id: id(),
    title: "Lettre",
    author: "",
    origin: "",
    text: "Bonjour",
    readers: [a.id],
    everyone: false,
    share: false,
  });
  b.timeline.push({
    id: id(),
    title: "Jour",
    place: "",
    moment: "",
    period: 3,
    text: "",
    witnesses: [
      {
        who: a.id,
        learned: 3,
        text: "J’étais là.",
        source: "",
        emotion: "Calme",
        confidence: 4,
        share: true,
      },
    ],
  });
  removeCard(b, a.id);
  expect(bookSchema.parse(b)).toEqual(b);
  expect(b.feelings).toEqual([]);
  expect(b.sources[0].readers).toEqual([]);
});
