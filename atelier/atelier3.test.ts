import { test, expect } from "vitest";
import { sample } from "./example";
import { bookSchema, paragraphs, canTell, visibleFact } from "./model";
import { reply } from "./agents";
test("Une conversation distingue style et métier", () => {
  const b = sample(),
    c = b.cards[1];
  c.identity.style = "Ministre";
  expect(reply(b, c, undefined, "Qui es-tu ?").answer).not.toContain(
    "Ministre",
  );
});
test("Le format 2 est lisible sans écraser ses champs", () => {
  const b = sample();
  const next = bookSchema.parse({ ...b, format: 2 });
  expect(next.format).toBe(13);
  expect(next.cards[0].fields).toEqual(b.cards[0].fields);
  expect(bookSchema.parse(next)).toEqual(next);
});
test("Un mensonge écrit ne divulgue pas la version originale", () => {
  const b = sample(),
    p = paragraphs(b)[0];
  Object.assign(p.known[0], {
    stance: "Ment",
    story: "Il n’y a jamais eu de livraison.",
  });
  expect(canTell(p, "desk")).toBe(true);
  expect(visibleFact(p, "desk")).toContain("huit caisses");
  expect(reply(b, b.cards[0], undefined, "bordereaux").answer).toContain(
    "jamais",
  );
});

import { effective, express, mood, available } from "./agents";
import { mapView, removeCard, learn, canSpeak } from "./model";
import {
  initialConnection,
  sessionAccess,
  needsPreview,
  prepare,
  endpoint,
  requestFor,
  interpret,
  accept,
  type Situation,
} from "./inference";
import { network } from "./map";
function situation(): Situation {
  const book = sample();
  return {
    book,
    c: book.cards[1],
    question: "Que pouvez-vous dire ?",
    conditions: [],
    history: [],
    trusted: false,
    emotion: "",
  };
}
test("L’IA reçoit uniquement la version partageable, sans notes privées, secrets ou source protégée", () => {
  const s = situation(),
    p = paragraphs(s.book)[0];
  const agent = s.c.identity;
  agent.disabled = ["Ambition"];
  agent.background.Passé = "NOM INTERDIT";
  s.c.note = "NOTE AUTEUR";
  const e = p.known.find((k) => k.who === s.c.id)!;
  e.source = "SOURCE PRIVÉE";
  e.hideSource = true;
  const context = prepare(s),
    payload = JSON.stringify(
      requestFor(s, context, initialConnection, "Immersion"),
    );
  expect(payload).toContain("sept caisses");
  expect(payload).not.toMatch(
    /NOM INTERDIT|NOTE AUTEUR|SOURCE PRIVÉE|Ambition|huit caisses|registre des témoins|remorqueur|Les bordereaux/,
  );
  expect(
    reply(s.book, s.c, undefined, "Ta source ?", p.id).answer,
  ).not.toContain("PRIVÉE");
  expect(() => interpret(s, context, "Immersion", "test", p.text)).toThrow(
    /écartée/,
  );
});
test("Le mode assisté ne peut pas inventer une réponse", () => {
  const s = situation(),
    r = prepare(s);
  expect(interpret(s, r, "Assisté", "test", "1").answer).toContain("sept");
  for (const raw of ["999", "-1", "1. Je suis votre roi", "{}", "0"]) {
    const m = interpret(s, r, "Assisté", "test", raw);
    expect(m.mode).toBe("Classique");
    expect(m.answer).not.toContain("votre roi");
  }
});
test("Un personnage indifférent peut ignorer une question générale, une condition et un secret se cumulent", () => {
  const { book, c } = situation(),
    p = paragraphs(book)[0];
  const a = p.known.find((v) => v.who === c.id)!;
  a.interest = "Non concerné";
  expect(available(book, c, false)).toEqual([]);
  expect(available(book, c, false, "ces bordereaux ?")).toEqual([p]);
  a.interest = "Normal";
  a.share = "Sur demande";
  expect(available(book, c, true, "parle-moi")).toEqual([]);
  expect(available(book, c, false, "bordereaux")).toEqual([p]);
  a.share = "Sous condition";
  p.secret = true;
  a.condition = "après le serment";
  expect(canTell(p, c.id, true)).toBe(false);
  expect(canTell(p, c.id, false, true, [p.id])).toBe(false);
  expect(canTell(p, c.id, true, true, [p.id])).toBe(true);
});
test("Une croyance erronée n’autorise pas les lignes qui exigent la vérité", () => {
  const b = sample(),
    p = paragraphs(b)[0],
    k = p.known[0];
  k.stance = "Se trompe";
  k.story = "Aucune livraison.";
  expect(visibleFact(p, k.who)).toBe(k.story);
  expect(
    canSpeak(b, { id: "a", speaker: k.who, line: "secret", fact: p.id }, true),
  ).toBe(false);
  expect(canTell(p, k.who)).toBe(true);
  k.story = "";
  expect(canTell(p, k.who)).toBe(false);
  const learned = learn(b, [
    {
      fact: p.id,
      id: "b",
      level: "En partie",
      version: "",
      who: "nelo",
      stance: "Se trompe",
      story: "Le colis a disparu.",
    },
  ]);
  expect(visibleFact(paragraphs(learned)[0], "nelo")).toContain("disparu");
});
test("Patron se déclenche au désaccord et respecte la temporisation", () => {
  const { c } = situation();
  c.identity.ticOn = true;
  c.identity.rules = [
    {
      id: "tic",
      position: "Début",
      trigger: "Désaccord",
      chance: 100,
      text: "Patron…",
    },
  ];
  const turn = {
    emotion: mood("Tu as tort", c),
    index: 1,
    previous: [],
    trusted: false,
  };
  const first = express(c, "Écoutez.", turn);
  expect(first.answer).toBe("Patron… Écoutez.");
  expect(
    express(c, "Il suffit !", { ...turn, previous: [first.answer] }).tic,
  ).toBe("");
  expect(express(c, "Bonne idée.", { ...turn, emotion: "Joie" }).tic).toBe("");
  c.identity.disabled = ["Sensibilité"];
  expect(effective(c).Sensibilité).toBe(3);
  expect(c.traits.Sensibilité).toBe(5);
});
test("Une improvisation doit être validée avant d’écrire, les trois destinations restent distinctes", () => {
  const s = situation(),
    before = structuredClone(s.book);
  const result = interpret(
    s,
    prepare(s),
    "Immersion",
    "test",
    "Un jour, je reviendrai.",
  );
  expect(s.book).toEqual(before);
  for (const target of ["Souvenir", "Fiche", "Lore"] as const)
    accept(s.book, s.c.id, result.answer, "Tristesse", target);
  expect(s.c.fields.at(-1)?.value).toBe(result.answer);
  expect(s.c.identity.memories[0].share).toBe("Privé");
  expect(paragraphs(s.book).at(-1)?.secret).toBe(true);
  expect(
    JSON.stringify(requestFor(s, prepare(s), initialConnection, "Immersion")),
  ).not.toContain("reviendrai");
  s.c.identity.memories[0].share = "Confident";
  s.trusted = true;
  expect(
    JSON.stringify(requestFor(s, prepare(s), initialConnection, "Immersion")),
  ).toContain("reviendrai");
  expect(bookSchema.parse(s.book)).toEqual(s.book);
});
test("Les vues combinent rang, époque, secrets et relations sans lien orphelin", () => {
  const b = sample();
  const v = mapView.parse({ preset: "Géopolitique", period: 3, pov: "dagna" });
  const l = b.links.find((o) => o.from === "dur")!;
  Object.assign(l, { secret: true, witnesses: ["desk"], since: 3, until: 7 });
  expect(network(b, v).cards).toHaveLength(2);
  expect(network(b, v).links).toHaveLength(0);
  v.pov = "desk";
  for (const period of [1, 2, 3, 7, 8, 0]) {
    v.period = period;
    expect(network(b, v).links.length).toBe([0, 3, 7].includes(period) ? 1 : 0);
  }
  b.views.push({ name: "Mon filtre", id: "v", view: v });
  removeCard(b, "desk");
  expect(b.views).toHaveLength(0);
  expect(bookSchema.safeParse(b).success).toBe(true);
  const reduced = network(b, mapView.parse({ ranks: ["Principal"] }));
  expect(reduced.cards.some((c) => c.id === "nelo")).toBe(false);
  expect(reduced.links.some((l) => l.from === "nelo" || l.to === "nelo")).toBe(
    false,
  );
});
test("Adresses locales et distantes, pas de clé HTTP externe", () => {
  const cfg = (url: string, token = "") =>
    endpoint({ ...initialConnection, url, token });
  expect(cfg("http://127.0.0.1:1234/v1/", "local").loopback).toBe(true);
  expect(cfg("http://192.168.1.30:1234/v1").lan).toBe(true);
  expect(cfg("https://exemple.test/v1", "cle").encrypted).toBe(true);
  expect(() => cfg("http://192.168.1.30:1234/v1", "cle")).toThrow();
  for (const url of [
    "https://nom:cle@exemple.test",
    "http://exemple.test/v1",
    "file:///tmp",
    "https://exemple.test/v1?cle=1",
  ])
    expect(() => cfg(url)).toThrow();
});

test("Seule l’adresse privée et le modèle autorisés dispensent de l’aperçu pendant la séance", () => {
  const local = {
    ...initialConnection,
    model: "modèle",
    url: "http://192.168.1.35:1234/v1/",
  };
  const allowed = sessionAccess(local, true);
  expect(needsPreview(local)).toBe(true);
  expect(needsPreview(allowed)).toBe(false);
  expect(needsPreview(sessionAccess(allowed, false))).toBe(true);
  expect(needsPreview({ ...allowed, model: "autre" })).toBe(true);
  expect(needsPreview(sessionAccess({ ...local, model: "  " }, true))).toBe(
    true,
  );
  for (const url of [
    "https://192.168.1.35:1234/v1",
    "http://192.168.1.35:1234/v2",
    "http://192.168.1.35:1235/v1",
    "http://192.168.1.36:1234/v1",
    "https://api.example.org/v1",
  ])
    expect(needsPreview({ ...allowed, url })).toBe(true);
  for (const ip of ["10.1.2.3", "172.16.0.5", "172.31.0.5", "192.168.0.1"])
    expect(
      needsPreview(
        sessionAccess({ ...local, url: "https://" + ip + "/v1" }, true),
      ),
    ).toBe(false);
  for (const host of [
    "172.15.0.5",
    "172.32.0.5",
    "192.169.0.1",
    "192.168.0.1.example.org",
    "api.example.org",
  ])
    expect(
      needsPreview(
        sessionAccess(
          { ...local, url: "https://" + host + "/v1", preview: false },
          true,
        ),
      ),
    ).toBe(true);
  expect(needsPreview(initialConnection)).toBe(true);
  expect(needsPreview({ ...initialConnection, preview: false })).toBe(false);
});
test("Un extrait assisté ne revient pas en boucle et le modèle peut s’abstenir", () => {
  const s = situation();
  const ask = (text: string, result: string) => {
    s.question = text;
    return interpret(s, prepare(s), "Assisté", "test", result);
  };
  s.c.identity.style = "Majordome";
  s.history.push(ask("Combien de caisses ?", "1"));
  expect(ask("Et maintenant, que faire ?", "1").answer).not.toContain(
    "sept caisses",
  );
  expect(ask("Répète, s’il te plaît.", "1").answer).toContain("sept caisses");
  expect(ask("Qui a volé les caisses ?", "0").answer).not.toContain(
    "sept caisses",
  );
  expect(ask("Ta source ?", "1").answer).toContain("source");
});
