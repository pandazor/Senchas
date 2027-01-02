import { attitudes, pathsOfDur } from "./feudModel";
import { enableHistory, durTitles } from "./horizonModel";
import type { World, Incident } from "./worldModel";
import { memoirsDemo } from "./memoirs";
import { valid } from "./society";
import { planOf } from "./societyModel";

export const milestones = [
  "Former les soignants",
  "Unir les quais",
  "Fermer le port",
] as const;
export function millennial(
  policy = 0,
  b = memoirsDemo(),
  historical = true,
  feud?: number,
) {
  const w = b.worlds[0],
    org = w.society.houses;
  b.title = historical
    ? "Dûr · " + durTitles[policy]
    : "Dûr · Mille ans · " + milestones[policy];
  b.tracks.find((t) => t.id === w.path)!.name = b.title;
  w.end = w.start + 365000 - 1;
  w.mode = w.plots.creation = w.saga.director = "B";
  if (policy) {
    const g =
      policy === 1
        ? planOf(
            "Unir les quais pour accueillir les blessés",
            "Alliance",
            org[4].id,
          )
        : planOf(
            "Fermer le port aux cargaisons de Silas",
            "Embargo",
            org[1].id,
          );
    g.budget = 70;
    g.since = w.start;
    g.due = w.start + 300;
    org[0].plans[0] = g;
  }
  if (historical) enableHistory(b, w, policy);
  if (feud !== undefined && pathsOfDur[feud] && w.era) {
    if (b.format < 16) b.format = 16;
    w.era.feuds = attitudes[feud + 1];
    b.title = "Dûr · " + pathsOfDur[feud];
    b.tracks.find((t) => t.id === w.path)!.name = b.title;
  }
  return b;
}
export function chronicle(w: World) {
  const byDate = new Map<number, Incident[]>(),
    byActor = new Map<string, Incident[]>(),
    byPlot = new Map<string, Incident[]>();
  function record<K>(map: Map<K, Incident[]>, key: K, e: Incident) {
    const list = map.get(key);
    if (list) list.push(e);
    else map.set(key, [e]);
  }
  const counts = { alliances: 0, wars: 0, successions: 0, births: 0 };
  for (const e of w.log) {
    record(byDate, e.at, e);
    for (const id of new Set([
      e.actor,
      e.target,
      e.affair?.house,
      e.affair?.other,
      e.affair?.subject,
      e.affair?.partner,
      e.affair?.child?.who,
      e.affair?.successor,
      ...(e.scars ?? []).flatMap((t) => [t.who, t.from, t.house]),
    ]))
      if (id) record(byActor, id, e);
    for (const id of new Set([e.plot?.id, ...(e.saga?.plots ?? [])]))
      if (id) record(byPlot, id, e);
    if (valid(e)) {
      if (e.act === "Alliance") counts.alliances++;
      if (e.act === "Guerre") counts.wars++;
      if (e.act === "Succession") counts.successions++;
      if (e.act === "Naissance") counts.births++;
    }
  }
  return { byDate, byActor, byPlot, counts };
}
