import { test, expect } from "vitest";
import { bookSchema } from "./model";
import { extendedDemo } from "./durLong";
import { sequence, dropPage } from "./manuscript";
import { secondEdition } from "./durEdition";
import {
  addRemark,
  groups,
  currentMark,
  putDraft,
  issues,
  adopt,
  consequences,
  mapRows,
  makeTasks,
  finish,
  prepare,
  reviewResult,
  protection,
  montage,
} from "./edition";

test("reprise 12 conserve les versions, impressions et travaux en attente, sans démarrer de série", () => {
  const b = extendedDemo(),
    m = b.manuscript,
    p = sequence(m)[0];
  m.mode = "C";
  m.pending.push(p.id);
  p.versions.push({ label: "début", text: "Premier état", time: 111 });
  const old = JSON.parse(JSON.stringify(b));
  old.format = 12;
  delete old.manuscript.edition;
  const migrated = bookSchema.parse(old);
  expect(migrated).toMatchObject({ ...old, format: 14 });
  expect(migrated.manuscript.edition).toMatchObject({
    mode: "B",
    queue: [],
    cards: [],
  });
});

test("Dûr réunit 36 chapitres indépendants et une deuxième édition de travail, jamais publiée d’office", () => {
  const b = secondEdition(),
    m = b.manuscript,
    seq = sequence(m),
    e = m.edition;
  expect(seq.map((p) => p.text)).toEqual(
    sequence(extendedDemo().manuscript).map((p) => p.text),
  );
  expect(groups(m)).toHaveLength(36);
  expect(mapRows(m).filter((r) => r.readings.length)).toHaveLength(36);
  expect(e.mode).toBe("B");
  expect(e.drafts).toHaveLength(4);
  for (const chapter of [0, 14, 32]) {
    const variants = e.drafts.filter((d) =>
      groups(m)[chapter].pages.some((p) => p.id === d.page),
    );
    expect(variants).toHaveLength(chapter === 0 ? 2 : 1);
    for (const d of variants) expect(issues(b, d)).toEqual([]);
  }
  expect(e.cards[0].text).toContain("Dagna");
  expect(e.cards[0].stamp).toBe(currentMark(m, e.cards[0].target));
  expect(bookSchema.parse(JSON.parse(JSON.stringify(b)))).toEqual(b);
  expect(protection(m, seq[2])).toContain("À vérifier");
  const impact = consequences(m, e.drafts[0]);
  expect(impact.some((i) => i.page === seq[96].id)).toBe(true);
  e.drafts[0].text += "Une tout autre version.";
  expect(consequences(m, e.drafts[0])[0].key).not.toEqual(impact[0].key);
});

test("une fiche est datée, les avis périmés sortent de la carte, une fiche protégée ne démarre aucun chantier", () => {
  const m = secondEdition().manuscript,
    p = sequence(m)[0];
  const n = addRemark(m, p.parent, "Soupçon", "Ari");
  n.verdict = "Fausse piste volontaire";
  expect(makeTasks(m, n, p, "scène", ["Narrative"])).toHaveLength(0);
  expect(mapRows(m)[0].readings.length).toBeGreaterThan(0);
  p.text += "!";
  expect(currentMark(m, n.target)).not.toBe(n.stamp);
  expect(mapRows(m)[0].readings).toHaveLength(0);
});

test("l’IA de réécriture reçoit la remarque et les protections, le lecteur ignore toute consigne et la suite", () => {
  const b = secondEdition(),
    m = b.manuscript,
    e = m.edition,
    p = sequence(m)[2],
    card = e.cards[0];
  card.text = "CIBLE PRIVÉE";
  p.notes = "AUTEUR INTERDIT";
  sequence(m)[3].text = "TOME SUIVANT";
  const [job] = makeTasks(m, card, p, "scène", ["Conservatrice"]);
  const request = JSON.stringify(prepare(b, job, "test"));
  expect(request).toContain("CIBLE PRIVÉE");
  expect(request).toContain("À vérifier");
  expect(request).not.toMatch(/AUTEUR INTERDIT|TOME SUIVANT/);
  const draft = e.drafts[0];
  const [a, c] = makeTasks(
    m,
    card,
    p,
    "scène",
    [],
    e.profiles.slice(0, 1),
    draft,
  );
  const payloads = [a, c].map((t) => prepare(b, t, "test"));
  expect(payloads[0].messages[0]).toEqual(payloads[1].messages[0]);
  expect(JSON.stringify(payloads)).not.toMatch(
    /CIBLE PRIVÉE|AUTEUR INTERDIT|TOME SUIVANT|original|réécrit|variante|Fausse piste/i,
  );
  expect(JSON.stringify(payloads[0])).toContain(p.text.slice(0, 52));
  expect(JSON.stringify(payloads[1])).toContain(draft.text.slice(0, 52));
  expect(payloads[0]).not.toEqual(payloads[1]);
});

test("une réponse mal formée reste à traiter, une version modifiée ne peut recevoir d’avis différé", () => {
  const b = extendedDemo(),
    m = b.manuscript,
    e = m.edition,
    p = sequence(m)[0];
  const card = addRemark(m, p.parent, "Que devient le pot ?", "Alice");
  const [job] = makeTasks(m, card, p, "scène", [], e.profiles.slice(0, 1));
  e.queue.push(job);
  expect(() => finish(b, job, "Tout va bien", "test")).toThrow();
  expect(e.queue).toHaveLength(1);
  const result = JSON.stringify({
    avis: "Je cherche encore le pot.",
    notes: [85, 30, 10, 75, 25, 10, 50, 80],
    mystere: "ouvert",
  });
  expect(reviewResult(result).notes[0]).toBe(85);
  expect(() => reviewResult(result.replace("85", "108"))).toThrow();
  p.text += "modifié";
  expect(() => finish(b, job, result, "test")).toThrow();
  expect(e.readings).toHaveLength(0);
});

test("A reste manuel, B cible un extrait et C respecte les scènes protégées du tome", () => {
  const b = extendedDemo(),
    m = b.manuscript,
    e = m.edition,
    p = sequence(m)[0],
    card = addRemark(m, p.parent, "Trop long", "Claire");
  const before = p.text;
  e.mode = "A";
  expect(makeTasks(m, card, p, "scène", ["Narrative"])).toHaveLength(0);
  e.mode = "B";
  expect(makeTasks(m, card, p, "tome", ["Narrative"])).toHaveLength(0);
  const [job] = makeTasks(
    m,
    card,
    p,
    "passage",
    ["Narrative"],
    [],
    undefined,
    [2, 6],
  );
  e.queue.push(job);
  finish(b, job, "modif", "test");
  expect(p.text).toBe(before);
  expect(e.drafts[0].text).toEqual(
    before.slice(0, 2) + "modif" + before.slice(6),
  );
  e.mode = "C";
  p.status = "Validée";
  sequence(m)[1].draft = "Autre texte";
  expect(
    makeTasks(m, card, p, "tome", ["Narrative", "Émotionnelle"]),
  ).toHaveLength(68);
  expect(adopt(b, e.drafts[0])).toBe(false);
});

test("le montage conserve les textes, verrouille les versions décalées et restaure par l’historique", () => {
  const b = extendedDemo(),
    m = b.manuscript,
    p = sequence(m)[0],
    card = addRemark(m, p.id, "Une nuance", "Luc");
  const original = p.text,
    a = putDraft(m, card, p, "Émotionnelle", "Un\n\nDeux"),
    c = putDraft(m, card, p, "Narrative", "Trois\n\nQuatre");
  expect(montage([a.text, c.text], [0, 1])).toBe("Un\n\nQuatre");
  expect(adopt(b, a)).toBe(true);
  expect(p.versions.at(-1)?.text).toBe(original);
  expect(p.text).toBe(a.text);
  expect(adopt(b, c)).toBe(false);
  dropPage(m, p.id);
  expect(adopt(b, a)).toBe(false);
  expect(bookSchema.safeParse(b).success).toBe(true);
});

test("la détection des révélations futures bloque aussi une variante modifiée à la main", () => {
  const b = extendedDemo(),
    m = b.manuscript,
    p = sequence(m)[0],
    card = addRemark(m, p.id, "Plus de tension", "Luc");
  sequence(m)[12].reveals = "Un secret très précis";
  const d = putDraft(m, card, p, "Libre", "Un secret très précis");
  expect(issues(b, d).join(" ")).toMatch(/Révélation/);
  expect(adopt(b, d)).toBe(false);
});

test("C peut enchaîner une double lecture sur le brouillon, sans partager les consignes ni publier", () => {
  const b = extendedDemo(),
    m = b.manuscript,
    e = m.edition,
    p = sequence(m)[0],
    c = addRemark(m, p.parent, "Remarque privée", "Luc");
  e.mode = "C";
  const [job] = makeTasks(m, c, p, "scène", ["Narrative"]);
  e.queue.push({ ...job, reread: e.profiles[2] });
  const original = p.text;
  const draft = finish(
    b,
    e.queue[0],
    "Un morceau de fil pendait là.",
    "Modèle A",
  );
  expect(e.queue.map((t) => t.side)).toEqual(["initial", "montage"]);
  expect(bookSchema.parse(b).manuscript.edition.queue[0].profile?.name).toBe(
    "Sentimental",
  );
  const response = JSON.stringify({
    avis: "Je cherche la blouse.",
    notes: [78, 50, 45, 95, 40, 5, 50, 75],
    mystere: "ouvert",
  });
  finish(b, e.queue[0], response, "Lecteur A");
  expect(() => finish(b, e.queue[0], response, "Lecteur B")).toThrow(
    /même modèle/,
  );
  expect(JSON.stringify(prepare(b, e.queue[0], "Lecteur A"))).not.toContain(
    "Remarque privée",
  );
  draft!.text += "Changement après lecture.";
  expect(() => finish(b, e.queue[0], response, "Lecteur A")).toThrow(/modifié/);
  expect(p.text).toBe(original);
});

test("l’atelier Étoffer conserve lui aussi les ambiguïtés et les fausses pistes, le témoin les ignore", async () => {
  const { workRequest, planJobs } = await import("./literature");
  const b = secondEdition(),
    m = b.manuscript,
    p = sequence(m)[2];
  planJobs(m, p, "scène");
  const job = m.studio.jobs[0];
  expect(JSON.stringify(workRequest(b, job, "test"))).toContain(
    "cause de la mort de Dagna hors champ",
  );
  expect(
    JSON.stringify(workRequest(b, { ...job, voice: "Lecteur témoin" }, "test")),
  ).not.toContain("hors champ");
});

test("un ajout à la fin d’un long chapitre reste visible en lecture à l’aveugle", () => {
  const b = extendedDemo(),
    m = b.manuscript,
    p = sequence(m)[2],
    e = m.edition;
  p.text = "a".repeat(22000);
  const card = addRemark(m, p.parent, "Pli", "Claire");
  const d = putDraft(m, card, p, "Narrative", p.text + "DÉTAIL FINAL");
  const [original, version] = makeTasks(
    m,
    card,
    p,
    "scène",
    [],
    e.profiles.slice(0, 1),
    d,
  );
  expect(JSON.stringify(prepare(b, original, "modèle"))).not.toContain(
    "DÉTAIL FINAL",
  );
  expect(JSON.stringify(prepare(b, version, "modèle"))).toContain(
    "DÉTAIL FINAL",
  );
});
