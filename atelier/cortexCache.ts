import { draftSchema, type Draft } from "./cortexReader";
let db: Promise<IDBDatabase> | undefined;
function connect() {
  return (db ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("sillage-lectures", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("analyses");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}
export async function savedReadings() {
  const db = await connect();
  return new Promise<{ key: string; title: string }[]>((resolve, reject) => {
    const req = db.transaction("analyses").objectStore("analyses").openCursor();
    const saved: { key: string; title: string }[] = [];
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const item = req.result;
      if (!item) return resolve(saved);
      saved.push({
        key: String(item.key),
        title: item.value.title || "Sans titre",
      });
      item.continue();
    };
  });
}
export async function restoreDraft(key: string) {
  const db = await connect();
  return new Promise<Draft>((resolve, reject) => {
    const req = db.transaction("analyses").objectStore("analyses").get(key);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      try {
        resolve(draftSchema.parse(req.result));
      } catch (e) {
        reject(e);
      }
    };
  });
}
export async function checkpointDraft(key: string, data?: Draft) {
  const db = await connect();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction("analyses", "readwrite");
    const store = tx.objectStore("analyses");
    if (data) store.put(data, key);
    else store.delete(key);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}
