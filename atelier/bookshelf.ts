import type { Book } from "./model";
import { z } from "zod";
import { defaults, filterTabs } from "./portable";
import { open, type Document } from "./storage";
import { words } from "./manuscript";

const n = z.int().min(1).max(120);
const schema = z
  .object({
    updates: z.boolean().default(false),
    profile: z.string().default("Expert"),
    tabs: z.array(z.int().min(0).max(9)).min(1).default(filterTabs("Expert")),
    star: z.array(z.string()).default([]),
    archived: z.array(z.string()).default([]),
    limits: z
      .object({ minutes: n, recent: n, days: n, weeks: n, months: n })
      .default(defaults),
    goal: z.int().min(0).max(10000000).default(0),
  })
  .transform((p) =>
    p.profile === "Expert" && !p.tabs.includes(9)
      ? { ...p, tabs: [...p.tabs, 9] }
      : p,
  );
export type Prefs = z.infer<typeof schema>;
export function startingTab(book: Book, tabs: number[]) {
  if (book.worlds.some((w) => w.play)) return 9;
  // Un roman sans scène de jeu doit retrouver ses pages en profil Expert.
  if (
    tabs[0] === 0 &&
    !book.scenes.length &&
    book.manuscript.pages.length &&
    tabs.includes(8)
  )
    return 8;
  return tabs[0];
}
export function prefs(): Prefs {
  try {
    return schema.parse(
      JSON.parse(localStorage.getItem("sillage-prefs") || "{}"),
    );
  } catch {
    return schema.parse({});
  }
}
export function summary(d: Document) {
  const m = d.book.manuscript;
  return {
    key: d.key,
    variant: d.book.variant,
    title: d.book.title || "Sans titre",
    date: d.updated || 0,
    cover: m.press.layout.find((i) => i.name === "Couverture" && i.enabled)
      ?.image,
    status: m.press.editions.length
      ? "Édition figée"
      : m.pages.some((p) => p.status === "À relire")
        ? "À relire"
        : m.pages.some((p) => p.text.trim())
          ? "En rédaction"
          : "En préparation",
    count: m.pages.reduce((n, p) => n + words(p.text), 0),
    chapters: m.pages.filter((p) => p.kind === "Chapitre").length,
    cards: d.book.cards.length,
  };
}
export type Summary = ReturnType<typeof summary>;
export async function scan() {
  const db = await open();
  return new Promise<Summary[]>((ok, fail) => {
    const tx = db.transaction("books"),
      q = tx.objectStore("books").openCursor(),
      items: Summary[] = [];
    q.onsuccess = () => {
      const cursor = q.result;
      if (!cursor) return;
      const d = cursor.value;
      try {
        items.push(summary(d));
      } catch {
        items.push({
          title: d?.book?.title || "Ancien projet",
          key: d.key,
          variant: undefined,
          status: "À vérifier",
          date: 0,
          cover: "",
          count: 0,
          cards: 0,
          chapters: 0,
        });
      }
      cursor.continue();
    };
    tx.oncomplete = () => ok(items);
    tx.onabort = () => fail(Error("Bibliothèque inaccessible."));
  });
}
export async function retrieve(key: string) {
  const db = await open();
  return new Promise<Document>((ok, fail) => {
    const q = db.transaction("books").objectStore("books").get(key);
    q.onsuccess = () =>
      q.result ? ok(q.result) : fail(Error("Projet introuvable."));
    q.onerror = () => fail(q.error);
  });
}
