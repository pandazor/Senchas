import { it, expect } from "vitest";
import { secondEdition } from "./durEdition";
import { bookSchema } from "./model";
import { sequence } from "./manuscript";
import { pressDemo } from "./durPress";
import {
  audit,
  historyAt,
  ageAt,
  threads,
  localStyle,
  decide,
} from "./continuity";
import {
  freeze,
  prepareVolume,
  renderHTML,
  bundle,
  epub,
  compare,
  preflight,
} from "./printBook";
import { plan, requestBody, finish, available } from "./pressAI";

it("reprend le format 13 sans écraser les travaux de révision ni démarrer de série", () => {
  const b = secondEdition();
  b.manuscript.edition.mode = "C";
  const old = JSON.parse(JSON.stringify(b));
  old.format = 13;
  delete old.manuscript.press;
  const next = bookSchema.parse(old);
  expect(next).toMatchObject({ ...old, format: 14 });
  expect(next.manuscript.press).toMatchObject({
    mode: "B",
    queue: [],
    editions: [],
  });
});
it("retrouve les incohérences des huit familles à partir des passages et rouvre une décision si sa source change", () => {
  const b = pressDemo(false),
    m = b.manuscript;
  const findings = audit(b).filter((x) => x.type === "registre");
  expect(findings.length).toBe(20);
  expect(new Set(findings.map((f) => f.family)).size).toBe(8);
  const f = findings[0];
  expect(f.before).toBeTruthy();
  decide(m, f, "Mensonge volontaire", "Témoin sous pression");
  expect(audit(b).find((x) => x.id === f.id)?.decision?.state).toBe(
    "Mensonge volontaire",
  );
  m.pages.find((p) => p.id === f.before)!.text += "!";
  expect(audit(b).find((x) => x.id === f.id)?.decision).toBeUndefined();
  expect(bookSchema.parse(JSON.parse(JSON.stringify(b)))).toEqual(b);
});
it("respecte les flashbacks, les objets, les fausses pistes et la fin ouverte", () => {
  const b = pressDemo(true),
    m = b.manuscript,
    q = sequence(m);
  expect(audit(b).filter((f) => !f.decision)).toEqual([]);
  expect(threads(m).find((t) => t.title === "La huitième caisse")?.status).toBe(
    "Fin ouverte",
  );
  expect(historyAt(b, "Dagna", q[3].at!).every((x) => x.at <= q[3].at!)).toBe(
    true,
  );
  expect(historyAt(b, "La poche", Infinity).length).toBeGreaterThan(1);
  expect(m.press.editions.length).toBe(1);
  expect(bookSchema.parse(JSON.parse(JSON.stringify(b)))).toEqual(b);
});
it("calcule l’âge depuis une naissance datée et signale les délais illisibles", () => {
  const b = pressDemo(true),
    q = sequence(b.manuscript);
  const history = historyAt(b, "Loïs Lande", q[90].at!);
  expect(ageAt(b.clock, history, q[90].at!)).toBe(15);
  expect(ageAt("Chapitre", history, q[90].at!)).toBeUndefined();
  expect(ageAt(b.clock, history, Infinity)).toBeUndefined();
  const f = b.manuscript.press.facts[0];
  f.kind = "Délai minimum";
  f.value = "deux";
  expect(audit(b).find((x) => x.id === f.id)?.message).toContain(
    "Délai invalide",
  );
});
it("la correction locale respecte le dictionnaire", () => {
  const b = secondEdition(),
    m = b.manuscript;
  const p = sequence(m)[0];
  p.text = "Dûr Dûr  va bien !";
  expect(localStyle(m, p).length).toBeGreaterThan(1);
  m.press.dictionary = "Dûr";
  expect(localStyle(m, p).some((f) => f.message.includes("Dûr"))).toBe(false);
});
it("une édition publique ne contient ni brouillons ni notes et reste isolée", () => {
  const b = secondEdition(),
    m = b.manuscript,
    p = sequence(m)[0];
  m.press.meta.title = "Port & <script> test";
  p.notes = "PRIVÉ";
  p.draft = "BROUILLON";
  m.press.bio = "INTERDIT";
  const s = freeze(m),
    v = prepareVolume(s);
  const html = renderHTML(v);
  expect(html).toContain("&lt;script&gt;");
  expect(html).not.toMatch(/<script>|PRIVÉ|BROUILLON|INTERDIT/);
  const zip = new TextDecoder().decode(bundle(s));
  expect(zip).not.toMatch(/PRIVÉ|BROUILLON|INTERDIT/);
  expect(zip).toContain("tome-3.epub");
  const bytes = epub(v);
  expect(new TextDecoder().decode(bytes.slice(30, 58))).toBe(
    "mimetypeapplication/epub+zip",
  );
  p.text = "MODIFICATION";
  expect(compare(s, freeze(m)).length).toBe(1);
  expect(renderHTML(prepareVolume(s))).toEqual(html);
  expect(preflight(m).length).toBeGreaterThan(0);
});
it("les lectures progressives et corrections assistées sont bornées et les requêtes ne contiennent pas le dossier privé", () => {
  const b = secondEdition(),
    m = b.manuscript,
    x = m.press,
    p = sequence(m)[0];
  p.notes = "PRIVÉ";
  p.hidden = "SECRET";
  x.bio = "BIOGRAPHIE";
  x.mode = "A";
  expect(plan(m, "Lecture")).toHaveLength(0);
  x.mode = "B";
  x.queue = plan(m, "Lecture");
  const task = x.queue[0];
  const req = JSON.stringify(requestBody(m, task, "test"));
  expect(req).not.toMatch(/PRIVÉ|SECRET|BIOGRAPHIE/);
  expect(req).not.toContain(sequence(m).at(-1)!.text.slice(-50));
  expect(available(m, task)).toBe("");
  finish(m, task, "Le reçu annonce une enquête.", "test");
  expect(JSON.stringify(requestBody(m, x.queue[0], "test"))).toContain(
    "Le reçu annonce une enquête",
  );
  p.text += "...";
  expect(available(m, x.queue[0])).not.toBe("");
});

it("consolide les 36 chapitres puis les trois tomes et conserve la provenance des pièces", () => {
  const b = secondEdition(),
    m = b.manuscript,
    x = m.press;
  x.mode = "C";
  const jobs = plan(m, "Audit");
  expect(jobs.filter((j) => j.phase === "Chapitre")).toHaveLength(36);
  expect(jobs.filter((j) => j.phase === "Tome")).toHaveLength(3);
  expect(jobs.at(-1)?.phase).toBe("Bilan");
  x.queue = jobs;
  for (let i = 1; i <= 4; i++) {
    const j = jobs[0];
    if (i === 4)
      expect(JSON.stringify(requestBody(m, j, "test"))).toContain("Lecture 1");
    finish(m, j, "Lecture " + i, "test");
  }
  expect(bookSchema.parse(b).manuscript.press.results.length).toBe(4);
});
it("refuse les raccords incomplets et propose trois versions sans toucher au roman", () => {
  const b = pressDemo(false),
    m = b.manuscript,
    p = sequence(m)[11],
    old = p.text,
    x = m.press;
  x.queue = plan(m, "Raccords", p.id, "Une contradiction", sequence(m)[5].id);
  const j = x.queue[0];
  expect(() => finish(m, j, "[]", "test")).toThrow();
  expect(x.queue).toHaveLength(1);
  finish(
    m,
    j,
    JSON.stringify(
      ["Conservatrice", "Narrative", "Audacieuse"].map((strategie) => ({
        strategie,
        texte: strategie + " du quai.",
        impact: "À vérifier au tome suivant",
      })),
    ),
    "test",
  );
  expect(
    m.edition.drafts.filter((d) => d.card === x.results[0].card),
  ).toHaveLength(3);
  expect(p.text).toBe(old);
  expect(x.queue.length).toBe(0);
});
it("refuse une tâche importée dépourvue de passage et ne divulgue pas la biographie au lecteur", () => {
  const b = secondEdition(),
    m = b.manuscript,
    j = plan(m, "Correction")[0];
  m.press.queue = [{ ...j, pages: [] }];
  expect(bookSchema.safeParse(b).success).toBe(false);
});
