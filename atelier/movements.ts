import type { World, Incident } from "./worldModel";
import { type House, house } from "./societyModel";
import { type State, age, rule, citizen, roster, trait } from "./society";
import { type Scar, currents, type Faction } from "./scarModel";
import { available, lot } from "./scarRules";
import { imprints, activeAt } from "./scarMemory";

function factions(
  w: World,
  s: State,
  h: House,
  year: number,
  base: Scar,
  review: boolean,
): Scar {
  const v = imprints(w),
    unrest = 100 - (h.stock.Stabilité ?? 50);
  const parties: Faction[] = currents.map((name, i) => ({
    name,
    power: 5 + (lot(w, 36 + i) % 10),
    members: [],
    leader: "",
  }));
  const seats = roster(s, h).filter((m) => {
    const p = citizen(s, m.who)!;
    return available(w, s, p) && age(w, p) >= rule(w, p).adult;
  });
  const members = new Map(seats.map((m) => [m.who, m]));
  for (const [i, m] of seats.entries()) {
    const p = citizen(s, m.who)!,
      memory = v.people.get(m.who)?.at(-1)?.t;
    const k =
      m.who === h.leader
        ? 0
        : memory?.status === "Blessure"
          ? 2
          : memory && memory.pressure < 0
            ? 1
            : memory && memory.pressure > 1
              ? 3
              : m.loyalty < 2
                ? 4
                : lot(w, 45 + i) % 5;
    const party = parties[k];
    party.members.push(p.who);
    if (!party.leader || m.influence > members.get(party.leader)!.influence)
      party.leader = p.who;
    if (!party.sponsor && p.wealth > 15) party.sponsor = p.who;
    if (
      !party.infiltrator &&
      m.loyalty < 3 &&
      s.houses.some(
        (g) => g.id === base.other && roster(s, g).some((o) => o.who === p.who),
      )
    )
      party.infiltrator = p.who;
  }
  parties[0].power += Math.floor((100 - unrest) / 4);
  parties[1].power += Math.floor(unrest / 5) + 2 * trait(h, "Solidarité");
  parties[2].power += base.pressure < 0 ? 9 : 4;
  parties[3].power += Math.max(0, base.pressure) * 3;
  parties[4].power += Math.floor(unrest / 5) + 2 * trait(h, "Discrétion");
  for (const f of parties) {
    f.power +=
      Math.min(35, f.members.length * 6) +
      (f.sponsor ? 6 : 0) -
      (f.infiltrator ? 4 : 0);
  }
  parties.sort((a, b) => b.power - a.power);
  const total = parties.reduce((n, f) => n + f.power, 0);
  let rest = 100;
  for (const f of parties) {
    f.power = Math.floor((f.power * 100) / total);
    rest -= f.power;
  }
  parties[0].power += rest;
  const top = parties[0];
  let policy: Scar["policy"] = "Maintien";
  if (review && top.power >= 30) {
    if (
      top.name === "Réformateurs" &&
      !h.blocked.includes("Réforme") &&
      h.system !== "Direction élue"
    )
      policy = "Réforme";
    if (
      (top.name === "Clandestins" || top.name === "Revanchards") &&
      top.leader &&
      unrest > 60 &&
      top.leader !== h.leader &&
      !h.blocked.includes("Insurrection") &&
      !h.blocked.includes("Succession")
    )
      policy = "Renversement";
    if (
      (top.name === "Clandestins" || top.name === "Vétérans") &&
      top.leader &&
      unrest > 45 &&
      h.population >= 4 &&
      s.houses.length < 30 &&
      v.splits < 4 &&
      !h.blocked.includes("Scission")
    )
      policy = "Scission";
  }
  const title = top.name + " · " + top.power + " %";
  return {
    kind: "Courant",
    title,
    house: h.id,
    other: base.other,
    source: base.source,
    root: base.root,
    year,
    until: year + 30,
    account: h.name + " · " + title + " · " + policy.toLowerCase() + ".",
    power: top.power,
    parties,
    policy,
    pressure:
      top.name === "Revanchards" ? 6 : top.name === "Réformateurs" ? -5 : 0,
  };
}
export function peaceMovements(w: World, s: State, e: Incident) {
  const x = e.history!,
    rows: Scar[] = [];
  if (!x.war) return rows;
  for (const [i, id] of x.pair.entries()) {
    const h = s.houses.find((g) => g.id === id && g.enabled && !g.shield);
    if (!h) continue;
    const lost = (i ? e.affair!.impact : e.affair!.changes).Richesse! < 0;
    const militant = lost && trait(h, "Agressivité") + (lot(w, i + 7) % 6) > 4;
    const title =
      x.tribute && x.tribute !== id
        ? "Résistance au protectorat"
        : militant
          ? "Ligue de la revanche"
          : x.front === "Économique"
            ? "Réserve contre les pénuries"
            : x.front === "Familiale"
              ? "Conseil des branches"
              : x.front === "Religieuse"
                ? "Asile des dissidents"
                : x.front === "Clandestine"
                  ? "Contrôle des manifestes"
                  : lost
                    ? "Fonds de secours"
                    : "Hôpital des vétérans";
    const permanent = lot(w, 93 + i) < 23;
    const policy: Scar = {
      kind: "Institution",
      title,
      house: id,
      other: x.pair[1 - i],
      source: e.id,
      root: x.war,
      year: x.year,
      until: permanent ? undefined : x.year + 40 + lot(w, 39 + i),
      pressure: militant || title.startsWith("Résistance") ? 8 : -5,
      account:
        h.name + " · " + title + ". " + ((i ? x.versionB : x.versionA) ?? ""),
    };
    rows.push(policy, factions(w, s, h, x.year, policy, false));
  }
  return rows;
}
export function politicalReview(
  w: World,
  s: State,
  e: Incident,
  h: House,
  year: number,
) {
  const v = imprints(w),
    rows: Scar[] = [];
  const old = v.parties.get(h.id);
  if (old && year - old.t.year >= 12 && activeAt(old.t, year)) {
    const next = factions(w, s, h, year, { ...old.t, source: old.e.id }, true);
    const top = next.parties![0];
    if (next.policy === "Scission") {
      const a = e.affair!,
        split = house(
          crypto.randomUUID(),
          h.name + " · " + top.name + " de l’an " + (year + 1),
          h.type,
        );
      split.members = structuredClone(
        h.members.filter(
          (m) => top.members.includes(m.who) && m.who !== h.leader,
        ),
      );
      if (split.members.length) {
        split.leader = split.members[0].who;
        split.since = e.tick;
        split.population = Math.floor(h.population / 4);
        split.mode = h.mode;
        split.blocked = [...h.blocked];
        split.character = { ...h.character };
        const fortune = Math.floor((h.stock.Richesse ?? 0) / 4);
        split.stock = { ...h.stock, Richesse: fortune };
        a.changes.Richesse = (a.changes.Richesse ?? 0) - fortune;
        a.population -= split.population;
        a.split = split;
      } else {
        next.policy = "Maintien";
        next.account = h.name + " · " + next.title + " · maintien.";
      }
    }
    rows.push(next);
  }
  for (const m of v.archives.values()) {
    const t = m.t;
    if (t.house !== h.id || year - t.year < 65) continue;
    const war = v.wars.get(t.root);
    if (!war || war.private) continue;
    const challenge = lot(w, 19) + trait(h, "Opportunisme") * 5 > 56;
    const legend = challenge
      ? "nos anciens furent trahis à la veille du traité."
      : "nos anciens ont protégé leurs adversaires malgré les ordres.";
    const label = challenge
      ? "Contestation du traité"
      : "Ouverture des archives";
    rows.push({
      kind: "Archives",
      source: m.e.id,
      root: t.root,
      year,
      house: h.id,
      other: t.other,
      title: label,
      pressure: challenge ? 12 : -7,
      until: year + 45,
      legend,
      account:
        h.name +
        " · " +
        label +
        ". Les registres de l’an " +
        (t.year + 1) +
        " relancent le débat sur « " +
        t.title +
        " ».",
    });
    e.affair!.changes.Stabilité =
      (e.affair!.changes.Stabilité ?? 0) + (challenge ? -11 : 4);
    break;
  }
  return rows;
}
