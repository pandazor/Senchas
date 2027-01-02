import {
  encode,
  decode,
  unpackBook,
  type defaults,
  packBook,
  retained,
} from "./portable";
import type { Document } from "./storage";

type Bridge = {
  core: {
    invoke: <T>(name: string, args?: Record<string, unknown>) => Promise<T>;
  };
};
const bridge =
  typeof window === "undefined"
    ? undefined
    : (window as Window & { __TAURI__?: Bridge }).__TAURI__;
export const desktop = !!bridge;
const invoke = <T>(cmd: string, args?: Record<string, unknown>) =>
  bridge!.core.invoke<T>(cmd, args);
export const freeSpace = () => invoke<number>("available_space");
export const showRelease = (tag = "") => invoke<void>("release_page", { tag });
export const setPending = (value: boolean) => {
  if (desktop) void invoke("pending", { value });
};
export const revealProject = (key: string) =>
  invoke<void>("reveal_project", { key });
export const folder = (choose = false) =>
  invoke<string>("directory", { choose });
export async function fromDisk(queued = false) {
  const result = await invoke<string | null>("read_project", { queued });
  return result ? unpackBook(decode(result)) : null;
}
export async function deliver(
  name: string,
  content: string | Uint8Array,
  mime = "application/octet-stream",
) {
  const safe = name.replace(/[\\/:?*"<>|\p{Cc}]/gu, "_");
  const bytes =
    typeof content === "string" ? new TextEncoder().encode(content) : content;
  if (desktop)
    return invoke<boolean>("export_file", { name: safe, bytes: encode(bytes) });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([new Uint8Array(bytes)], { type: mime }),
  );
  link.download = safe;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  return true;
}
export function nativeExport(name: string, content: string | Uint8Array) {
  if (!desktop) return false;
  void deliver(name, content).catch((e) =>
    window.alert("Export interrompu · " + String(e)),
  );
  return true;
}
export type Point = {
  at: number;
  manual: boolean;
  safeguard?: boolean;
  label: string;
  revision: string;
};
type Series = { items: Point[]; last: number };
const seriesKey = (key: string) => "series:" + key;
const slot = (key: string, t: number) => "copie:" + key + ":" + t;

function get<T>(db: IDBDatabase, key: string) {
  return new Promise<T | undefined>((ok, fail) => {
    const req = db.transaction("meta").objectStore("meta").get(key);
    req.onsuccess = () => ok(req.result);
    req.onerror = () => fail(req.error);
  });
}
async function series(db: IDBDatabase, key: string) {
  return (await get<Series>(db, seriesKey(key))) ?? { items: [], last: 0 };
}
export async function points(db: IDBDatabase, key: string) {
  return (await series(db, key)).items;
}
export async function recover(db: IDBDatabase, key: string, t: number) {
  const data = await get<Uint8Array>(db, slot(key, t));
  if (!data) throw Error("La copie n’est plus disponible.");
  return unpackBook(data);
}

let chain: Promise<unknown> = Promise.resolve();
export function checkpoint(
  db: IDBDatabase,
  d: Document,
  settings: typeof defaults,
  label = "",
  writeCurrent = true,
  safeguard = false,
) {
  const task = chain
    .catch(() => {})
    .then(async () => {
      const { key, revision } = d;
      const old = await series(db, key);
      const now = Math.max(Date.now(), (old.items[0]?.at || 0) + 1);
      const manual = !!label.trim() && !safeguard;
      const due =
        safeguard ||
        manual ||
        (!old.items.some((p) => p.revision === revision) &&
          now - old.last >= settings.minutes * 60000);
      if (!due && (!desktop || !writeCurrent)) return;
      const bytes = packBook(d.book);
      if (safeguard) {
        const space = desktop ? await freeSpace() : undefined;
        const quota = await navigator.storage?.estimate?.();
        if (
          (space !== undefined && space < 3 * bytes.length) ||
          (quota?.quota !== undefined &&
            quota.quota - (quota.usage ?? 0) < 2 * bytes.length)
        )
          throw Error(
            "Espace insuffisant pour le point de sécurité. Exportez une copie sur un autre support.",
          );
      }
      const next: Point[] = [
        {
          at: now,
          manual,
          safeguard,
          label: label.trim() || d.book.title,
          revision,
        },
        ...old.items,
      ];
      const keep = retained(next, settings);
      const obsolete = due
        ? old.items.filter((i) => !keep.has(i.at)).map((i) => i.at)
        : [];
      if (due) {
        await new Promise<void>((ok, fail) => {
          const tx = db.transaction(["meta", "books"], "readwrite"),
            meta = tx.objectStore("meta");
          const q = tx.objectStore("books").get(key);
          q.onsuccess = () => {
            if (q.result?.revision !== revision) {
              tx.abort();
              return;
            }
            meta.put(bytes, slot(key, now));
            meta.put(
              {
                last: manual || safeguard ? old.last : now,
                items: next.filter((i) => keep.has(i.at)),
              },
              seriesKey(key),
            );
            for (const id of obsolete) meta.delete(slot(key, id));
          };
          tx.oncomplete = () => ok();
          tx.onabort = () =>
            fail(
              Error(
                "Sauvegarde de secours impossible. Vérifiez l’espace disponible ou rechargez le projet.",
              ),
            );
        });
      }
      if (desktop)
        await invoke("mirror", {
          key,
          bytes: encode(bytes),
          at: due ? now : null,
          obsolete,
          label: due
            ? new Date(now)
                .toISOString()
                .slice(0, 16)
                .replace("T", " ")
                .replace(":", "h") +
              " UTC - " +
              (label || "Automatique")
            : "",
          title: d.book.title,
        });
      return now;
    });
  chain = task;
  return task;
}
