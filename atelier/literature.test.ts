import { test, expect } from "vitest";
import { bookSchema } from "./model";
import { novelDemo } from "./durNovel";
import { sequence, dropPage } from "./manuscript";
import {
  readerRequest,
  memorize,
  applicable,
  warnings,
  recordReport,
  reportsFor,
  planJobs,
  workload,
  acceptEdit,
  finishJob,
  workRequest,
  extractEntries,
} from "./literature";
test("une copie 11 conserve pages, versions, file et mode", () => {
  const b = novelDemo(),
    m = b.manuscript;
  m.mode = "C";
  m.pending.push(sequence(m)[0].id);
  const old = JSON.parse(JSON.stringify(b));
  old.format = 11;
  delete old.manuscript.studio;
  const next = bookSchema.parse(old);
  expect(next).toMatchObject({ ...old, format: 14 });
  expect(next.manuscript.studio.jobs).toEqual([]);
});
test("lecture sans coulisses ni suite et hypothèses caduques en cas de réécriture", () => {
  const b = novelDemo(),
    m = b.manuscript,
    [p, q, r] = sequence(m);
  p.brief = p.notes = p.summary = "CACHETTE";
  r.text = "SPOILER";
  m.studio.synopsis = "CACHETTE";
  recordReport(m, q, "Théorie du quai", "Test");
  const ask = () => JSON.stringify(readerRequest(m, q, "test"));
  expect(ask()).toContain("béquilles");
  expect(ask()).not.toMatch(/SPOILER|CACHETTE/);
  expect(JSON.stringify(readerRequest(m, sequence(m)[3], "test"))).toContain(
    "Théorie du quai",
  );
  expect(
    JSON.stringify(readerRequest(m, sequence(m)[3], "test")),
  ).not.toContain("béquilles");
  p.text += "?";
  expect(reportsFor(m)[0].stale).toBe(true);
  expect(
    JSON.stringify(readerRequest(m, sequence(m)[3], "test")),
  ).not.toContain("Théorie du quai");
});
test("un souvenir hérité reste à sa date, en deçà de la révélation et du secret", () => {
  const m = novelDemo().manuscript,
    [p, q, r, , , z] = sequence(m);
  const e = memorize(m, p, "La poche", "DOUBLURE");
  e.shared = true;
  e.status = "Fait établi";
  e.payoff = z.id;
  expect(applicable(m, q)).toContain(e);
  expect(applicable(m, r)).not.toContain(e);
  e.status = "Secret d’auteur";
  expect(applicable(m, q)).not.toContain(e);
  e.status = "Fait établi";
  p.text += "!";
  expect(applicable(m, q)).not.toContain(e);
  expect(warnings(m, e).join(" ")).toMatch(/modifi/);
  dropPage(m, z.id);
  expect(warnings(m, e).join(" ")).toMatch(/absent/);
});
test("propositions isolées du canon et de la prose, comparaison et restauration précises", () => {
  const b = novelDemo(),
    m = b.manuscript,
    [p] = sequence(m),
    before = p.text;
  planJobs(m, p, "passage", [2, 4]);
  const job = m.studio.jobs[0];
  expect(JSON.stringify(workRequest(b, job, "test"))).toContain(
    before.slice(2, 4),
  );
  finishJob(b, job, "NOUVEAU", "test");
  expect(p.text).toBe(before);
  const proposal = m.studio.edits[0];
  p.text += "!";
  expect(acceptEdit(m, proposal)).toBe(false);
  p.text = before;
  expect(acceptEdit(m, proposal)).toBe(true);
  expect(p.text).toBe(before.slice(0, 2) + "NOUVEAU" + before.slice(4));
  expect(p.versions.at(-1)?.text).toBe(before);
  const [entry] = extractEntries(
    m,
    p,
    '[{"titre":"Faux","texte":"FAUSSE PISTE","statut":"Fait établi"}]',
  );
  expect(entry.status).toBe("Invention proposée");
  expect(entry.shared).toBe(false);
});
test("C garde les pages validées, sept intervenants et une seule lecture à la fin de chaque chapitre", () => {
  const b = novelDemo(),
    m = b.manuscript,
    [p] = sequence(m);
  m.mode = "C";
  p.status = "Validée";
  m.studio.pipeline = true;
  planJobs(m, p, "roman");
  const list = m.studio.jobs;
  expect(list.filter((j) => j.voice === "Lecteur témoin")).toHaveLength(36);
  expect(list.some((j) => j.page === p.id)).toBe(false);
  expect(new Set(list.map((j) => j.voice)).size).toBe(7);
  expect(bookSchema.parse(b)).toEqual(b);
});
import { extendedDemo } from "./durLong";
import { taskIssue, workingCopy } from "./literature";
test("les trois tomes gardent toutes les scènes et une nouvelle scène dans chacun des 36 chapitres", () => {
  const initial = sequence(novelDemo().manuscript),
    b = extendedDemo(),
    m = b.manuscript,
    seq = sequence(m);
  expect(seq).toHaveLength(108);
  expect(seq.filter((_, i) => i % 3 !== 1).map((q) => q.text)).toEqual(
    initial.map((q) => q.text),
  );
  expect(
    new Set(seq.filter((_, i) => i % 3 === 1).map((x) => x.parent)).size,
  ).toBe(36);
  expect(bookSchema.parse(JSON.parse(JSON.stringify(b)))).toEqual(b);
  const clue = m.studio.entries.find((x) => x.title === "Le huit de Nélo")!;
  expect(seq.findIndex((q) => q.id === clue.payoff)).toBe(89);
  expect(applicable(m, seq[0])).not.toContain(clue);
  expect(applicable(m, seq[89])).toContain(clue);
});
test("les analyses voient la variante, le lecteur ignore les consignes, le roman ne bouge pas", () => {
  const b = extendedDemo(),
    m = b.manuscript,
    p = sequence(m)[0];
  const original = p.text;
  m.studio.pipeline = true;
  planJobs(m, p, "scène");
  const submit = (text: string) =>
    finishJob(b, m.studio.jobs[0], text, "local");
  submit("PLAN_SECRET");
  submit("DIALOGUE_PROVISOIRE");
  expect(JSON.stringify(workRequest(b, m.studio.jobs[0], "test"))).toContain(
    "PLAN_SECRET",
  );
  submit("TEXTE_NOUVEAU");
  expect(JSON.stringify(workRequest(b, m.studio.jobs[0], "test"))).toContain(
    "TEXTE_NOUVEAU",
  );
  submit("RAS");
  submit("RAS");
  submit("RAS");
  const q = JSON.stringify(workRequest(b, m.studio.jobs[0], "test"));
  expect(q).toContain("TEXTE_NOUVEAU");
  expect(q).not.toMatch(/PLAN_SECRET|DIALOGUE_PROVISOIRE|RAS/);
  submit("Question");
  expect(p.text).toBe(original);
  expect(reportsFor(m).find((r) => r.page === p.id)?.stale).toBe(true);
  expect(reportsFor(workingCopy(m)).find((r) => r.page === p.id)?.stale).toBe(
    false,
  );
});
test("une contradiction stoppe la file et le lecteur ne reçoit pas la fuite", () => {
  const b = novelDemo(),
    m = b.manuscript,
    p = sequence(m)[0];
  m.studio.pipeline = true;
  p.hidden = "LE_SECRET";
  planJobs(m, p, "chapitre");
  const go = (t: string) => finishJob(b, m.studio.jobs[0], t, "local");
  go("a");
  go("b");
  expect(go("LE_SECRET")).toBe(true);
  expect(taskIssue(m, m.studio.jobs[0])).toContain("vérifier");
  expect(sequence(workingCopy(m))[0].text).toBe(p.text);
});
test("une insertion reste dans le bon chapitre et n’écrase aucune scène", () => {
  const b = novelDemo(),
    m = b.manuscript,
    [p, next] = sequence(m);
  m.studio.direction = "Scène intermédiaire";
  planJobs(m, p, "scène");
  finishJob(b, m.studio.jobs[0], "Interlude", "local");
  expect(acceptEdit(m, m.studio.edits[0])).toBe(true);
  expect(sequence(m).slice(0, 3)).toEqual([
    p,
    expect.objectContaining({ text: "Interlude", parent: p.parent }),
    next,
  ]);
  expect(bookSchema.parse(b)).toEqual(b);
});
test("une fiche extraite sur le début du chapitre devient caduque si la première scène change", () => {
  const m = novelDemo().manuscript,
    [p, q] = sequence(m);
  const [entry] = extractEntries(
    m,
    q,
    '[{"titre":"Liste","texte":"Éline reçoit des objets."}]',
  );
  p.text += "!";
  expect(warnings(m, entry)).toContain(
    "Source modifiée · vérifier les reprises",
  );
});
test("une scène trop longue n’est jamais tronquée pour remplacer le texte intégral", () => {
  const m = novelDemo().manuscript,
    p = sequence(m)[0];
  p.text = "abc".repeat(3000);
  planJobs(m, p, "scène");
  expect(taskIssue(m, m.studio.jobs[0])).toMatch(/sélectionnez/i);
});
test("le relevé automatique de fin de chapitre demande une décision et conserve la file si le modèle répond mal", () => {
  const b = novelDemo(),
    m = b.manuscript,
    p = sequence(m)[0];
  m.studio.collect = true;
  planJobs(m, p, "chapitre");
  const go = (t: string) => finishJob(b, m.studio.jobs[0], t, "test");
  go("Une scène");
  go("Une suite");
  expect(m.studio.jobs[0].extract).toBe(true);
  expect(JSON.stringify(workRequest(b, m.studio.jobs[0], "test"))).toContain(
    "Une suite",
  );
  expect(() => go("Fausse réponse")).toThrow();
  expect(m.studio.jobs).toHaveLength(1);
  go('[{"titre":"La suite","texte":"Une scène"}]');
  expect(m.studio.entries.at(-1)).toMatchObject({
    status: "Invention proposée",
    shared: false,
  });
  expect(m.studio.jobs).toHaveLength(0);
});
test("un parcours relu depuis le JSON n’embarque pas les préparations du précédent", () => {
  const b = novelDemo(),
    m = b.manuscript,
    p = sequence(m)[0];
  m.studio.pipeline = true;
  planJobs(m, p, "scène");
  finishJob(b, m.studio.jobs[0], "PLAN_REJETÉ", "local");
  expect(bookSchema.parse(JSON.parse(JSON.stringify(b)))).toEqual(b);
  m.studio.jobs = [];
  planJobs(m, p, "scène");
  expect(
    JSON.stringify(workRequest(b, m.studio.jobs[0], "local")),
  ).not.toContain("PLAN_REJETÉ");
});

test("le décompte avant envoi est sans effet et correspond à la file préparée", () => {
  const m = novelDemo().manuscript,
    [first, second] = sequence(m);
  m.mode = "C";
  m.studio.pipeline = true;
  m.studio.collect = true;
  second.status = "Validée";
  const copy = structuredClone(m);
  const total = workload(m, first, "roman");
  expect(m).toEqual(copy);
  expect(total.scenes).toBe(sequence(m).length - 1);
  planJobs(m, first, "roman");
  expect(total.requests).toBe(m.studio.jobs.length);
  expect(workload(m, first, "roman")).toEqual({ scenes: 0, requests: 0 });
  m.studio.jobs = [];
  m.mode = "B";
  expect(workload(m, first, "roman").requests).toBe(0);
  expect(workload(m, second, "scène").requests).toBe(0);
  expect(workload(m, first, "passage")).toEqual({ scenes: 1, requests: 8 });
});
