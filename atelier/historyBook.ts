import type { World, Incident } from "./worldModel";
import type { Scar } from "./scarModel";
import type { Book } from "./model";
import { appendPage, roster, stageEvent } from "./manuscriptCore";
import { sourceEvents } from "./manuscriptCore";
import { causalIndex } from "./sagaHistory";
import { elapsedYears } from "./society";

export function trace(
  w: World,
  id: string,
  events = w.log,
  { before } = causalIndex(events),
) {
  const ids = new Set([id]);
  for (const key of ids)
    for (const prev of before.get(key) ?? []) ids.add(prev.id);
  return events.filter((e) => ids.has(e.id));
}
export function makeSaga(
  b: Book,
  w: World,
  title: string,
  chain: Incident[],
  selection?: Scar[],
) {
  // The desk edits a clone. Match by event id and position within that event.
  const chosen = new Set(selection);
  const masks =
    selection &&
    new Map(chain.map((e) => [e.id, e.scars?.map((t) => chosen.has(t))]));
  const ids = new Set(chain.filter((e) => !e.private).map((e) => e.id));
  const list = sourceEvents(w)
    .filter((e) => ids.has(e.id) && (!e.scars || e.result === "Réussite"))
    .map((e) =>
      masks && e.scars
        ? { ...e, scars: e.scars.filter((_, i) => masks.get(e.id)?.[i]) }
        : e,
    );
  if (!w.era || !title.trim() || !list.length) return 0;
  const m = b.manuscript,
    people = roster(b, w);
  const tome = appendPage(m, "Tome", "", title.trim());
  let chapter = tome,
    section = -1;
  for (const e of list) {
    const year = elapsedYears(w, e.tick) + 1,
      bin = Math.floor((year - 1) / 25);
    if (section !== bin) {
      chapter = appendPage(
        m,
        "Chapitre",
        tome.id,
        "An " + year + " · " + e.what.slice(0, 68),
      );
      section = bin;
    }
    const page = appendPage(m, "Scène", chapter.id);
    stageEvent(page, w, e, people);
    page.text = [e.what, ...(e.scars ?? []).map((t) => t.account)].join("\n\n");
  }
  w.era.stories.push({
    title: title.trim(),
    events: list.map((e) => e.id),
    at: w.tick,
  });
  return list.length;
}
