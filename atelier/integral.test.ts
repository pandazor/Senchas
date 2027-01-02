import { it, expect } from "vitest";
import { compileExchange } from "./cortex";
import { prepare, requestFor, initialConnection } from "./inference";
import { splitText } from "./cortexReader";
import * as r from "./integral";
it("une preuve d'auteur ne raconte pas le secret à un témoin partiel", () => {
  const { book } = compileExchange({
    calendrier: "Chapitre",
    personnages: [{ id: "n", nom: "Nils" }],
    savoirs: [
      {
        titre: "clé",
        texte: "clé de cuivre",
        date: 1,
        source: "Chapitre 1",
        passage: "clé de cuivre",
        lecteurs: [
          {
            qui: "n",
            niveau: "En partie",
            appris: 1,
            version: "un objet",
            parole: "Libre",
          },
        ],
      },
    ],
  });
  const s = {
    book: book!,
    c: book!.cards[0],
    question: "Ta source ?",
    frame: { at: 1 },
    conditions: [],
    history: [],
    trusted: false,
    emotion: "" as const,
  };
  const d = JSON.stringify(
    requestFor(s, prepare(s), initialConnection, "Immersion"),
  );
  expect(d).toContain("un objet");
  expect(d).not.toContain("cuivre");
});
it("lecture intégrale, identités et savoir daté en une passe", () => {
  const chunk = splitText("Chapitre 1\nLou dite la Pie a reçu la clé.")[0];
  const data = r.collect(
    {},
    chunk,
    JSON.stringify({
      personnes: [["Lou", "batelière", "la Pie", "directe"]],
      faits: [["Lou a reçu la clé", "Lou", "secret", "reçu la clé"]],
    }),
  );
  expect(data.personnages).toHaveLength(1);
  expect(data.savoirs?.[0].lecteurs[0].parole).toBe("Garder le silence");
  expect(compileExchange(data).errors).toEqual([]);
  expect(r.readingRequest(data, chunk).messages[1].content).toContain("la Pie");
});
it("suspend un rapprochement ambigu et respecte la date de première apparition", () => {
  const c = splitText(
    "Chapitre 1\nLou\nChapitre 2\nNils dit le Chat voit Lou.",
  )[1];
  const d = r.collect(
    { personnages: [{ id: "p1", nom: "Lou", alias: ["le Chat"] }] },
    c,
    JSON.stringify({ personnes: [["Nils", "pilote", "le Chat", "calme"]] }),
  );
  expect(d.alertes?.length).toBeGreaterThan(0);
  expect(d.personnages?.[1].etapes?.[0].date).toBe(2);
});
it("marque un chapitre sans preuves et bloque une citation étrangère", () => {
  const c = splitText("Chapitre 1\nNils attend.")[0];
  expect(() => r.collect({}, c, '{"faits":[]}')).toThrow();
  const d = r.collect(
    {},
    c,
    '{"personnes":[["Nils"]],"faits":[["il attend","Nils","public","citation absente"]]}',
  );
  expect(d.evenements?.[0].publication).toBeUndefined();
  expect(d.alertes?.length).toBeGreaterThan(0);
});
it("découpage corrigible et reprise avant la passe suivante", async () => {
  const { draftSchema, startDraft } = await import("./cortexReader");
  const d = draftSchema.parse({
    ...startDraft(),
    integral: true,
    elapsed: 102,
    raw: "Chapitre 1\nUne nuit.\nChapitre 2\nLe jour.",
    index: 1,
  });
  expect(d).toMatchObject({ mode: "B", integral: true, index: 1 });
  expect(r.outline(d.raw).map((c) => c.title)).toEqual([
    "Chapitre 1",
    "Chapitre 2",
  ]);
});
it("masque la suite dans le salon, garde les extraits côté auteur et restaure le dialogue", async () => {
  const { readingBook, readerView } = await import("./salon");
  const { packBook, unpackBook } = await import("./portable");
  const chunks = splitText(
    "Chapitre 1\nLou voit partir le bateau.\nChapitre 2\nMalo cache la carte.",
  );
  const data = r.collect(
    r.collect(
      { calendrier: "Chapitre" },
      chunks[0],
      JSON.stringify({
        personnes: [["Lou", "pilote"]],
        faits: [["Le bateau part", "Lou", "connu", "partir le bateau"]],
      }),
    ),
    chunks[1],
    JSON.stringify({
      personnes: [["Malo", "roi"]],
      faits: [["Malo cache la carte", "Malo", "secret", "cache la carte"]],
    }),
  );
  const b = readingBook(
    compileExchange(data).book!,
    data,
    chunks.map((c) => c.title),
  );
  const a = readerView(b, 1);
  expect(a.cards.map((c) => c.name)).toEqual(["Lou"]);
  expect(JSON.stringify(a)).not.toContain("Malo");
  expect(b.reading?.chapters).toHaveLength(2);
  expect(unpackBook(packBook(b))).toMatchObject({
    format: 22,
    reading: { chapters: ["Chapitre 1", "Chapitre 2"] },
  });
});
it("documenter à la bonne date, masquer les secrets, rechercher hors sujet et reprendre un fil", async () => {
  const { readingBook, readerView, forChat, makeTable } =
    await import("./salon");
  const data = r.collect(
    { calendrier: "Chapitre" },
    splitText(
      "Chapitre 1\nLou et Malo entendent trois coups. Lou cache la clé.",
    )[0],
    JSON.stringify({
      personnes: [
        ["Lou", "pilote"],
        ["Malo", "matelot"],
      ],
      faits: [
        ["Trois coups ferment le chenal", "Lou|Malo", "connu", "trois coups"],
        ["Lou cache la clé", "Lou", "secret", "cache la clé"],
      ],
    }),
  );
  const b = readingBook(compileExchange(data).book!, data, ["La clé"]);
  const who = b.cards[0].id;
  const view = readerView(b, 1);
  const thread = {
    id: "t",
    who,
    freedom: "Interprétation" as const,
    at: 1,
    as: "Lecteur",
    trusted: false,
    lines: [{ question: "Bonjour", answer: "Salut", evidence: [] }],
  };
  const req = forChat(view, thread, "La cloche ?", initialConnection);
  expect(JSON.stringify(req.payload)).toContain("Salut");
  expect(JSON.stringify(req.payload)).toContain("chenal");
  expect(JSON.stringify(req.payload)).not.toContain("clé");
  const t = makeTable(
    view,
    1,
    thread.freedom,
    view.cards.map((c) => c.id),
    "Le port",
    "La nuit",
  );
  expect(t.seats.length).toBe(2);
  expect(t.frame?.at).toBe(1);
  b.reading!.threads.push(thread);
  expect(unpack(b).reading?.threads[0].lines[0].answer).toBe("Salut");
});
import { packBook as pack, unpackBook as open } from "./portable";
const unpack = (b: Parameters<typeof pack>[0]) => open(pack(b));
it("signale une preuve réelle mais sans rapport et préserve le doute", () => {
  const d = r.collect(
    {},
    splitText("Chapitre 1\nLou se tait.")[0],
    JSON.stringify({
      personnes: [["Lou"]],
      faits: [
        ["Les navires partiront demain", "Lou", "public", "Lou se tait."],
      ],
    }),
  );
  expect(d.savoirs?.[0].confiance).toBe("Hypothèse");
  expect(d.savoirs?.[0].secret).toBe(true);
});
it("masque aussi les preuves jointes aux anciens imports de savoirs partiels", async () => {
  const { cite } = await import("./model");
  const { book } = compileExchange({
    personnages: [{ id: "p", nom: "Nils" }],
    savoirs: [
      {
        titre: "Mystère",
        texte: "la clé",
        lecteurs: [
          { qui: "p", niveau: "En partie", version: "un objet", appris: 1 },
        ],
      },
    ],
  });
  const k = book!.parts[0].chapters[0].paragraphs[0].known[0];
  k.source = "Confirmé · Chapitre 1 · la clé de cuivre";
  expect(cite(k)).not.toContain("cuivre");
});
it("le banc d’essai pénalise les inventions et divulgations", () => {
  expect(
    r.scoreReading({
      personnages: [
        { id: "1", nom: "Nils" },
        { id: "2", nom: "Lou" },
        { id: "3", nom: "Faux" },
      ],
      savoirs: [{ titre: "a", texte: "clé", secret: false, lecteurs: [] }],
    }).risks.length,
  ).toBeGreaterThan(0);
});
it("regroupe les noms confirmés avec les références correspondantes", () => {
  const d = r.reconcile(
    {
      personnages: [
        { id: "x", nom: "Le Merle" },
        { id: "y", nom: "Jonas" },
      ],
      souvenirs: [{ qui: "x", date: 2, texte: "le phare" }],
      relations: [{ de: "x", vers: "y", nature: "double" }],
    },
    "x",
    "y",
  );
  expect(d.personnages).toHaveLength(1);
  expect(d.souvenirs?.[0].qui).toBe("y");
  expect(d.relations).toHaveLength(0);
});
it("une source masquée reste absente du fil même si le fait répond à la question", async () => {
  const { readingBook, readerView, forChat } = await import("./salon");
  const { paragraphs } = await import("./model");
  const d = r.collect(
    { calendrier: "Chapitre" },
    { number: 1, title: "Port", text: "Lou observe la cloche." },
    JSON.stringify({
      personnes: [["Lou"]],
      faits: [["Lou observe la cloche", "Lou", "connu", "la cloche"]],
    }),
  );
  const b = readingBook(compileExchange(d).book!, d, ["Port"]);
  const k = paragraphs(b)[0].known[0];
  k.hideSource = true;
  k.source = "source privée";
  const t = {
    id: "question",
    who: b.cards[0].id,
    at: 1,
    freedom: "Interprétation" as const,
    as: "Lecteur",
    trusted: false,
    lines: [],
  };
  const { payload } = forChat(
    readerView(b, 1),
    t,
    "La cloche ?",
    initialConnection,
  );
  expect(JSON.stringify(payload)).not.toContain("source privée");
});
it("une seconde lecture du même fait ne duplique pas les souvenirs ni les événements", () => {
  const c = { number: 1, title: "Port", text: "Lou observe la cloche." };
  const raw = JSON.stringify({
    personnes: [["Lou"]],
    faits: [["Lou observe la cloche", "Lou", "connu", "la cloche"]],
  });
  const d = r.collect(r.collect({}, c, raw), c, raw);
  expect(d.savoirs).toHaveLength(1);
  expect(d.souvenirs).toHaveLength(1);
  expect(d.evenements).toHaveLength(1);
});
it("une annonce publique vérifiée est consultable en documentaire sans témoin nommé", async () => {
  const { readingBook, readerView, forChat } = await import("./salon");
  const c = {
    number: 1,
    title: "Port",
    text: "Lou écoute. Le chenal est fermé.",
  };
  const raw = JSON.stringify({
    personnes: [["Lou"]],
    faits: [["Le chenal est fermé", "", "public", "Le chenal est fermé"]],
  });
  const d = r.collect({ calendrier: "Chapitre" }, c, raw);
  const b = readingBook(compileExchange(d).book!, d, ["Port"]);
  const t = {
    id: "x",
    who: b.cards[0].id,
    at: 1,
    freedom: "Documentaire" as const,
    as: "Lecteur",
    trusted: false,
    lines: [],
  };
  expect(
    forChat(readerView(b, 1), t, "Le chenal ?", initialConnection).documents[0]
      ?.text,
  ).toBe("Le chenal est fermé");
});
