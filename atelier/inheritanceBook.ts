import type { Book } from "./model";
import { slots, shift } from "./worldModel";
import { life, member, house } from "./societyModel";
import { livesOfDur } from "./lifetimes";
import { openings, quayChildren } from "./heritage";

export function inheritanceBook(source: Book, path: string) {
  const b = structuredClone(source),
    w = b.worlds.find((x) => x.path === path);
  if (!w?.play || w.heritage || w.pending)
    throw Error(
      "Terminez d’abord la décision en cours et choisissez une vie sans héritages.",
    );
  if (w.tick >= slots(w)) {
    w.end = shift(
      w.clock,
      w.end,
      w.clock === "Année"
        ? 100
        : w.clock === "Date"
          ? 36500
          : 100 * w.society.yearDays,
    );
    if (w.tick >= slots(w)) throw Error("Fin du calendrier disponible.");
  }
  if (b.format < 20) b.format = 20;
  b.title += " · Héritages";
  w.heritage = { since: w.tick };
  w.play.auto = false;
  w.mode = w.plots.creation = w.saga.director = "B";
  return b;
}

export function heirsOfDur(route = 0) {
  const src = livesOfDur(route),
    b = inheritanceBook(src, src.worlds[0].path),
    w = b.worlds[0];
  w.heritage!.story = route;
  b.title = "Dûr · " + openings[route].title;
  b.tracks.find((t) => t.id === w.path)!.name = b.title;
  if (route === 2) {
    const dock = house("quais", "Les enfants des quais", "Famille");
    for (const [i, id] of quayChildren.entries()) {
      const child = life(id, ["Sila", "Téo", "Ninon"][i], 13 - i * 3);
      child.born = 0;
      child.wealth = 0;
      dock.members.push(member(id));
      w.society.lives.push(child);
    }
    dock.leader = quayChildren[0];
    dock.population = 3;
    w.society.houses.push(dock);
  }
  return b;
}
