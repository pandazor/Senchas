import type { Book } from "./model";
import type { World } from "./worldModel";
import { voyage } from "./world";
import { elapsedYears, living } from "./society";
import { dossiers, ongoing } from "./plotsCore";

export type Request = { path: string; end: number; seek: boolean };
export type Order = "Pause" | "Examiner" | "Sauvegarder" | "Arrêter";
export type Progress = {
  tick: number;
  years: number;
  living: number;
  population: number;
  groups: number;
  plots: number;
  facts: number;
  seconds: number;
};
export type Slice = {
  path: string;
  from: number;
  tick: number;
  log: World["log"];
  pending: World["pending"];
  rows: Book["tracks"][number]["rows"];
  meetings: Book["meetings"];
};
export type Status = {
  progress?: Progress;
  slice?: Slice;
  finished?: boolean;
  order?: Order;
};
// Only the append-only results leave the worker. Large portraits and manuscripts stay in the editor.
export function beginJourney(
  book: Book,
  { path, end, seek }: Request,
  post: (s: Status) => void,
) {
  const w = book.worlds.find((v) => v.path === path)!,
    t = book.tracks.find((v) => v.id === path)!;
  const next = voyage(book, w, end - w.tick, seek, 64);
  const start = performance.now();
  let last = start,
    since = start,
    from = w.tick,
    events = w.log.length,
    rows = t.rows.length,
    meetings = book.meetings.length;
  function publish(finished: boolean, order?: Order) {
    const slice = {
      path,
      from,
      tick: w.tick,
      log: w.log.slice(events),
      rows: t.rows.slice(rows),
      meetings: book.meetings.slice(meetings),
      pending: w.pending,
    };
    post({ slice, finished, order });
    from = w.tick;
    events = w.log.length;
    rows = t.rows.length;
    meetings = book.meetings.length;
    since = performance.now();
  }
  return (order?: Order) => {
    if (order) {
      publish(order !== "Sauvegarder", order);
      return order === "Sauvegarder";
    }
    const now = performance.now();
    do {
      const result = next();
      if (result.done) {
        publish(true);
        return false;
      }
      const at = performance.now();
      if (at - last > 240) {
        const s = result.value;
        const live =
          s?.lives.filter(living).length ??
          w.people.filter((p) => p.enabled).length;
        post({
          progress: {
            tick: w.tick,
            years: elapsedYears(w),
            living: live,
            population: s?.lives.length ?? w.people.length,
            groups: s?.houses.filter((h) => h.enabled).length ?? 0,
            plots: dossiers(w).filter(ongoing).length,
            facts: w.log.length,
            seconds: (at - start) / 1000,
          },
        });
        last = at;
      }
      if (at - since > 15000 && w.tick > from) publish(false);
    } while (performance.now() - now < 48);
    return true;
  };
}
export function attach(b: Book, s: Slice): Book {
  const w = b.worlds.find((x) => x.path === s.path);
  if (!w || w.tick !== s.from || w.pending)
    throw Error("Le parcours a changé.");
  const next = {
    ...w,
    tick: s.tick,
    log: w.log.concat(s.log),
    pending: s.pending,
  };
  if (!s.pending) delete next.pending;
  return {
    ...b,
    worlds: b.worlds.map((x) => (x === w ? next : x)),
    tracks: b.tracks.map((t) =>
      t.id === s.path ? { ...t, rows: t.rows.concat(s.rows) } : t,
    ),
    meetings: b.meetings.concat(s.meetings),
  };
}
