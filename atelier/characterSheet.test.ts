import { test, expect } from "vitest";
import { receiptDemo } from "./Studio";
import { id, newCard, blank } from "./model";
import { createChange } from "./evolution";
import { characterSheet, renderSheet } from "./characterSheet";

test("Dagna peut donner sa version au jour 4 et lire le manifeste au jour 7", () => {
  const b = receiptDemo(),
    c = b.cards[0],
    saved = structuredClone(b);
  const early = characterSheet(b, c, { at: 4 });
  const md = renderSheet(early, "md");
  expect(md).toContain("# Dagna");
  expect(md).toContain("Jour 4");
  expect(md).toContain("Responsable du dispensaire");
  expect(md).toContain("sept caisses");
  expect(md).not.toMatch(/huit caisses|réserve de deux jours|garde de nuit/);
  const later = JSON.parse(
    renderSheet(characterSheet(b, c, { at: 7 }), "json"),
  );
  expect(later.personnage).toBe("Dagna");
  expect(JSON.stringify(later)).toContain("huit caisses");
  expect(b).toEqual(saved);
});

test("l’export limite le lore à la parole spontanée et garde les incertitudes", () => {
  const b = blank("CACHÉ"),
    c = newCard("Témoin");
  b.cards.push(c);
  const part = {
    id: id(),
    title: "CACHÉ",
    chapters: [
      {
        id: id(),
        title: "CACHÉ",
        paragraphs: [
          ...(["Rumeur", "Soupçonne", "En partie", "Totalement"] as const).map(
            (level, i) => ({
              id: id(),
              title: "CACHÉ",
              text: "CACHÉ",
              known: [
                {
                  who: c.id,
                  level,
                  version: "Rapport " + i,
                  source: "CACHÉ",
                  hideSource: true,
                  stance: i === 3 ? ("Ment" as const) : ("Sincère" as const),
                  story: "Déclaration préparée",
                },
              ],
            }),
          ),
          ...(
            [
              "Sur demande",
              "Confident seulement",
              "Sous condition",
              "Garder le silence",
              "Libre",
              "Par défaut",
            ] as const
          ).map((share, i) => ({
            id: id(),
            title: "CACHÉ",
            text: "CACHÉ",
            secret: i === 4,
            known: [
              {
                who: c.id,
                level: "Totalement" as const,
                share,
                version: "",
                learned: i === 5 ? 9 : 0,
              },
            ],
          })),
        ],
      },
    ],
  };
  b.parts.push(part);
  for (const format of ["md", "json"] as const) {
    const text = renderSheet(characterSheet(b, c, { at: 8 }), format);
    expect(text).toContain("Rapport 0");
    expect(text).toContain("Soupçonne");
    expect(text).toContain("Rapport 2");
    expect(text).toContain("Déclaration préparée");
    expect(text).not.toContain("CACHÉ");
    expect(text).not.toContain(c.id);
  }
});

test("la sélection exclut images, notes, liens secrets, rubriques privées et propriétés masquées", () => {
  const b = blank("Projet"),
    c = newCard("Dür"),
    other = newCard("René");
  b.cards.push(c, other);
  c.image =
    c.note =
    c.story.inside =
    c.story.secret =
    c.story.restricted =
      "PRIVÉ";
  c.identity.background.Passé = "PRIVÉ";
  c.identity.background.Expertise = "Cartographe";
  c.identity.publicNotes.push("Expertise");
  c.identity.tic = "PRIVÉ";
  c.identity.disabled.push("Méfiance");
  c.fields.push(
    { id: id(), name: "Rôle", value: "PRIVÉ", hidden: true },
    { id: id(), name: "Navire", value: "La Frégate", hidden: false },
  );
  b.links.push(
    {
      id: id(),
      from: c.id,
      to: other.id,
      label: "PRIVÉ",
      note: "PRIVÉ",
      secret: true,
    },
    {
      id: id(),
      from: other.id,
      to: c.id,
      label: "Protège",
      note: "PRIVÉ",
      since: 2,
    },
  );
  c.identity.memories.push({
    id: id(),
    share: "Confident",
    text: "PRIVÉ",
    emotion: "Gêne",
  });
  const sheet = characterSheet(b, c, { at: 2 });
  expect(renderSheet(sheet, "md")).not.toMatch(/Frégate|Protège|Méfiance/);
  const full = renderSheet(
    sheet,
    "md",
    sheet.sections.map((x) => x.title),
    false,
  );
  expect(full).toContain("La Frégate");
  expect(full).toContain("René → Dür");
  expect(full).toContain("Cartographe");
  expect(full).not.toMatch(/PRIVÉ|Incarne/);
  expect(
    renderSheet(characterSheet(b, c, { at: 1 }), "md", ["Liens publics"]),
  ).not.toContain("René");
});

test("un parcours n’emprunte ni les souvenirs ni les traits d’une autre version", () => {
  const b = blank("Projet"),
    c = newCard("Alice");
  b.cards.push(c);
  b.tracks.push({
    id: "chemin",
    name: "CACHÉ",
    rows: [
      createChange(c.id, 2, "Souvenir", {
        status: "Retenu",
        share: "Public",
        text: "Gare de nuit",
      }),
      createChange(c.id, 2, "Souvenir", {
        status: "Retenu",
        share: "Privé",
        text: "CACHÉ",
      }),
      createChange(c.id, 2, "Souvenir", {
        status: "À revoir",
        share: "Public",
        text: "CACHÉ",
      }),
      createChange(c.id, 2, "Trait", {
        status: "Retenu",
        axis: "Honneur",
        delta: 2,
      }),
    ],
  });
  const show = (path: string, at: number) =>
    renderSheet(characterSheet(b, c, { path, at }), "md");
  expect(show("main", 2)).not.toContain("Gare de nuit");
  expect(show("chemin", 1)).not.toContain("Gare de nuit");
  const md = show("chemin", 2);
  expect(md).toContain("Gare de nuit");
  expect(md).toContain("Honneur 5/5");
  expect(md).not.toContain("CACHÉ");
});
