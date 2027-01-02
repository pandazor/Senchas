import { it, expect } from "vitest";
import { millennial } from "./centuries";
import { snapshot, citizen, childrenOf } from "./society";
import { life, house, member } from "./societyModel";
import { advance, branchWorld, decide, arbitrationBook } from "./world";
import { packBook, unpackBook } from "./portable";
import * as court from "./dynasty";
import { law, pact } from "./dynastyModel";
import { ledger, rank, origin, kin, policy } from "./lineage";
import { crowns } from "./crowns";

function trial() {
  const b = millennial(2),
    w = b.worlds[0];
  const a = house("north", "Rive gauche", "Famille"),
    d = house("south", "Rive droite", "Famille");
  const [p, q, c, r] = [
    life("p", "Alix", 67),
    life("q", "Jo", 65),
    life("child", "Élie", 29),
    life("r", "Luce", 35),
  ];
  c.parents = [p.who];
  a.leader = p.who;
  d.leader = q.who;
  a.members = [member(p.who), member(c.who), member(r.who)];
  d.members = [member(q.who)];
  w.society.lives.push(p, q, c, r);
  w.society.houses.push(a, d);
  court.enable(b, w);
  return { a, d, p, q, c, r, w, b };
}
it("activation volontaire, veto sans filiation et reprise de la proposition", () => {
  const { b, w, a, d, q, c } = trial();
  expect(b.format).toBe(17);
  expect(w.mode).toBe("B");
  expect(
    court.request(b, w, {
      kind: "Adoption",
      home: d.id,
      other: a.id,
      who: q.who,
      to: c.who,
      form: "Dynastique",
    }),
  ).toBe(true);
  expect(unpackBook(packBook(b)).worlds[0].pending?.dyn?.form).toBe(
    "Dynastique",
  );
  decide(b, w, false);
  expect(childrenOf(snapshot(w), q.who)).toHaveLength(0);
});
it.each(["Conservés", "Perdus", "Cumulables"] as const)(
  "origine intacte, droits %s décidés par les deux maisons",
  (rights) => {
    const { b, w, a, d, p, q, c } = trial();
    court.request(b, w, {
      kind: "Loi",
      home: d.id,
      law: law.parse({ origin: rights }),
    });
    decide(b, w, true);
    court.request(b, w, {
      kind: "Adoption",
      home: d.id,
      other: a.id,
      who: q.who,
      to: c.who,
      form: "Dynastique",
    });
    decide(b, w, true);
    const after = snapshot(w),
      before = snapshot(w, 1);
    expect(origin(after, c.who)).toEqual([p.who]);
    expect(childrenOf(after, q.who).map((x) => x.who)).toEqual([c.who]);
    expect(after.lives).toHaveLength(before.lives.length);
    expect(kin(after, q, c)).toBe(true);
    expect(kin(before, q, c)).toBe(false);
    expect(rank(w, after, a, p.who).some((x) => x.id === c.who)).toBe(
      rights !== "Perdus",
    );
    expect(rank(w, after, d, q.who).some((x) => x.id === c.who)).toBe(
      rights !== "Conservés",
    );
    expect(
      court.request(b, w, {
        kind: "Adoption",
        home: a.id,
        who: c.who,
        to: p.who,
      }),
    ).toBe(false);
    const fork = branchWorld(b, w, 1, "Avant adoption");
    expect(childrenOf(snapshot(fork), q.who)).toHaveLength(0);
    expect(unpackBook(packBook(b)).format).toBe(17);
  },
);
it("tutelle, parenté, protections et refus de mariage", () => {
  const { w, b, p, c, r, a, d, q } = trial();
  expect(
    court.request(b, w, {
      kind: "Union",
      home: a.id,
      other: a.id,
      who: p.who,
      to: c.who,
    }),
  ).toBe(false);
  r.protected = true;
  expect(
    court.request(b, w, {
      kind: "Union",
      home: a.id,
      other: d.id,
      who: r.who,
      to: q.who,
    }),
  ).toBe(false);
  r.protected = false;
  court.request(b, w, {
    kind: "Adoption",
    home: d.id,
    other: a.id,
    who: q.who,
    to: c.who,
    form: "Tutelle",
  });
  decide(b, w, true);
  expect(childrenOf(snapshot(w), q.who)).toHaveLength(0);
  const deal = pact.parse({ dot: 8 });
  expect(
    court.request(b, w, {
      kind: "Union",
      home: a.id,
      other: d.id,
      who: r.who,
      to: q.who,
      pact: deal,
    }),
  ).toBe(true);
  decide(b, w, false);
  expect(snapshot(w).houses.find((h) => h.id === a.id)?.stock.Richesse).toEqual(
    a.stock.Richesse,
  );
  expect(citizen(snapshot(w), r.who)?.partner).toBe("");
});
it("loi datée et testament, un partage conserve chaque unité", () => {
  const { w, b, a, p, c, r } = trial();
  p.wealth = 17;
  p.age = 105;
  r.parents = [p.who];
  court.request(b, w, {
    kind: "Loi",
    home: a.id,
    law: law.parse({ system: "Partage", will: r.who }),
  });
  decide(b, w, true);
  expect(policy(snapshot(w, 0), a).system).toBe("Primogéniture");
  expect(rank(w, snapshot(w), a, p.who)[0].id).toBe(r.who);
  w.mode = w.plots.creation = w.saga.director = "C";
  advance(b, w, 520);
  const death = w.log.find(
    (x) => x.act === "Décès" && x.affair?.subject === p.who,
  );
  expect(death?.dyn?.shares?.map((x) => x.amount)).toEqual([9, 8]);
  const s = snapshot(w, death!.tick + 1);
  expect(citizen(s, p.who)?.wealth).toBe(0);
  expect(citizen(s, c.who)?.wealth).toBe(18);
  expect(citizen(s, r.who)?.wealth).toBe(19);
});
it("régence puis majorité, aucune direction attribuée à un mineur", () => {
  const { w, b, a, c, p, r } = trial();
  c.age = 16;
  p.age = 110;
  w.mode = w.plots.creation = w.saga.director = "C";
  advance(b, w, 550);
  const s = snapshot(w);
  expect(ledger(s).regents.get(a.id)?.to).toBe(c.who);
  expect(s.houses.find((x) => x.id === a.id)?.leader).toBe(r.who);
  advance(b, w, 1000);
  expect(ledger(snapshot(w)).regents.has(a.id)).toBe(false);
  expect(snapshot(w).houses.find((x) => x.id === a.id)?.leader).toBe(c.who);
});
it("l'adoption secrète protège les droits jusqu'à la preuve et l'arbre reste daté", () => {
  const b = crowns(1),
    w = b.worlds[0];
  advance(b, w, 365);
  expect(w.pending?.dyn?.form).toBe("Secrète");
  decide(b, w, true);
  const act = w.log.at(-1)!;
  expect(act.private).toBe(true);
  const s = snapshot(w);
  expect(ledger(s).sealed.has(act.dyn!.to!)).toBe(true);
  expect(
    court.request(b, w, {
      kind: "Révélation",
      home: act.affair!.house,
      who: act.dyn!.to,
    }),
  ).toBe(true);
  decide(b, w, true);
  expect(ledger(snapshot(w)).sealed.size).toBe(0);
});
it("les trois parcours acceptent un veto et une reprise sans nouvelle décision identique", () => {
  for (const i of [0, 1, 2]) {
    const b = crowns(i),
      w = b.worlds[0];
    advance(b, w, 100);
    expect(w.pending?.dyn).toBeDefined();
    const act = w.pending!.dyn!.order;
    decide(b, w, false);
    advance(b, w, 10);
    expect(w.pending?.dyn?.order).not.toBe(act);
    expect(unpackBook(packBook(b)).format).toBe(17);
  }
});

it("un régent ambitieux conteste la majorité. L’exilé ne reçoit pas le commandement et la décision reste datée", () => {
  const { w, b, a, c, p, r } = trial();
  c.age = 16;
  p.age = 110;
  r.ambition = 5;
  a.members[2].influence = 98;
  w.mode = w.plots.creation = w.saga.director = "C";
  advance(b, w, 1000);
  const prior = ledger(snapshot(w)).disputes.get(a.id);
  expect(prior?.dyn?.rival).toBe(r.who);
  const terms = {
    kind: "Verdict",
    home: a.id,
    who: c.who,
    choice: "Exil",
  } as const;
  expect(court.request(b, w, terms)).toBe(true);
  expect(w.pending!.dyn!.office).toBe(c.who);
  decide(b, w, true);
  const after = snapshot(w);
  expect(after.houses.find((g) => g.id === a.id)?.leader).toBe(c.who);
  expect(ledger(after).regents.has(a.id)).toBe(false);
  expect(rank(w, after, a, c.who).some((k) => k.id === r.who)).toBe(false);
  expect(w.log.at(-1)?.dyn?.claims).toEqual(prior!.dyn!.claims);
});
it("une protection contractuelle s’applique puis tombe à la séparation, et la dot revient", () => {
  const { b, w, a, d, r, q } = trial();
  const pacte = pact.parse({
    dot: 6,
    divorce: "Restituer la dot",
    alliance: "Protection",
  });
  expect(
    court.request(b, w, {
      kind: "Union",
      home: a.id,
      other: d.id,
      who: r.who,
      to: q.who,
      pact: pacte,
    }),
  ).toBe(true);
  decide(b, w, true);
  const first = snapshot(w);
  expect(
    first.links.some(
      (x) => x.from === a.id && x.to === d.id && x.kind === "Protectorat",
    ),
  ).toBe(true);
  expect(first.houses.find((g) => g.id === a.id)!.stock.Richesse).toBe(
    a.stock.Richesse! - 6,
  );
  expect(
    court.request(b, w, {
      kind: "Séparation",
      home: d.id,
      other: a.id,
      who: q.who,
      to: r.who,
    }),
  ).toBe(true);
  decide(b, w, true);
  const after = snapshot(w);
  expect(after.links.some((x) => x.from === a.id && x.to === d.id)).toBe(false);
  expect(after.houses.find((g) => g.id === a.id)!.stock.Richesse).toBe(
    a.stock.Richesse,
  );
  expect(citizen(after, r.who)?.partner).toBe("");
});

it("une variante d’arbitrage ouvre un livre séparé en B au jour de la décision, sans le verdict ni son avenir", () => {
  const b = crowns(2),
    w = b.worlds[0];
  w.mode = w.plots.creation = w.saga.director = "C";
  advance(b, w, 365 * 32);
  const e = w.log.find((x) => x.dyn?.kind === "Verdict")!;
  expect(e).toBeDefined();
  const other = arbitrationBook(b, w.path, e.tick, "Autre jugement");
  const v = other.worlds[0];
  expect(v.tick).toBe(e.tick);
  expect(v.mode).toBe("B");
  expect(v.pending?.dyn?.kind).toBe("Verdict");
  expect(v.log.every((x) => x.tick < e.tick)).toBe(true);
  expect(unpackBook(packBook(other)).worlds).toHaveLength(1);
  expect(w.mode).toBe("C");
  expect(w.tick).toBe(365 * 32);
});

it("l'auteur peut confier le pouvoir à un autre adulte sans modifier le classement légal", () => {
  const { b, w, a, c, r } = trial();
  a.leader = "";
  w.pending = court.dynastyAgenda(b, w, snapshot(w));
  expect(w.pending!.dyn?.home).toBe(a.id);
  const first = w.pending!.dyn!.who;
  const next = first === c.who ? r.who : c.who;
  expect(court.reconsider(b, w, next)).toBe(true);
  expect(w.pending!.dyn!.claims![0].id).toBe(first);
  expect(w.pending!.affair!.successor).toBe(next);
  decide(b, w, true);
  expect(snapshot(w).houses.find((g) => g.id === a.id)?.leader).toBe(next);
});
it("une renonciation empêche la transmission du titre même avec un testament", () => {
  const { b, w, a, p, c } = trial();
  court.request(b, w, {
    kind: "Loi",
    home: a.id,
    law: law.parse({ will: c.who }),
  });
  decide(b, w, true);
  expect(rank(w, snapshot(w), a, p.who)[0].id).toBe(c.who);
  court.request(b, w, { kind: "Renonciation", home: a.id, who: c.who });
  decide(b, w, true);
  expect(rank(w, snapshot(w), a, p.who).map((x) => x.id)).not.toContain(c.who);
});
it("l’accueil honorifique ne fabrique pas d’ancêtre ou d’héritier", () => {
  const { b, w, a, d, c, q } = trial();
  expect(
    court.request(b, w, {
      kind: "Adoption",
      home: d.id,
      other: a.id,
      who: q.who,
      to: c.who,
      form: "Honorifique",
    }),
  ).toBe(true);
  decide(b, w, true);
  const after = snapshot(w);
  expect(kin(after, c, q)).toBe(false);
  expect(rank(w, after, d, q.who)).toHaveLength(0);
  expect(
    after.houses
      .find((g) => g.id === d.id)
      ?.members.some((m) => m.who === c.who),
  ).toBe(true);
});
