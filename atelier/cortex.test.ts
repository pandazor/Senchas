import { it, expect } from "vitest";

import { grandSiecle, historique, compareHistory, corpus } from "./grandSiecle";
import { sources } from "./grandSiecleData";
import { compileExchange, readExchange, schema } from "./cortex";
import {
  draftSchema,
  startDraft,
  steps,
  marks,
  annotations,
  checkMarks,
  splitText,
  mergeData,
  request,
  parseReply,
} from "./cortexReader";
import { bookSchema, paragraphs, visibleFact } from "./model";
import { actorAt, asOf, contextFor } from "./story";
import { audit } from "./quests";
import { plan } from "./round";
import { packBook, unpackBook } from "./portable";

const files = import.meta.glob("../sillage-ai/**/*.{json,txt,md}", {
  eager: true,
  query: "?raw",
  import: "default",
}) as Record<string, string>;
const file = (s: string) => files["../sillage-ai/" + s];
it("Livre historique autonome, vérifié et duplicable", () => {
  const d = historique();
  const { book: b, errors, warnings } = compileExchange(d);
  expect(errors).toEqual([]);
  expect(warnings.filter((s) => s.startsWith("Parcours"))).toEqual([]);
  expect(b!.timeline).toHaveLength(179);
  expect(b!.timeline[0].at).toBe(16380905);
  expect(b!.timeline.at(-1)?.at).toBe(17231202);
  expect(d.personnages!.filter((c) => c.confiance === "Confirmé")).toHaveLength(
    42,
  );
  expect(d.organisations).toHaveLength(18);
  expect(b!.cards).toHaveLength(64);
  expect(b!.links.length).toBeGreaterThanOrEqual(100);
  expect(b!.meetings).toHaveLength(8);
  expect(b!.campaigns![0].quests).toHaveLength(3);
  expect(audit(b!, b!.campaigns![0])).toEqual([]);
  expect(Object.keys(sources).length).toBeGreaterThanOrEqual(50);
  expect(
    new Set(
      [...d.personnages!, ...d.evenements!]
        .map((e) => e.source)
        .filter((v) => v?.startsWith("https://")),
    ).size,
  ).toBeGreaterThanOrEqual(50);
  expect(compareHistory(d)).toEqual({ found: 46, total: 46, matching: 179 });
  expect(corpus()).toContain("Arrestation de Fouquet");
  expect(file("exemples/grand-siecle.md").trim()).toBe(corpus());
  const base = grandSiecle(),
    alt = grandSiecle("Uchronie");
  expect(alt.title).toContain("Uchronie");
  expect(alt.cards[0].id).not.toBe(base.cards[0].id);
  expect(alt.meetings.every((m) => m.frame?.freedom === "Uchronie")).toBe(true);
  expect(unpackBook(packBook(base))).toEqual(bookSchema.parse(base));
});
it("Les huit rencontres documentaires privilégient un texte du jour", () => {
  const b = grandSiecle("Documentaire");
  for (const m of b.meetings) {
    const line = plan(b, m);
    expect(line?.action, m.title).toBe("Citer un document");
    expect(line!.text, m.title).toContain("Synthèse de Sillage");
    expect(
      b.sources.some(
        (d) => d.at === m.frame?.at && line!.text.includes(d.text),
      ),
      m.title + " · " + line?.text,
    ).toBe(true);
  }
});
it("La Fronde, Vaux et Nantes respectent les dates de rôle et de diffusion", () => {
  const b = grandSiecle(),
    king = b.cards[0],
    fouquet = b.cards.find((c) => c.name === "Nicolas Fouquet")!;
  const role = (n: number) =>
    actorAt(king, n).fields.find((f) => f.name === "Rôle")!.value;
  expect(role(16480826)).toBe("Roi mineur");
  expect(role(16610817)).toContain("personnellement");
  expect(actorAt(fouquet, 16610905).fields[4].value).toBe("Prisonnier");
  function arrestation(c = king, at = 16610904) {
    return contextFor(b, c, { at }).known.find((x) =>
      x.text.includes("arrête le surintendant"),
    );
  }
  expect(arrestation()).toBeUndefined();
  expect(arrestation(fouquet, 16610905)).toBeTruthy();
  expect(arrestation(king, 16610905)).toBeUndefined();
  expect(arrestation(king, 16610906)).toBeTruthy();
  const rumeur = (at: number) =>
    visibleFact(
      paragraphs(asOf(b, at)).find(
        (p) => p.title === "L’arrestation à Nantes",
      )!,
      b.cards.find((c) => c.name === "Claire Lenoir")!.id,
    );
  expect(rumeur(16610904)).toBe("");
  expect(rumeur(16610906)).toMatch(/dit que/);
  expect(
    JSON.stringify(contextFor(b, king, { at: 16860101 }).spoken),
  ).not.toContain("passeur");
});
it("Le guide embarqué suit le schéma et ses exemples produisent des livres valides", () => {
  expect(JSON.parse(file("schema.json"))).toEqual(schema());
  for (const name of [
    "personnage",
    "organisation",
    "quete",
    "projet-minimal",
  ]) {
    const d = readExchange(file("exemples/" + name + ".json"));
    expect(compileExchange(d).errors).toEqual([]);
  }
  const d = annotations(file("exemples/lettre.txt"), "Test");
  expect(d.quetes?.map((q) => q.importance)).toEqual([2, 1]);
  expect(d.quetes?.[0].choix[0].suite).toBe("quai");
  expect(d.personnages).toHaveLength(2);
  expect(d.savoirs?.[0].lecteurs[0].parole).toBe("Garder le silence");
  const b = compileExchange(d).book!;
  expect(b.tracks[0].rows[0].share).toBe("Privé");
  expect(audit(b, b.campaigns![0])).toEqual([]);
  expect(
    annotations("!!! Une scène\n@choix Partir\n@conséquence Fin", "A", {
      ...marks,
      quete: "!",
    }).quetes?.[0].importance,
  ).toBe(3);
  expect(() => checkMarks({ ...marks, secret: "★★" })).toThrow();
  expect(() => annotations("★ A\n@choix Partir", "A")).toThrow();
});
it("Une proposition ne contourne ni la syntaxe, ni les secrets, ni la chronologie", () => {
  expect(() => readExchange('{"script":"X"}')).toThrow();
  const d = readExchange(file("exemples/projet-minimal.json"));
  const x = compileExchange({
    ...d,
    calendrier: "Date",
    evenements: [
      { date: 16610230, titre: "Faux", texte: "X", publication: 16610201 },
    ],
    personnages: [
      { id: "lou", nom: "Lou", naissance: 1789 },
      { id: "lou", nom: "Homonyme" },
    ],
  });
  expect(x.book).toBeNull();
  expect(x.errors.join(" ")).toMatch(/double.*inconnue|inconnue.*double/);
  expect(x.errors.join(" ")).toContain("date invalide");
  expect(x.errors.join(" ")).toContain("avant les faits");
  d.savoirs![0].lecteurs[0].niveau = "En partie";
  d.savoirs![0].lecteurs[0].appris = 0;
  d.quetes![0].choix[0].suite = "absente";
  expect(compileExchange(d).errors.join(" ")).toMatch(
    /avant les faits.*version connue.*suite inconnue/,
  );
});
it("B par défaut, neuf passes, reprise sans autorisation et contrôle des preuves", () => {
  const base = startDraft();
  expect(base.mode).toBe("B");
  expect(() => draftSchema.parse({ ...base, token: "x" })).toThrow();
  expect(steps).toHaveLength(9);
  const chunks = splitText(
    "# Début\n" + "x".repeat(9001) + "\nChapitre 2\nLou arrive.",
  );
  expect(chunks.map((x) => x.number)).toEqual([1, 1, 1, 2]);
  expect(chunks.every((x) => x.text.length <= 4500)).toBe(true);
  const end = chunks.at(-1)!;
  expect(request({}, chunks[0], 0, marks).messages[1].content).not.toContain(
    "Lou arrive",
  );
  const out = parseReply(
    JSON.stringify({
      personnages: [
        { id: "lou", nom: "Lou", passage: "autre", confiance: "Confirmé" },
      ],
    }),
    end,
    1,
  );
  expect(out.personnages?.[0].confiance).toBe("Hypothèse");
  expect(() => parseReply('{"evenements":[],"quetes":[]}', end, 0)).toThrow();
  expect(() =>
    parseReply(
      '{"savoirs":[{"titre":"A","texte":"Test","lecteurs":[{"qui":"a","appris":1,"niveau":"Totalement"}]}]}',
      end,
      5,
    ),
  ).toThrow();
  const a = mergeData(out, {
    personnages: [{ id: "lou", nom: "Lou", role: "Capitaine" }],
  });
  const b = mergeData(a, {
    personnages: [{ id: "lou", nom: "Lou", role: "Matelot" }],
  });
  expect(b.personnages).toHaveLength(1);
  expect(b.alertes?.[0].confiance).toBe("Contradictoire");
  expect(a.personnages?.[0].role).toBe("Capitaine");
});
