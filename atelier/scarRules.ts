import type { World } from "./worldModel";
import type { Life } from "./societyModel";
import type { State } from "./society";
// Draws depend on the simulation calendar and order, never on generated UUIDs.
export function lot(w: World, salt: number) {
  let n =
    Math.imul(w.tick + 1, 0x45d9f3b) ^ Math.imul(salt + 1, 0x9e3779b1) ^ w.seed;
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) % 100;
}
export function available(w: World, s: State, p: Life) {
  return (
    p.died === undefined &&
    !p.protected &&
    !w.people.some((a) => a.who === p.who && a.protected) &&
    !s.houses.some((h) => h.shield && h.members.some((m) => m.who === p.who))
  );
}
