import type { Book } from "./model";
import { version } from "../package.json";
import { summary } from "./bookshelfCore";
export { version };
const home = "https://github.com/pandazor/Senchas/releases";
const pattern = /^v(\d{1,6})\.(\d{1,6})\.(\d{1,6})(?:-beta\.(\d{1,6}))?$/;
export const releasePage = (tag = "") =>
  pattern.test(tag) ? home + "/tag/" + tag : home;
function rank(tag: string) {
  const m = pattern.exec(tag);
  return m ? [+m[1], +m[2], +m[3], m[4] ? +m[4] : Infinity] : [];
}
function newer(a: string, b: string) {
  const x = rank(a),
    y = rank(b);
  const i = x.findIndex((v, i) => v !== y[i]);
  return i !== -1 && x[i] > y[i];
}
export function latest(list: unknown) {
  if (!Array.isArray(list)) throw Error("Réponse inconnue");
  let best = "v" + version;
  for (const entry of list)
    if (
      entry &&
      !entry.draft &&
      typeof entry.tag_name === "string" &&
      newer(entry.tag_name, best)
    )
      best = entry.tag_name;
  return best === "v" + version ? undefined : best;
}
export async function updates(allowed: boolean, get = fetch) {
  if (!allowed) return;
  const ctrl = new AbortController(),
    timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await get(
      "https://api.github.com/repos/pandazor/Senchas/releases?per_page=50",
      {
        signal: ctrl.signal,
        credentials: "omit",
        redirect: "error",
        cache: "no-store",
        referrerPolicy: "no-referrer",
      },
    );
    if (!res.ok) throw Error("Versions indisponibles");
    return latest(await res.json());
  } finally {
    clearTimeout(timer);
  }
}
export function report(
  b: Book,
  opts: {
    os: "Windows" | "Linux" | "Autre";
    desktop: boolean;
    connected: boolean;
    interrupted: boolean;
    storageMB?: number;
    freeMB?: number;
    failure?: boolean;
  },
) {
  const { count, chapters } = summary({ key: "", revision: "", book: b });
  // Fixed fields only. Never copy a configuration object or error messages into this file.
  return {
    version,
    format: b.format,
    systeme: opts.os,
    edition: opts.desktop ? "Bureau" : "Web",
    iaConfiguree: opts.connected,
    interruption: opts.interrupted,
    erreurSauvegarde: !!opts.failure,
    stockageMio: opts.storageMB,
    libresMio: opts.freeMB,
    mots: count,
    chapitres: chapters,
    fiches: b.cards.length,
    mondes: b.worlds.length,
    faits: b.worlds.reduce((n, w) => n + w.log.length, 0),
  };
}
const marker = "sillage-interruption";
export function interrupted() {
  try {
    return localStorage.getItem(marker) === "1";
  } catch {
    return false;
  }
}
export function flagPending(busy: boolean) {
  try {
    if (busy) localStorage.setItem(marker, "1");
    else localStorage.removeItem(marker);
  } catch {
    /* The storage alert in App remains available. */
  }
}
