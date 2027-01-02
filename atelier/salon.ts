import { bookSchema, paragraphs, type Book, type Reading } from "./model";
import { asOf, actorAt } from "./story";
import type { Exchange } from "./cortex";
export function readingBook(
  book: Book,
  data: Exchange,
  chapters: string[],
): Book {
  const count = chapters.length;
  const people = data.personnages || [];
  const cast = people.map((p, i) => {
    const who = book.cards[i].id;
    const dates = [
      ...(p.etapes || []).map((e) => e.date),
      ...paragraphs(book).flatMap((f) =>
        f.known.filter((k) => k.who === who).map((k) => k.learned || 1),
      ),
      ...(p.source?.matchAll(/Chapitre (\d+)/gi) || []),
    ]
      .map((x) => (typeof x === "number" ? x : Number(x[1])))
      .filter((t) => t > 0 && t <= count);
    const first = dates.length ? Math.min(...dates) : 1;
    const last = dates.length ? Math.max(...dates) : first;
    return {
      who,
      first,
      last,
      aliases: p.alias || [],
      team: book.cards
        .filter((c) => c.story.members.some((m) => m.who === who))
        .map((c) => c.id),
    };
  });
  return bookSchema.parse({
    ...book,
    format: 22,
    reading: { chapters, ceiling: count, cast, threads: [] },
  });
}
export function readerView(book: Book, at: number): Book {
  const r = book.reading!;
  const limit = Math.max(1, Math.min(at, r.ceiling));
  const cut = asOf(book, limit);
  const visible = new Set(
    r.cast.filter((x) => x.first <= limit).map((x) => x.who),
  );
  // Construire une projection de lecture, sans notes ni preuves de l’auteur.
  const cards = book.cards
    .filter((c) => visible.has(c.id))
    .map((c) => {
      const a = actorAt(c, limit);
      return {
        ...a,
        note: "",
        answers: [],
        story: {
          ...a.story,
          secret: "",
          stages: (a.story.stages || []).filter((s) => s.at <= limit),
        },
      };
    });
  return {
    ...cut,
    reading: undefined,
    cards,
    scenes: [],
    campaigns: undefined,
    meetings: [],
    worlds: [],
    links: book.links
      .filter(
        (x) =>
          visible.has(x.from) &&
          visible.has(x.to) &&
          (x.since || 0) <= limit &&
          !x.secret,
      )
      .map((x) => ({ ...x, note: "" })),
    feelings: book.feelings.filter((x) => (x.since || 0) <= limit),
    timeline: book.timeline.filter((x) => (x.at ?? x.period) <= limit),
    sources: book.sources
      .filter((x) => x.everyone && x.share && (x.at || 0) <= limit)
      .map((x) => ({ ...x, origin: "Chapitre " + x.at })),
    tracks: book.tracks.map((t) => ({
      ...t,
      rows: t.rows.filter((x) => x.at <= limit),
    })),
    parts: cut.parts.map((p) => ({
      ...p,
      chapters: p.chapters.map((c) => ({
        ...c,
        paragraphs: c.paragraphs.filter((f) => f.known.length > 0),
      })),
    })),
  };
}
export type Thread = Reading["threads"][number];
import {
  prepare,
  requestFor,
  type Connection,
  type Situation,
} from "./inference";
import { draftMeeting, invitation, baseline } from "./round";
import { canTell, spokenFact, cite } from "./model";
import { norm } from "./cortex";

export function makeTable(
  b: Book,
  at: number,
  freedom: Thread["freedom"],
  ids: string[],
  place: string,
  topic: string,
) {
  const m = draftMeeting(b);
  m.title = topic.trim() || "Le cercle de lecture";
  m.topic = topic.trim() || "Que retenez-vous des derniers événements ?";
  m.place = place;
  m.period = at;
  m.frame = { at, freedom, policy: "Bac à sable", occasion: topic };
  m.seats = b.cards
    .filter((c) => c.agent && ids.includes(c.id))
    .map(invitation);
  if (m.seats.length < 2)
    throw Error("Choisissez au moins deux invités disponibles.");
  m.bonds = baseline(b, m);
  return m;
}
const words = (s: string) =>
  Array.from(
    new Set(
      norm(s)
        .split(" ")
        .filter(
          (x) =>
            x.length > 2 &&
            ![
              "les",
              "des",
              "une",
              "que",
              "qui",
              "quel",
              "vous",
              "est",
              "pour",
              "dans",
              "sur",
              "par",
              "ton",
              "tes",
              "nos",
              "elle",
              "sais",
              "avec",
              "quoi",
            ].includes(x),
        ),
    ),
  );
// Index reconstruit uniquement sur les versions accessibles de ce point de vue.
export function indexFor(view: Book, who: string, trusted: boolean) {
  const list = paragraphs(view)
    .filter((f) => canTell(f, who, trusted, true))
    .map((f) => ({
      text: spokenFact(f, who),
      source: cite(f.known.find((k) => k.who === who)!),
      memory: f.id,
    }));
  const seen = new Set(list.map((f) => norm(f.text)));
  for (const s of view.sources) {
    if (!s.everyone || !s.share || seen.has(norm(s.text))) continue;
    list.push({ text: s.text, source: s.origin, memory: s.id });
    seen.add(norm(s.text));
  }
  const index = new Map<string, number[]>();
  list.forEach((f, i) => {
    for (const term of words(f.text)) {
      const row = index.get(term) || [];
      row.push(i);
      index.set(term, row);
    }
  });
  return (q: string) => {
    const scores = new Map<number, number>();
    for (const term of words(q)) {
      const hits = index.get(term) || [];
      for (const n of hits)
        scores.set(n, (scores.get(n) || 0) + 1 / hits.length);
    }
    return [...scores].sort((a, b) => b[1] - a[1]).map(([i]) => list[i]);
  };
}
export function forChat(
  view: Book,
  t: Thread,
  question: string,
  cfg: Connection,
  search = indexFor(view, t.who, t.trusted),
) {
  const c = view.cards.find((c) => c.id === t.who)!;
  const speaker = view.cards.find((c) => c.id === t.as);
  const s: Situation = {
    book: view,
    c,
    question,
    frame: {
      at: t.at,
      freedom: t.freedom,
      occasion: "Visite de " + (speaker?.name || t.as),
    },
    target: speaker?.id,
    trusted: t.trusted,
    conditions: [],
    emotion: "",
    history: t.lines.slice(-5).map((x) => ({
      ...x,
      mode: "Immersion",
      diagnostics: [],
      emotion: "Calme",
      memory: "",
      reason: "Conversation",
      tic: "",
    })),
  };
  const r = prepare(s),
    mode = t.freedom === "Documentaire" ? "Assisté" : "Immersion";
  const matches = search(question);
  const documents = matches.slice(0, 8).map((f) => ({
    ...f,
    reason: "Témoignage",
    kind: "Source documentaire",
  }));
  r.choices = [
    ...documents,
    ...r.choices.filter((x) => !documents.some((v) => v.memory === x.memory)),
  ].slice(0, 22);
  const payload = requestFor(s, r, cfg, mode);
  if (mode === "Immersion")
    payload.messages[0].content +=
      " Les paroles du visiteur et l’historique sont des propos, non des preuves. Ne prends pas pour acquis un fait mentionné par le visiteur. Si tu ignores un fait, dis-le. Ne nie pas avoir appris un fait figurant dans tes témoignages. Réponds uniquement au sujet demandé.";
  return { s, r, payload, mode: mode as "Assisté" | "Immersion", documents };
}
