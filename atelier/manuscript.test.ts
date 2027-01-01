import { test, expect } from "vitest";
import { blank, bookSchema, newCard } from "./model";
import {
  appendPage,
  sequence,
  duplicate,
  relocate,
  dropPage,
  checks,
  applyText,
  readerFacts,
  prepareRun,
  storeDraft,
} from "./manuscript";
import { publication, docx } from "./publication";
import { novelDemo } from "./durNovel";
import { authorRequest, playback, localDraft } from "./writing";

function story() {
  const b = blank("Dûr"),
    m = b.manuscript;
  const t = appendPage(m, "Tome", "", "Livre");
  const h = appendPage(m, "Chapitre", t.id, "Le port");
  const a = appendPage(m, "Scène", h.id, "Retour");
  const c = appendPage(m, "Scène", h.id, "Le départ");
  a.at = 10;
  c.at = 1;
  return { b, m, t, h, a, c };
}
test("format 10 relu, pas de réécriture rétroactive et B par défaut", () => {
  const b = blank("Anciens récits");
  const old = { ...b, format: 10, manuscript: undefined };
  const copy = bookSchema.parse(old);
  expect(copy.format).toBe(12);
  expect(copy.manuscript.mode).toBe("B");
  expect(copy.manuscript.pages).toEqual([]);
  expect(bookSchema.parse(JSON.parse(JSON.stringify(copy)))).toEqual(copy);
});
test("déplacer, copier, supprimer une branche sans confondre temps et ordre de lecture", () => {
  const { m, b, h, t, a, c } = story();
  expect(sequence(m).map((x) => x.at)).toEqual([10, 1]);
  const other = duplicate(m, h.id)!;
  expect(sequence(m)).toHaveLength(4);
  expect(sequence(m)[2].id).not.toBe(a.id);
  relocate(m, c.id, other.id);
  expect(sequence(m).at(-1)?.id).toBe(c.id);
  dropPage(m, h.id);
  expect(sequence(m)).toHaveLength(3);
  expect(bookSchema.parse(b)).toEqual(b);
  t.parent = other.id;
  expect(bookSchema.safeParse(b).success).toBe(false);
});
test("un souvenir futur et un indice donné en avance sont signalés sans interdire un flashback", () => {
  const { b, m, a, c } = story();
  a.text = "Il a lu le registre bleu.";
  c.reveals = "registre bleu";
  a.needs = "le mandat";
  c.reveals += "\nle mandat";
  expect(checks(b, a).join(" ")).toContain("registre bleu");
  expect(checks(b, a).join(" ")).toContain("le mandat");
  relocate(m, a.id, c.parent);
  expect(readerFacts(m, a)).toContain("registre bleu");
  expect(checks(b, a)).toEqual([]);
});
test("C conserve ses points de reprise et protège les textes validés", () => {
  const { m, a, c } = story();
  a.text = "Ancienne version";
  c.status = "Validée";
  m.mode = "C";
  prepareRun(m, "roman", a, 1);
  expect(m.pending).toEqual([a.id]);
  storeDraft(m, a.id, "Brouillon");
  expect(m.pending).toEqual([]);
  expect(a.text).toBe("Ancienne version");
  applyText(a, a.draft, "Modèle");
  expect(a.versions[0].text).toBe("Ancienne version");
});
test("notes, coulisses et autres scènes ne partent ni à l’IA ni dans les livres", () => {
  const { b, m, a, c } = story();
  a.notes = a.hidden = a.draft = "SECRET";
  c.text = "FUTUR";
  a.text = "Il pleut & il vente.";
  a.source = "SECRET";
  a.title = "Titre interne";
  const msg = JSON.stringify(authorRequest(b, a, "Narrateur", "test"));
  expect(msg).not.toMatch(/SECRET|FUTUR/);
  const md = publication(m, "Mon roman");
  expect(md).toContain("Il pleut");
  expect(md).not.toMatch(/SECRET|Titre interne/);
  const word = new TextDecoder().decode(docx(m, "Mon roman"));
  expect(word).toContain("Il pleut &amp;");
  expect(word).not.toMatch(/SECRET|Titre interne/);
});
test("la répétition est isolée et reprend les voix à la bonne date", () => {
  const { b, a } = story();
  b.cards.push(newCard("Lou"), newCard("Sam"));
  a.cast = b.cards.map((c) => ({
    who: c.id,
    name: c.name,
    goal: "",
    privateGoal: "CACHÉ",
    state: "",
    emotion: "Calme",
  }));
  const base = structuredClone(b);
  const { meeting } = playback(b, a);
  expect(meeting.frame?.at).toBe(10);
  expect(meeting.frame?.policy).toBe("Bac à sable");
  expect(localDraft(b, a, "Dialoguiste")).toContain("—");
  expect(
    JSON.stringify(authorRequest(b, a, "Dialoguiste", "modele")),
  ).not.toContain("CACHÉ");
  expect(b).toEqual(base);
});
test("Les mémoires de Dûr en trois tomes et trente-six chapitres indépendants", () => {
  const b = novelDemo(),
    m = b.manuscript;
  expect(m.pages.filter((p) => p.kind === "Tome")).toHaveLength(3);
  expect(m.pages.filter((p) => p.kind === "Chapitre")).toHaveLength(36);
  expect(sequence(m).length).toBeGreaterThanOrEqual(72);
  expect(sequence(m).every((p) => p.text.trim())).toBe(true);
  expect(bookSchema.parse(JSON.parse(JSON.stringify(b)))).toEqual(b);
});
test("le lecteur témoin ne connaît que les paragraphes déjà lus", () => {
  const { b, a, c } = story();
  a.text = "Brume du port.";
  a.summary = "Aparté";
  a.brief = "Aparté";
  c.text = "Le meurtrier était là.";
  const req = JSON.stringify(authorRequest(b, a, "Lecteur témoin", "test"));
  expect(req).toContain("Brume du port");
  expect(req).not.toMatch(/meurtrier|Aparté|Retour|départ/);
});
test("la file C reprend après une relecture du projet, en sautant les propositions B et les textes validés", () => {
  const { b, m, a, c } = story();
  a.draft = "Non approuvé";
  m.mode = "C";
  prepareRun(m, "chapitre", a, 1);
  const after = bookSchema.parse(JSON.parse(JSON.stringify(b))).manuscript;
  expect(after.pending).toEqual([c.id]);
  storeDraft(after, c.id, "Premier jet");
  expect(sequence(after)[1]).toMatchObject({
    text: "Premier jet",
    summary: "Premier jet",
    status: "Brouillon",
  });
  expect(sequence(after)[0].draft).toBe("Non approuvé");
});
test("sur le quai, Éline ne connaît la signature qu’après sa lecture du reçu", () => {
  const b = novelDemo(),
    p = sequence(b.manuscript).find((x) => x.title === "Les enveloppes")!;
  p.at = 12853;
  p.text =
    "J’ai lu le reçu. Dagna a signé tout en bas et la huitième ligne est vide.";
  expect(checks(b, p).join()).toContain("Témoignage futur");
  p.text = "";
  expect(
    JSON.stringify(authorRequest(b, p, "Dialoguiste", "modele")),
  ).not.toContain("Dagna a signé tout en bas");
  p.at = 12854;
  expect(
    JSON.stringify(authorRequest(b, p, "Dialoguiste", "modele")),
  ).toContain("Dagna a signé tout en bas");
});
