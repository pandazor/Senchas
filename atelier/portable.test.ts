import { it, expect } from "vitest";
import { blank, newCard } from "./model";
import { examples } from "./showcase";
import { pressDemo } from "./durPress";
import {
  encode,
  decode,
  packBook,
  unpackBook,
  retained,
  defaults,
  filterTabs,
} from "./portable";
import {
  initialConnection,
  needsPreview,
  sessionAccess,
  routeFor,
} from "./inference";
import { archive } from "./publication";
import { unzipSync } from "fflate";

it("conserve tous les octets et les bordures de bloc dans les images et transferts natifs", () => {
  for (const size of [
    0, 1, 2, 3, 255, 256, 24575, 24576, 24577, 49150, 49151, 49152, 49153,
    98306,
  ]) {
    const binary = Uint8Array.from(
      { length: size },
      (_, i) => (i * 31 + 29) % 256,
    );
    let raw = "";
    for (let i = 0; i < binary.length; i += 512)
      raw += String.fromCharCode(...binary.subarray(i, i + 512));
    const encoded = encode(binary);
    expect(encoded === btoa(raw)).toBe(true);
    expect(decode(encoded).every((c, i) => c === binary[i])).toBe(true);
  }
});
it("conserve un projet 14 complet, notes privées, édition et images partagées", () => {
  const b = pressDemo(true);
  b.manuscript.pages[0].text = "data:image/png;base64,abcde";
  b.cards[0].image = b.cards[1].image = "data:image/png;base64,SGVsbG8=";
  const bytes = packBook(b);
  expect(
    Object.keys(unzipSync(bytes)).filter((k) => k.startsWith("images/")),
  ).toHaveLength(1);
  expect(unpackBook(bytes)).toEqual(b);
  expect(unpackBook(new TextEncoder().encode(JSON.stringify(b)))).toEqual(b);
  bytes[64] ^= 1;
  expect(() => unpackBook(bytes)).toThrow();
  expect(() =>
    unpackBook(archive({ "../a": "x", "projet.json": JSON.stringify(b) })),
  ).toThrow();
});
it("refuse un fichier tronqué, une pièce absente et un faux projet", () => {
  const b = blank("Éléonore à Dûr");
  b.cards.push(newCard("Léa", "Personnage", 0, 0));
  b.cards[0].image = "data:image/webp;base64,SGVsbG8=";
  const bytes = packBook(b);
  expect(() => unpackBook(bytes.subarray(0, -29))).toThrow();
  const parts = unzipSync(bytes);
  for (const key of Object.keys(parts))
    if (key.startsWith("images/")) delete parts[key];
  expect(() => unpackBook(archive(parts))).toThrow();
  expect(() => unpackBook(new TextEncoder().encode("{}"))).toThrow();
});
it("conserve secours, jours, semaines et mois distincts en plus des points manuels", () => {
  const now = Date.UTC(2026, 1, 1),
    day = 86400000;
  const points = Array.from({ length: 500 }, (_, i) => ({
    at: now - i * day,
    manual: false,
  }));
  const keep = retained(points, defaults);
  expect(keep.has(now)).toBe(true);
  expect(keep.has(now - 6 * day)).toBe(true);
  expect(keep.has(now - 400 * day)).toBe(false);
  expect(keep.size).toBeLessThan(30);
  expect(keep.size).toBeGreaterThan(13);
  expect(
    retained(
      points.map((p) => ({ ...p, manual: true })),
      defaults,
    ).size,
  ).toBe(500);
  expect(filterTabs("Romancier")).toContain(8);
  expect(filterTabs("Expert")).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  expect(filterTabs("Interprète")).toEqual([9, 7, 8]);
});
it("un choix de modèle par usage ne transporte pas la confiance du réseau", () => {
  const cfg = sessionAccess(
    {
      ...initialConnection,
      url: "http://192.168.1.4:1234/v1",
      model: "rapide",
      routes: { lecture: "long" },
    },
    true,
  );
  expect(routeFor(cfg, "lecture").model).toBe("long");
  expect(needsPreview(routeFor(cfg, "lecture"))).toBe(true);
  expect(needsPreview(routeFor(cfg, "dialogue"))).toBe(false);
});

it.each(examples)(
  "l’exemple $title reste complet après réouverture",
  ({ open }) => {
    const b = open();
    expect(unpackBook(packBook(b))).toEqual(b);
  },
);
