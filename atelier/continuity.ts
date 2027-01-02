import type { Book } from "./model";
import type { Manuscript, Page } from "./manuscriptModel";
import { ancestors, sequence, checks, lines } from "./manuscriptCore";
import type { Fact, Decision, Thread } from "./pressModel";
import { warnings, stamp } from "./narrativeMemory";
import { addRemark } from "./edition";
import { genres } from "./pressModel";

export const uid = () => crypto.randomUUID();
export const fold = (s: string) =>
  s.toLocaleLowerCase("fr").trim().replace(/\s+/g, " ");
export const titleOf = (m: Manuscript, id: string) => {
  const p = m.pages.find((x) => x.id === id);
  return p
    ? [...ancestors(m, p), p].map((h) => h.title).join(" / ")
    : "Scène retirée";
};
export const topic = (p: Page) => p.cast[0]?.name || p.place || p.title;
export function newFact(p: Page): Fact {
  return {
    id: uid(),
    family: "Personnages",
    subject: topic(p),
    attribute: "",
    value: "",
    page: p.id,
    kind: "Repère",
    quote: "",
  };
}
export function threads(m: Manuscript): Thread[] {
  const seq = sequence(m);
  return [
    ...m.press.plots,
    ...m.studio.entries
      .filter(
        (e) =>
          !m.press.plots.some((x) => x.id === e.id) &&
          (["Promesse", "Mystère", "Question ouverte", "Indice"].includes(
            e.category,
          ) ||
            e.payoff),
      )
      .map((e): Thread => ({
        id: e.id,
        title: e.title,
        start: e.source,
        end: e.payoff,
        category: e.category === "Promesse" ? "Promesse" : genres[0],
        status: e.payoff
          ? "Résolue"
          : seq.length - 1 - seq.findIndex((x) => x.id === e.source) > 6
            ? "À vérifier"
            : "En cours",
      })),
  ];
}
export function ageAt(
  clock: Book["clock"],
  events: ReturnType<typeof historyAt>,
  date: number,
) {
  if (!Number.isFinite(date) || (clock !== "Année" && clock !== "Jour")) return;
  const births = new Set(
    events
      .filter(
        (e) =>
          e.kind === "Repère" && fold(e.label) === "naissance" && e.at <= date,
      )
      .map((e) => e.at),
  );
  if (births.size === 1)
    return Math.floor((date - [...births][0]) / (clock === "Jour" ? 365 : 1));
}

export function historyAt(b: Book, name: string, date: number, path?: string) {
  const m = b.manuscript,
    out: {
      at: number;
      page: string;
      label: string;
      value: string;
      kind: string;
    }[] = [];
  const add = (
    at: number | undefined,
    page: string,
    label: string,
    value: string,
    kind: string,
  ) => {
    if (at !== undefined && at <= date && value.trim())
      out.push({ at, page, label, value, kind });
  };
  const who = b.cards.find((c) => c.name === name);
  const seq = sequence(m).filter((p) => path === undefined || p.path === path);
  for (const p of seq) {
    for (const f of m.press.facts.filter(
      (x) => x.page === p.id && x.subject === name,
    ))
      if (!f.quote || p.text.includes(f.quote))
        add(f.learned ?? p.at, p.id, f.attribute, f.value, f.kind);
    const role = p.cast.find((r) => r.name === name);
    if (role) {
      add(
        p.at,
        p.id,
        "Présence",
        [p.place, role.state, role.emotion].filter(Boolean).join(" · ") ||
          p.title,
        "Scène",
      );
      add(p.at, p.id, "Intention", role.goal, "Scène");
    }
    for (const e of m.studio.entries.filter(
      (x) =>
        x.source === p.id &&
        (x.title === name || x.who.includes(who?.id || "-")),
    ))
      add(p.at, p.id, e.title, e.detail, e.status);
  }
  for (const event of b.timeline)
    for (const w of event.witnesses || [])
      if (w.who === who?.id)
        add(w.learned, "", "Témoignage", w.text, "Chronologie");
  for (const mem of who?.identity.memories || [])
    add(mem.learned, "", "Souvenir", mem.text, "Mémoire");
  if (who) {
    for (const entry of b.tracks.find((t) => t.id === (path || "main"))?.rows ||
      [])
      if (entry.who === who.id && entry.status === "Retenu")
        add(entry.at, "", entry.kind, entry.text || entry.quote, "Évolution");
    for (const link of b.feelings.filter((q) => q.from === who.id))
      add(
        link.since,
        "",
        b.cards.find((q) => q.id === link.to)?.name || "Relation",
        [
          link.context,
          ...Object.entries(link.values)
            .filter(([, n]) => n)
            .map(([k, n]) => k + " " + n + "/5"),
        ].join(" · "),
        "Relations",
      );
    for (const p of b.parts.flatMap((u) =>
      u.chapters.flatMap((c) => c.paragraphs),
    )) {
      const k = p.known.find((v) => v.who === who.id);
      if (k)
        add(
          k.learned,
          "",
          p.title,
          k.level === "Totalement" ? p.text : k.version || k.level,
          k.stance || k.level,
        );
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

export type Finding = {
  id: string;
  key: string;
  family: string;
  page: string;
  before: string;
  message: string;
  quote: string;
  prior: string;
  type: string;
  decision?: Decision;
};
export function decide(
  m: Manuscript,
  f: Finding,
  state: Decision["state"],
  note: string,
) {
  const e = m.press;
  e.decisions = e.decisions.filter((x) => x.key !== f.key);
  e.decisions.push({ key: f.key, state, note });
}
export const pending = (f: Finding) =>
  !f.decision || ["À vérifier", "À corriger"].includes(f.decision.state);
export function flag(m: Manuscript, f: Finding) {
  const card = addRemark(m, f.page, f.message, "Direction éditoriale");
  card.instruction = [f.prior && "Passage en regard · " + f.prior]
    .filter(Boolean)
    .join("\n");
  card.verdict = "À corriger";
  return card;
}
export function audit(b: Book) {
  const m = b.manuscript,
    seq = sequence(m),
    idx = new Map(seq.map((p, i) => [p.id, i])),
    pages = new Map(seq.map((p) => [p.id, p])),
    marks = new Map(seq.map((p) => [p.id, stamp(p)]));
  const out: Finding[] = [],
    states = new Map(m.press.decisions.map((u) => [u.key, u]));
  function add(
    id: string,
    type: string,
    family: string,
    page: string,
    message: string,
    before = "",
    quote = "",
    prior = "",
  ) {
    const key = JSON.stringify([
      id,
      message,
      marks.get(page),
      marks.get(before),
      idx.get(page),
      idx.get(before),
      quote,
      prior,
    ]);
    out.push({
      id,
      key,
      type,
      family,
      page,
      before,
      message,
      quote,
      prior,
      decision: states.get(key),
    });
  }
  const previous = new Map<string, Fact>();
  const date = (f: Fact) => f.learned ?? pages.get(f.page)?.at ?? Infinity;
  const facts = [...m.press.facts].sort(
    (a, b) =>
      date(a) - date(b) || (idx.get(a.page) ?? 0) - (idx.get(b.page) ?? 0),
  );
  for (const fact of facts) {
    const { id, page, subject, family, attribute, value, kind, quote } = fact,
      p = pages.get(page);
    if (!p || (quote && !p.text.includes(quote))) {
      add(
        id,
        "source",
        family,
        page,
        subject +
          " · " +
          (p ? "Citation modifiée ou retirée" : "Scène retirée"),
        "",
        quote,
      );
      continue;
    }
    if (
      !subject.trim() ||
      !attribute.trim() ||
      !value.trim() ||
      ["Croyance", "Mensonge", "Secret"].includes(kind)
    )
      continue;
    if (
      kind === "Délai minimum" &&
      (!Number.isSafeInteger(Number(value)) || Number(value) < 0)
    ) {
      add(
        id,
        "registre",
        family,
        page,
        subject +
          " · Délai invalide, indiquez un nombre entier positif ou nul.",
        "",
        quote,
      );
      continue;
    }
    const key = JSON.stringify([
        p.path,
        fold(subject),
        family,
        fold(attribute),
      ]),
      last = previous.get(key);
    if (last && kind !== "Évolution") {
      const diff = date(fact) - date(last);
      if (kind === "Délai minimum") {
        if (!Number.isFinite(diff) || diff < Number(value))
          add(
            id,
            "registre",
            family,
            page,
            subject +
              " · " +
              attribute +
              " · " +
              (Number.isFinite(diff)
                ? diff + " unités écoulées, minimum " + value
                : "Date à préciser"),
            last.page,
            quote,
            last.quote,
          );
      } else if (fold(value) !== fold(last.value))
        add(
          id,
          "registre",
          family,
          page,
          subject +
            " · " +
            attribute +
            " · " +
            last.value +
            " ou " +
            value +
            " ?",
          last.page,
          quote,
          last.quote,
        );
    }
    if (
      ["Repère", "Évolution"].includes(kind) ||
      (!last && kind === "Témoignage")
    )
      previous.set(key, fact);
  }
  for (const p of seq) {
    for (const message of new Set(checks(b, p))) {
      const family =
        message.startsWith("Présence") || message.startsWith("Fiche")
          ? "Personnages"
          : "Connaissances";
      const needle = message.split(" · ").at(-1);
      const other = seq.find(
        (q) =>
          q.id !== p.id &&
          q.path === p.path &&
          lines(q.reveals).includes(needle || ""),
      );
      add(p.id + message, "scène", family, p.id, message, other?.id);
    }
  }
  for (const e of m.studio.entries) {
    for (const alert of warnings(m, e, seq)) {
      if (/Fil en sommeil|Résolution/.test(alert)) continue;
      add(
        e.id + alert,
        "bible",
        "Intrigues",
        e.source,
        e.title + " · " + alert,
        e.payoff,
      );
    }
  }
  for (const th of threads(m)) {
    const a = idx.get(th.start),
      end = idx.get(th.end);
    let message = "";
    if (a === undefined) message = "Introduction absente";
    else if (th.status === "Fin ouverte" || th.status === "Fausse piste")
      continue;
    else if ((th.end || th.status === "Résolue") && end === undefined)
      message = "Résolution absente";
    else if (end !== undefined && end <= a)
      message = "Résolution avant l’annonce";
    else if (th.status === "À vérifier" || (!th.end && seq.length - a > 6))
      message = "Fil laissé en suspens";
    if (message)
      add(
        th.id,
        "fil",
        "Intrigues",
        th.start,
        th.title + " · " + message,
        th.end,
      );
  }
  return out;
}
export function localStyle(m: Manuscript, p: Page) {
  const result: Finding[] = [],
    protectedWords = new Set(
      m.press.dictionary
        .split(/[,;\n]/)
        .map(fold)
        .filter(Boolean),
    );
  function add(label: string, pattern: RegExp, why: string) {
    if (!m.press.assistants.some((x) => x === label)) return;
    for (const x of p.text.matchAll(pattern)) {
      if (
        protectedWords.has(fold(x[1] || x[0])) ||
        protectedWords.has(fold(x[0]))
      )
        continue;
      const excerpt = p.text.slice(
        Math.max(0, x.index! - 29),
        x.index! + x[0].length + 35,
      );
      const id = p.id + label + x.index + why,
        key = id + stamp(p);
      result.push({
        id,
        key,
        family: label,
        page: p.id,
        before: "",
        message: why + " · " + x[0],
        quote: excerpt,
        prior: "",
        type: "style",
        decision: m.press.decisions.find((u) => u.key === key),
      });
    }
  }
  add(
    "Orthographe",
    /(?:^|(?<=\s))(ils est|elles est|vous êtesz|ils à|tu est|il faut que je fais)\b/giu,
    "Accord ou conjugaison à relire",
  );
  add(
    "Typographie",
    / {2,}|[ \t]+[,.]|\.{3}|["]/g,
    "Espacement, guillemets ou ponctuation",
  );
  add("Style", /(?<!\p{L})(\p{L}{2,})\s+\1(?!\p{L})/giu, "Répétition");
  add("Dialogues", /^[-–] .{1,40}/gm, "Tiret de réplique");
  add(
    "Narration",
    /\b(je|nous) [^.!?\n]{1,70}\b(il|elle) /gi,
    "Vérifier le point de vue",
  );
  add("Rythme", /[^.!?…\n]{320,}/gu, "Phrase longue");
  add(
    "Vocabulaire",
    /\b(truc|machin|chose|bidule|etc)\b/giu,
    "Terme à préciser ?",
  );
  return result;
}
