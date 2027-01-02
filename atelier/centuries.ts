import type { World, Incident } from "./worldModel";
import { valid } from "./society";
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
