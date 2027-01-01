import { it, expect } from "vitest";
import { blank, newCard } from "../atelier/model";
import { page } from "../atelier/manuscriptModel";
import { snapshot, activate } from "../atelier/society";
import { createWorld, advance, slots } from "../atelier/world";

import { packBook, unpackBook } from "../atelier/portable";
import { summary } from "../atelier/bookshelf";
import { Buffer } from "node:buffer";
import { crc32, deflateSync } from "node:zlib";

// Petites images synthétiques distinctes. Les couleurs changent à chaque fiche.
function thumbnail(id: number) {
  function int(n: number) {
    const value = Buffer.alloc(4);
    value.writeUInt32BE(n);
    return value;
  }
  function chunk(name: string, content: Buffer) {
    const data = Buffer.concat([Buffer.from(name), content]);
    return Buffer.concat([int(content.length), data, int(crc32(data))]);
  }
  const pixels = Buffer.alloc(128 * (128 * 3 + 1));
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const p = y * 385 + 1 + x * 3;
      pixels[p] = x * 2 + id;
      pixels[p + 1] = y * 2 + (id >> 8);
      pixels[p + 2] = Math.floor((x + y) / 8);
    }
  return (
    "data:image/png;base64," +
    Buffer.concat([
      Buffer.from("89504e470d0a1a0a", "hex"),
      chunk(
        "IHDR",
        Buffer.concat([int(128), int(128), Buffer.from([8, 2, 0, 0, 0])]),
      ),
      chunk("IDAT", deflateSync(pixels)),
      chunk("IEND", Buffer.alloc(0)),
    ]).toString("base64")
  );
}
import { stdout } from "node:process";
const log = (...args: unknown[]) => stdout.write(args.join(" ") + "\n");
it("roman, fiches, illustrations et chronologie dans une même archive", () => {
  const b = blank("Les îles d’Öst · 北海 · ليل");
  for (let i = 0; i < 100; i++) {
    const c = page("Chapitre", "", "Chapitre " + i),
      p = page("Scène", c.id, "La mer");
    p.text = "À l’horizon une voile blanche ".repeat(1000);
    b.manuscript.pages.push(c, p);
  }

  for (let i = 0; i < 2000; i++) {
    const card = newCard("Personnage " + i);
    if (i < 500) card.image = thumbnail(i);
    b.cards.push(card);
  }
  for (let i = 0; i < 10000; i++)
    b.timeline.push({
      id: "e" + i,
      title: "Événement " + i,
      place: "Port",
      moment: "Midi",
      period: i,
      at: i,
      text: "Le bac repart.",
    });
  const t = performance.now(),
    bytes = packBook(b),
    t2 = performance.now(),
    d = unpackBook(bytes),
    t3 = performance.now();
  log(
    "Projet",
    bytes.length,
    "octets, export",
    Math.round(t2 - t),
    "ms, import",
    Math.round(t3 - t2),
    "ms",
  );
  expect(summary({ book: d, key: "x", revision: "" }).count).toBe(500000);
  expect(d.cards.length).toBe(2000);
  expect(d.timeline.length).toBe(10000);
  expect(new Set(d.cards.filter((c) => c.image).map((c) => c.image)).size).toBe(
    500,
  );
  expect(
    d.cards.slice(0, 500).every((c, i) => c.image === b.cards[i].image),
  ).toBe(true);
}, 60000);
it("100 organisations actives", () => {
  const b = blank("L’assemblée");
  b.clock = "Année";
  const w = createWorld(b, b.title, 0, 1);
  for (let i = 0; i < 100; i++) {
    const c = newCard("Clan " + i, "Clan");
    b.cards.push(c);
    activate(b, w, c);
  }
  w.mode = "C";
  advance(b, w, slots(w));
  expect(snapshot(w).houses).toHaveLength(100);
  expect(w.tick).toBe(slots(w));
}, 60000);
it("mille ans de générations avec reprise à mi-parcours", () => {
  const b = blank("La maison du pont");
  b.clock = "Année";
  const family = newCard("Avel", "Famille");
  for (const name of ["Aline", "Jean", "Rose", "Ana"]) {
    const member = newCard(name);
    b.cards.push(member);
    family.story.members.push({ who: member.id, privileged: true });
  }
  b.cards.push(family);
  const w = createWorld(b, b.title, 1, 1000);
  w.mode = "C";
  w.seed = 487;
  activate(b, w, family);
  w.society.generations = true;
  const half = slots(w) / 2;
  advance(b, w, half);
  expect(w.tick).toBe(32000);
  const copy = unpackBook(packBook(b)),
    restored = copy.worlds[0];
  expect(restored.log).toEqual(w.log);
  advance(copy, restored, half);
  expect(restored.tick).toBe(64000);
  expect(restored.log.length).toBeGreaterThan(0);
  log("1000 ans", restored.log.length, "faits");
  expect(unpackBook(packBook(copy)).worlds[0].log.length).toBe(
    restored.log.length,
  );
}, 180000);
