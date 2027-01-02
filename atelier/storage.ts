import { nativeExport } from "./desktop";
import { bookSchema, id, type Book } from "./model";
export type Document = {
  key: string;
  book: Book;
  revision: string;
  updated?: number;
};
export const newDoc = (book: Book): Document => ({
  key: id(),
  book,
  revision: "",
});
let db: Promise<IDBDatabase> | undefined;
export function open() {
  return (db ??= new Promise((resolve, reject) => {
    const req = indexedDB.open("sillage-atelier", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("books", { keyPath: "key" });
      req.result.createObjectStore("meta");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}
export async function list() {
  const conn = await open();
  return new Promise<Document[]>((resolve, reject) => {
    const req = conn.transaction("books").objectStore("books").getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function lastDoc() {
  const conn = await open();
  return new Promise<Document | undefined>((resolve, reject) => {
    const tx = conn.transaction(["books", "meta"]);
    const req = tx.objectStore("meta").get("last");
    req.onsuccess = () => {
      if (!req.result) {
        resolve(undefined);
        return;
      }
      const q = tx.objectStore("books").get(req.result);
      q.onsuccess = () => {
        try {
          resolve(
            q.result
              ? { ...q.result, book: bookSchema.parse(q.result.book) }
              : undefined,
          );
        } catch {
          reject(new Error("Données locales illisibles"));
        }
      };
    };
    tx.onabort = () => reject(tx.error);
  });
}
export async function save(doc: Document, successor: string) {
  const conn = await open();
  return new Promise<void>((resolve, reject) => {
    const tx = conn.transaction(["books", "meta"], "readwrite");
    const store = tx.objectStore("books");
    const q = store.get(doc.key);
    let conflict = false;
    q.onsuccess = () => {
      if ((q.result?.revision ?? "") !== doc.revision) {
        conflict = true;
        tx.abort();
        return;
      }
      // Conserver l’original v1–13 dans la même transaction que sa première conversion.
      const prior = q.result;
      if (prior && prior.book.format < 14) {
        tx.objectStore("meta").put(prior.book, "avant14:" + doc.key);
      }
      if (prior?.book.format === 14 && doc.book.format === 15)
        tx.objectStore("meta").put(prior.book, "avant15:" + doc.key);
      if (prior && prior.book.format < 16 && doc.book.format === 16)
        tx.objectStore("meta").put(prior.book, "avant16:" + doc.key);
      if (prior && prior.book.format < 18 && doc.book.format === 18)
        tx.objectStore("meta").put(prior.book, "avant18:" + doc.key);
      if (prior && prior.book.format < 17 && doc.book.format === 17)
        tx.objectStore("meta").put(prior.book, "avant17:" + doc.key);
      store.put({ ...doc, revision: successor, updated: Date.now() });
      tx.objectStore("meta").put(doc.key, "last");
    };
    tx.oncomplete = () => resolve();
    tx.onabort = () =>
      reject(
        new Error(
          conflict
            ? "Conflit entre fenêtres. Exportez votre copie avant de recharger."
            : "Enregistrement impossible. Exportez votre projet.",
        ),
      );
  });
}
export function download(name: string, data: unknown) {
  downloadText(name, JSON.stringify(data, null, 2), "json");
}

export function downloadText(
  name: string,
  text: string,
  extension: "json" | "md",
) {
  const a = document.createElement("a");
  a.download = name.replace(/[^\p{L}0-9_. -]/gu, "_") + "." + extension;
  if (nativeExport(a.download, text)) return;
  const type =
    extension === "json" ? "application/json" : "text/markdown;charset=utf-8";
  const url = URL.createObjectURL(new Blob([text], { type }));
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function originalProject(key: string, version = 14) {
  const conn = await open();
  return new Promise<Book | undefined>((resolve, reject) => {
    const req = conn
      .transaction("meta")
      .objectStore("meta")
      .get((version === 5 ? "original:" : "avant" + version + ":") + key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
