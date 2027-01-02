import { millennial } from "./centuries";
import { routes } from "./courtModel";
import { enable, openCourt } from "./dynasty";
import { law, pact, paths } from "./dynastyModel";
import { life, member, house, archive } from "./societyModel";

export function crowns(route = 0) {
  const b = millennial(2, undefined, true, 2),
    w = b.worlds[0];
  enable(b, w);
  b.title = "Dûr · " + paths[route];
  b.tracks.find((t) => t.id === w.path)!.name = b.title;
  const north = house("maison-du-phare", "Maison du Phare", "Maison noble");
  const south = house("maison-silas", "Maison de Silas", "Maison noble");
  const founders = [
    life("arven", "Arven", 40),
    life("lyra", "Lyra", 39),
    life("elde", "Èlde", 77),
    life("osric", "Osric", 76),
    life("mira", "Mira", 9),
    life("soren", "Soren", 31),
    life("iris", "Iris", 25),
  ];
  const [p, q, x, y, c, r, u] = founders;
  p.parents = [x.who];
  q.parents = [y.who];
  c.parents = [x.who];
  r.parents = [y.who];
  u.parents = [y.who];
  p.honor = q.honor = 5;
  p.ambition = q.ambition = 2;
  c.honor = 4;
  r.ambition = 5;
  r.wealth = 92;
  u.honor = 5;
  north.leader = x.who;
  south.leader = y.who;
  north.members = [x, p, c].map((l) => member(l.who));
  south.members = [y, q, r, u].map((l) => member(l.who));
  south.character.Ambition = 5;
  south.character.Agressivité = 5;
  south.stock.Armée = 85;
  south.members[2].influence = 95;
  north.members.push({ ...member(r.who), role: "Ambassadeur", influence: 25 });
  for (const h of [north, south]) {
    h.population = 110;
    h.heir = "";
    h.stock.Richesse = 60;
    h.records.push({
      ...archive("Registre de " + h.name),
      keeper: h.leader,
      public: "Les deux rives se disputent la garde du port.",
    });
  }
  w.society.houses.push(north, south);
  w.society.lives.push(...founders);
  const o = w.dynasty!.opening;
  if (route === 0) {
    o.push(
      {
        after: 0,
        kind: "Union",
        home: north.id,
        other: south.id,
        who: p.who,
        to: q.who,
        pact: pact.parse({ dot: 12, name: "des Deux Rives" }),
      },
      {
        after: 1,
        kind: "Naissance",
        home: north.id,
        other: south.id,
        who: p.who,
        to: q.who,
      },
    );
  } else if (route === 1) {
    o.push(
      {
        after: 0,
        kind: "Adoption",
        home: south.id,
        other: north.id,
        who: q.who,
        to: c.who,
        form: "Secrète",
      },
      { after: 11, kind: "Révélation", home: south.id, who: c.who },
    );
  } else {
    o.push({
      after: 0,
      kind: "Loi",
      home: south.id,
      law: law.parse({
        will: u.who,
        seat: r.who,
        keeper: q.who,
        property: q.who,
      }),
    });
  }
  return b;
}

export function crownWars(route = 2) {
  const b = crowns(route),
    w = b.worlds[0];
  openCourt(b, w);
  b.title = "Dûr · " + routes[route];
  b.tracks.find((t) => t.id === w.path)!.name = b.title;
  for (const p of w.society.lives)
    if (
      ["arven", "lyra", "elde", "osric", "mira", "soren", "iris"].includes(
        p.who,
      )
    )
      p.born = 0;
  return b;
}
