import { test, expect } from "vitest";
import { sample } from "./example";
import { bookSchema, paragraphs, removeCard, removeScene } from "./model";
import { initialConnection } from "./inference";
import { roundRequest, lineFromModel } from "./roundAI";
import {
  baseline,
  bondsNow,
  branch,
  cast,
  commitTrust,
  crate,
  heard,
  nextEntry,
  plan,
  record,
  remember,
  transcribe,
  transcript,
} from "./round";
function fixture() {
  const b = sample(),
    m = crate(b);
  m.bonds = baseline(b, m);
  b.meetings.push(m);
  return { b, m };
}
test("Le format 3 reprend tous les champs antérieurs sans ajouter de rencontre", () => {
  const b = sample();
  const old = JSON.parse(JSON.stringify(b));
  delete old.meetings;
  delete old.timeline;
  delete old.examples;
  old.format = 3;
  expect(bookSchema.parse(old)).toEqual(b);
});
test("Sept et huit, le différend fait réagir sans révéler le détournement et finit par s’arrêter", () => {
  const { b, m } = fixture();
  for (let i = 0; i < 30; i++) {
    const p = plan(b, m);
    if (!p) break;
    m.events.push(nextEntry(b, m, p));
  }
  expect(m.events.length).toBeLessThan(12);
  const text = transcript(m, m.events);
  expect(text).toContain("sept caisses");
  expect(text).toContain("huit caisses");
  expect(text).not.toContain("remorqueur");
  expect(
    m.events.some((e) => e.reactions.some((a) => a.response === "Conteste")),
  ).toBe(true);
  expect(bookSchema.parse(b)).toEqual(b);
});
test("Une entrée tardive n’ouvre ni le passé ni les apartés. Seul l’auteur voit la direction.", () => {
  const { b, m } = fixture();
  m.seats[0].present = false;
  m.events.push(
    record(b, m, { kind: "Narration", text: "Passage avant son arrivée" }),
  );
  m.events.push(
    record(b, m, { kind: "Entrée", speaker: "dagna", text: "Dagna entre." }),
  );
  m.events.push(
    record(b, m, {
      kind: "Aparté",
      audience: ["desk"],
      text: "Colis confidentiel 43",
    }),
  );
  m.events.push(
    record(b, m, {
      kind: "Direction",
      target: "dagna",
      text: "impératif privé",
      aim: "Enquêter",
      emotion: "Colère",
    }),
  );
  expect(heard(m, "dagna")).toHaveLength(1);
  expect(heard(m, "desk")).toHaveLength(3);
  expect(cast(m)[0].goal).toBe("impératif privé");
  const p = plan(b, m)!;
  expect(p.c.id).toBe("dagna");
  expect(p.emotion).toBe("Colère");
  const task = roundRequest(b, m, p, initialConnection);
  const data = JSON.stringify(task.payload);
  const contexte = JSON.parse(task.payload.messages[1].content);
  expect(contexte.passages).toContainEqual(
    expect.objectContaining({
      nature: "Témoignage du personnage",
      text: "J’ai signé pour sept caisses au dispensaire.",
    }),
  );
  expect(data).not.toMatch(
    /Colis confidentiel|impératif privé|avant son arrivée|remorqueur|J’ai expédié|Compar(er|ez) les deux/,
  );
  expect(() => lineFromModel(m, task, "Colis confidentiel 43")).toThrow();
  expect(() => lineFromModel(m, task, paragraphs(b)[1].text)).toThrow();
  m.events.push(
    record(b, m, { kind: "Sortie", speaker: "dagna", text: "Elle sort." }),
  );
  m.events.push(
    record(b, m, { kind: "Narration", text: "Encore un événement" }),
  );
  expect(heard(m, "dagna")).toHaveLength(2);
  expect(bookSchema.parse(b)).toEqual(b);
});
test("L’accusation change la confiance dans une variante, avec adoption explicite seulement", () => {
  const { b, m } = fixture();
  const fork = branch(m, 0);
  b.meetings.push(fork);
  fork.events.push(
    record(b, fork, {
      kind: "Incarnation",
      speaker: "dagna",
      target: "desk",
      text: "Vous mentez !",
    }),
  );
  const bond = bondsNow(fork).find(
    (a) => a.from === "desk" && a.to === "dagna",
  )!;
  expect(bond.trust).toBeLessThan(bond.before);
  expect(bondsNow(m).every((x) => x.trust === x.before)).toBe(true);
  expect(plan(b, fork)?.action).toBe("Se défendre");
  expect(b.links.find((l) => l.id === bond.link)?.trust).toBeUndefined();
  commitTrust(b, fork, bond);
  expect(b.links.find((l) => l.id === bond.link)?.trust).toBe(bond.trust);
  const aside = record(b, fork, {
    kind: "Aparté",
    text: "Mot de passe",
    audience: ["desk"],
  });
  fork.events.push(aside);
  remember(b, fork, aside, "dagna", "Souvenir");
  expect(b.cards[1].identity.memories).toEqual([]);
  remember(b, fork, aside, "desk", "Souvenir");
  expect(b.cards[0].identity.memories[0].share).toBe("Privé");
  remember(b, fork, fork.events[0], "desk", "Lore");
  expect(paragraphs(b).at(-1)?.known[0].share).toBe("Garder le silence");
  const dest = transcribe(b, fork, fork.events);
  expect(b.scenes.find((s) => s.id === dest)?.lines).toHaveLength(1);
  expect(transcript(fork, fork.events)).not.toContain("Mot de passe");
  expect(m.events).toHaveLength(0);
  removeScene(b, m.scene);
  removeCard(b, "dagna");
  expect(bookSchema.parse(b)).toEqual(b);
});
test("Un participant peut s’abstenir ou quitter la pièce, et le retour arrière restaure sa présence", () => {
  const { b, m } = fixture();
  m.seats.forEach((x) => (x.aim = "Observer"));
  expect(plan(b, m)).toBeUndefined();
  m.events.push(
    record(b, m, {
      kind: "Direction",
      target: "desk",
      text: "",
      aim: "Se retirer",
    }),
  );
  const p = plan(b, m)!;
  m.events.push(nextEntry(b, m, p));
  expect(cast(m).find((s) => s.who === "desk")?.present).toBe(false);
  expect(cast(branch(m, 1)).find((s) => s.who === "desk")?.present).toBe(true);
});
test("Une fiche sans dossier peut ouvrir l’échange et deux observateurs savent se taire", () => {
  const { b, m } = fixture();
  b.parts = [];
  m.seats = m.seats.slice(0, 2);
  m.seats.forEach((s) => (s.aim = "Témoigner"));
  const a = plan(b, m)!;
  expect(a.action).toBe("Ouvrir la discussion");
  m.events.push(nextEntry(b, m, a));
  expect(m.events[0].text.trim()).not.toBe("");
});
test("Le même nombre en lettres et en chiffres ne provoque pas de conflit", () => {
  const { b, m } = fixture();
  const line = record(b, m, {
    kind: "Incarnation",
    speaker: "desk",
    text: "Il y a 7 caisses sur le reçu.",
  });
  expect(line.reactions.find((a) => a.who === "dagna")?.response).not.toBe(
    "Conteste",
  );
  expect(line.reactions.find((a) => a.who === "nelo")?.response).toBe(
    "Conteste",
  );
});
test("Les identifiants d’audience erronés sont refusés à l’import", () => {
  const { b, m } = fixture();
  m.events.push(
    record(b, m, { kind: "Direction", target: "desk", text: "Observer" }),
  );
  m.events[0].audience = ["nelo"];
  expect(bookSchema.safeParse(b).success).toBe(false);
});
test("Chaque tour ancre le témoignage dans la voix du locuteur et son droit de parole", () => {
  const { b, m } = fixture();
  const p = plan(b, m, ["desk", "dagna", "witnessPort"], true)!;
  expect(p.c.id).toBe("nelo");
  const tour = () =>
    JSON.parse(
      roundRequest(b, m, p, initialConnection).payload.messages[1].content,
    ).tour;
  expect(tour().locuteur).toBe("Nélo");
  expect(tour().versionPersonnelle.text).toContain("J’ai expédié huit caisses");
  paragraphs(b)[0].known.find((k) => k.who === "nelo")!.share =
    "Garder le silence";
  expect(tour().versionPersonnelle).toBeUndefined();
});
