import { it, expect } from "vitest";
import { livesOfDur } from "./lifetimes";
import { person, actAs, storyOf } from "./incarnation";
import { life, member } from "./societyModel";
import { advance, decide, beforeTrace } from "./world";
import { packBook, unpackBook } from "./portable";
import { createCampaign } from "./quests";
import { freshScene } from "./model";
import { bookSchema } from "./model";
import { snapshot, citizen } from "./society";
import { inheritanceBook, heirsOfDur } from "./inheritanceBook";
import {
  prepareLegacy,
  found,
  traces,
  familyTurn,
  changeName,
  selectAnswer,
  recordOf,
  reputation,
  viewpoint,
} from "./heritage";

it("conserve la campagne et le format du livre lors du passage aux héritages", () => {
  const b = livesOfDur(0),
    s = freshScene();
  b.scenes.push(s);
  createCampaign(b, s);
  const c = inheritanceBook(b, b.worlds[0].path);
  expect(unpackBook(packBook(c)).campaigns).toEqual(b.campaigns);
  expect(c.format).toBe(21);
});

function family() {
  const original = livesOfDur(0),
    b = inheritanceBook(original, original.worlds[0].path),
    w = b.worlds[0];
  const h = w.society.houses.find((x) => x.id === "maison-silas")!;
  for (const [id, parent, years] of [
    ["lia", "iris", 21],
    ["zoe", "lia", 3],
  ] as const) {
    const child = life(id, id, years);
    child.parents = [parent];
    child.adopted = id === "lia";
    w.society.lives.push(child);
    h.members.push(member(id));
  }
  return { original, b, w, h };
}
it("activation volontaire, décision jouable et reprise des trois départs", () => {
  for (const route of [0, 1, 2]) {
    const b = heirsOfDur(route),
      w = b.worlds[0];
    expect([b.format, w.mode, w.era?.climate, w.play?.auto]).toEqual([
      20,
      "B",
      "Équilibré",
      false,
    ]);
    advance(b, w, 3);
    expect(w.pending?.echo?.origin).toBe(w.pending?.id);
    const c = unpackBook(packBook(b));
    decide(c, c.worlds[0], true);
    expect(traces(c.worlds[0])).toHaveLength(1);
    expect(bookSchema.safeParse({ ...c, format: 19 }).success).toBe(false);
  }
});
it("une action refusée ou ordinaire ne crée pas de légende, une protection oui", () => {
  const { original, b, w } = family();
  expect(original.format).toBe(19);
  expect(original.worlds[0].heritage).toBeUndefined();
  expect(actAs(b, w, "Prendre sous son aile", "lia")).toBe(true);
  decide(b, w, false);
  expect(traces(w)).toHaveLength(0);
  expect(actAs(b, w, "Prendre sous son aile", "lia")).toBe(true);
  decide(b, w, true);
  expect(traces(w)[0].root.target).toBe("lia");
  expect(actAs(b, w, "Journal")).toBe(false);
  const next = beforeTrace(b, w.path, 1);
  expect(next.worlds[0].tick).toBe(1);
  expect(traces(next.worlds[0])).toHaveLength(0);
  expect(next.worlds[0].mode).toBe("B");
  expect(w.tick).toBe(2);
});
it("une lettre scellée ne livre rien avant deux générations et ne récompense qu’une seule fois", () => {
  const { b, w } = family();
  expect(
    prepareLegacy(w, {
      medium: "Secret",
      kind: "Lettre",
      condition: "Délai",
      years: 0,
      depth: 2,
      text: "La bague est bleue.",
    }),
  ).toBe(true);
  decide(b, w, true);
  const s = snapshot(w);
  const step = () => {
    s.tick = w.tick;
    const action = familyTurn(w, s);
    if (action) {
      w.pending = action;
      decide(b, w, true);
    }
    return action;
  };
  expect(step()).toBeUndefined();
  citizen(s, "iris")!.died = 0;
  expect(step()?.actor).toBe("lia");
  expect(JSON.stringify(viewpoint(w, "lia", false))).not.toContain("bague");
  expect(step()).toBeUndefined();
  citizen(s, "lia")!.died = 1;
  expect(step()?.actor).toBe("zoe");
  expect(step()?.echo?.stage).toBe("Réponse");
  expect(JSON.stringify(viewpoint(w, "zoe", false))).toContain("bague");
  expect(step()).toBeUndefined();
  expect(
    traces(unpackBook(packBook(b)).worlds[0])[0].last.echo?.generation,
  ).toBe(2);
});
it("une variante permet une autre décision sans modifier le manuscrit ni le journal source", () => {
  const b = heirsOfDur(0),
    w = b.worlds[0];
  advance(b, w, 1);
  decide(b, w, true);
  const next = beforeTrace(b, w.path, 0),
    d = next.worlds[0];
  advance(next, d, 1);
  selectAnswer(d, 1);
  decide(next, d, true);
  expect(d.log[0].what).not.toEqual(w.log[0].what);
  expect(recordOf(w, "iris").family).not.toBe(recordOf(d, "iris").family);
  expect(traces(w)).toHaveLength(1);
});
it("nom d’usage et réputation sont rejoués sans modifier la parenté", () => {
  const { b, w } = family(),
    p = person(w);
  expect(changeName(w, "Fonder une branche", "Les Lanternes")).toBe(true);
  decide(b, w, true);
  const d = unpackBook(packBook(b)).worlds[0];
  expect(recordOf(d, p.who).name).toBe("Les Lanternes");
  expect(person(d).parents).toEqual(p.parents);
  expect(reputation(d, p.who).personal).toBe(storyOf(d, p.who).reputation);
});

it("honore les trois demandes d’adoption une à une sans donner une filiation à de simples protégés", () => {
  for (const [choice, adopted] of [
    [0, false],
    [2, true],
  ] as const) {
    const b = heirsOfDur(2),
      w = b.worlds[0];
    advance(b, w, 1);
    expect(selectAnswer(w, choice)).toBe(true);
    decide(b, w, true);
    if (adopted)
      for (const id of ["sila", "teo", "ninon"]) {
        advance(b, w, 1);
        expect(w.pending?.dyn?.to).toBe(id);
        decide(b, w, true);
      }
    const d = unpackBook(packBook(b)).worlds[0],
      s = snapshot(d);
    for (const id of ["sila", "teo", "ninon"]) {
      expect(citizen(s, id)!.parents.includes("alix")).toBe(adopted);
      expect(storyOf(d, "alix").wards.has(id)).toBe(!adopted);
    }
  }
});
it("un refus d’auteur ne fait pas adopter les enfants à la place du joueur", () => {
  const b = heirsOfDur(2),
    w = b.worlds[0];
  advance(b, w, 1);
  selectAnswer(w, 2);
  decide(b, w, false);
  advance(b, w, 1);
  expect(w.pending?.dyn?.kind).not.toBe("Adoption");
});
it("seule la publication explicite rend la confession accessible", () => {
  const { b, w } = family(),
    s = snapshot(w);
  prepareLegacy(w, {
    medium: "Secret",
    kind: "Confession",
    text: "Mon secret",
    condition: "Délai",
    depth: 1,
    years: 0,
  });
  decide(b, w, true);
  citizen(s, "iris")!.died = 0;
  w.pending = familyTurn(w, s);
  decide(b, w, true);
  w.pending = familyTurn(w, s);
  expect(w.pending?.private).toBe(true);
  expect(selectAnswer(w, 2)).toBe(true);
  decide(b, w, true);
  expect(w.log.at(-1)?.private).toBe(false);
  expect(unpackBook(packBook(b)).worlds[0].log.at(-1)?.what).toContain(
    "Mon secret",
  );
});
it("un legs de cinq pièces est séquestré au dépôt et libéré une seule fois après la majorité", () => {
  const { b, w } = family(),
    s = snapshot(w),
    start = citizen(s, "iris")!.wealth;
  expect(
    prepareLegacy(w, {
      kind: "Legs conditionnel",
      medium: "Archives",
      depth: 1,
      years: 0,
      text: "Pour ton atelier",
      condition: "Majorité",
    }),
  ).toBe(true);
  decide(b, w, true);
  expect(citizen(snapshot(w), "iris")!.wealth).toBe(start - 5);
  citizen(s, "iris")!.died = 0;
  citizen(s, "lia")!.age = 15;
  w.pending = familyTurn(w, s);
  decide(b, w, true);
  expect(familyTurn(w, s)).toBeUndefined();
  citizen(s, "lia")!.age = 18;
  w.pending = familyTurn(w, s);
  decide(b, w, true);
  expect(citizen(snapshot(w), "lia")!.wealth).toBe(
    citizen(s, "lia")!.wealth + 5,
  );
  expect(familyTurn(w, s)).toBeUndefined();
  expect(
    bookSchema.safeParse({
      ...b,
      worlds: [
        {
          ...w,
          log: [...w.log.slice(0, -1), { ...w.log.at(-1)!, parent: "fantome" }],
        },
      ],
    }).success,
  ).toBe(false);
});

it("fonder une branche inscrit une nouvelle maison sans effacer le foyer d’origine", () => {
  const { b, w, h } = family();
  expect(changeName(w, "Fonder une branche", "Les Lanternes")).toBe(true);
  decide(b, w, true);
  const s = snapshot(unpackBook(packBook(b)).worlds[0]);
  const branch = s.houses.find((x) => x.name === "Les Lanternes");
  expect(branch?.leader).toBe("iris");
  expect(
    s.links.some(
      (x) => x.from === h.id && x.to === branch?.id && x.kind === "Branche",
    ),
  ).toBe(true);
  expect(
    snapshot(beforeTrace(b, w.path, 0).worlds[0]).houses.find(
      (x) => x.id === branch?.id,
    ),
  ).toBeUndefined();
});
it("une école financée laisse des bénéficiaires et une preuve, sans répéter la dépense", () => {
  const { w, b } = family(),
    initial = person(w).wealth;
  expect(found(w, "Fonder une école", "lia", "La salle des Lanternes")).toBe(
    true,
  );
  decide(b, w, true);
  expect(person(w).wealth).toBe(initial - 8);
  expect(traces(w)[0].root.echo.evidence).toContain("Lanternes");
  expect(citizen(snapshot(w), "lia")!.education).toContain("école");
  expect(person(unpackBook(packBook(b)).worlds[0]).wealth).toBe(initial - 8);
});

it("le destinataire attend son mariage et peut refuser la tradition sur sa variante", () => {
  const { w, b } = family(),
    s = snapshot(w);
  expect(
    prepareLegacy(w, {
      medium: "Objet",
      kind: "Objet de famille",
      condition: "Mariage",
      depth: 1,
      years: 0,
      text: "Le sceau de notre maison",
      recipient: "lia",
    }),
  ).toBe(true);
  decide(b, w, true);
  citizen(s, "iris")!.died = 0;
  w.pending = familyTurn(w, s);
  decide(b, w, true);
  expect(familyTurn(w, s)).toBeUndefined();
  citizen(s, "lia")!.partner = "soren";
  w.pending = familyTurn(w, s);
  expect(w.pending?.echo?.stage).toBe("Réponse");
  expect(selectAnswer(w, 1)).toBe(true);
  decide(b, w, true);
  expect(recordOf(w, "lia").customs.size).toBe(0);
  expect(recordOf(w, "lia").family).toBeLessThan(50);
  expect(JSON.stringify(viewpoint(w, "zoe", false))).not.toContain("sceau");
  expect(traces(unpackBook(packBook(b)).worlds[0])[0].closed).toBe(true);
});
it("une transmission ne peut ni changer de condition ni ouvrir un pli en avance à l’import", () => {
  const { w, b } = family(),
    s = snapshot(w);
  prepareLegacy(w, {
    kind: "Confession",
    medium: "Secret",
    condition: "Couronne",
    years: 10,
    depth: 2,
    text: "Ce sceau est faux",
  });
  decide(b, w, true);
  citizen(s, "iris")!.died = 0;
  w.pending = familyTurn(w, s);
  const a = w.pending!.echo!;
  a.condition = "Délai";
  expect(bookSchema.safeParse(b).success).toBe(false);
  a.condition = "Couronne";
  a.stage = "Réponse";
  a.generation = 0;
  a.holder = w.pending!.actor = "iris";
  expect(bookSchema.safeParse(b).success).toBe(false);
});
it("le nom usurpé se transmet sans révéler la fraude au premier dépositaire", () => {
  const { w, b } = family(),
    s = snapshot(w);
  expect(changeName(w, "Usurper un nom", "Les Lanternes")).toBe(true);
  decide(b, w, true);
  citizen(s, "iris")!.died = 0;
  w.pending = familyTurn(w, s);
  decide(b, w, true);
  expect(recordOf(w, "lia").name).toBe("Les Lanternes");
  expect(JSON.stringify(viewpoint(w, "lia", false))).not.toContain("Usurper");
  expect(JSON.stringify(viewpoint(w, "lia", true))).toContain("Usurper");
  expect(w.log.at(-1)?.act).not.toContain("Usurper");
});
