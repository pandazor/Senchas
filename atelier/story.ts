import { testimony } from "./relics";
import { archiveContext, timeOf } from "./society";
import { narrative, relation, atDate } from "./evolution";
import {
  type Book,
  type Card,
  type Feeling,
  type Frame,
  type Story,
  type Emotion,
  paragraphs,
} from "./model";
import { words } from "./agents";
export type Milestone = Book["timeline"][number];
export const dayOf = (e: Milestone) => e.at ?? e.period;
export const orderOf = (b: Book) =>
  [...b.timeline].sort((a, b) => dayOf(a) - dayOf(b));
export const unitOf = (b: Book) =>
  b.clock === "Calendrier imaginaire" ? b.unit || "Cycle" : b.clock;
export function dateLabel(b: Book, n?: number) {
  if (n === undefined) return "Fin de la chronologie";
  const v = String(n);
  return b.clock === "Date" && v.length === 8
    ? [v.slice(6), v.slice(4, 6), v.slice(0, 4)].join("/")
    : unitOf(b) + " " + n;
}
export function newFeeling(from: string, to: string): Feeling {
  return {
    from,
    to,
    context: "",
    share: false,
    values: {
      Empathie: 2,
      Loyauté: 0,
      Amour: 0,
      Gêne: 0,
      Respect: 2,
      Haine: 0,
      Confiance: 2,
      Peur: 0,
      Jalousie: 0,
      Admiration: 0,
    },
  };
}
export function feelingsOf(b: Book, from: string, to: string, at = Infinity) {
  return b.feelings.find(
    (f) => f.from === from && f.to === to && (f.since ?? -Infinity) <= at,
  );
}
export function feelingMood(f?: Pick<Feeling, "values">): Emotion | undefined {
  const t = f?.values;
  if (!t) return;
  if (t.Peur >= 4) return "Inquiétude";
  if (t.Haine >= 4) return "Colère";
  if (t.Gêne >= 4 || t.Jalousie >= 4) return "Gêne";
  if (t.Amour >= 4 || t.Admiration >= 4) return "Joie";
  if (t.Confiance === 0) return "Désaccord";
}
export const bioFields = {
  appearance: "Apparence physique",
  youth: "Jeunesse",
  education: "Éducation et expériences",
  life: "Vie actuelle",
  hire: "Recrutement",
  values: "Convictions et contradictions",
  joy: "Souvenir heureux",
  regret: "Blessures et regrets",
};
export type BioKey = keyof typeof bioFields;
export const youth = [
  [
    "Enfant des rues",
    "Je dormais derrière les bennes du marché. J’apprenais à lire sur les étiquettes des étals où je volais du pain. Un vieux marchand m’a surpris en train de corriger ses comptes. Le lendemain, il m’a donné une chaise, un crayon et ma première paie.",
    "Curiosité",
  ],
  [
    "Aîné des rues",
    "Ma petite sœur et moi dormions dans une charrette. Je lui laissais le pain que je volais. Un soir, je me suis battu pour garder notre place. La soigneuse qui a recousu ma joue m’a appris à recoudre celle des autres.",
    "Loyauté",
  ],
  [
    "Jeunesse noble",
    "Mon père recevait les familles du domaine à notre table. Enfant, j’étudiais le droit le matin et je l’écoutais régler les conflits le soir. Il me demandait toujours qui avait manqué au repas et pourquoi.",
    "Honneur",
  ],
  [
    "Héritier déchu",
    "Un matin, nous avons vendu les tableaux de famille. J’ai reconnu notre blason sur la manche du commissaire. Depuis, je note le nom de ceux qui restent quand on ne peut plus les payer.",
    "Ambition",
  ],
  [
    "Apprenti voleur",
    "Ma première leçon consistait à remettre une montre dans la poche de sa propriétaire. La seconde, à la regarder dans les yeux en le faisant.",
    "Pragmatisme",
  ],
  [
    "Courrier clandestin",
    "On me payait pour livrer des lettres vides. Les vrais messages étaient dans les plis du papier. À douze ans, je connaissais tous les passages de la cité et aucun nom véritable.",
    "Méfiance",
  ],
  [
    "Enfant de troupe",
    "J’ai grandi entre les tentes du régiment. Le soir, je comptais les gamelles. C’est comme ça que j’apprenais qui ne rentrerait pas.",
    "Courage",
  ],
  [
    "Enfance ordinaire",
    "Le dimanche, on repeignait les barques avec mon père. Le lundi, je retournais à l’école avec les doigts bleus. Je croyais que toutes les familles faisaient pareil.",
    "Sociabilité",
  ],
  [
    "Enfant de bibliothèque",
    "Ma mère fermait la bibliothèque à la nuit tombée. Caché entre les rayons, je voyageais encore une heure à la lumière du couloir.",
    "Curiosité",
  ],
  [
    "Après la catastrophe",
    "Après la crue, nous avons vécu six mois dans la gare. Une inconnue m’a offert sa couverture. Je garde toujours une place libre à ma table.",
    "Sensibilité",
  ],
] as const;
export const occasions = [
  "Première rencontre",
  "Retrouvailles après dix ans",
  "Négociation secrète",
  "Interrogatoire",
  "Repas familial",
  "Conseil de guerre",
  "Rencontre diplomatique",
  "Après une trahison",
];
export function stageAt(c: Card, at = Infinity) {
  return c.story.stages
    ?.filter((s) => s.at <= at)
    .sort((a, b) => b.at - a.at)[0];
}
export function actorAt(c: Card, at?: number): Card {
  const stage = stageAt(c, at);
  if (stage) {
    c = {
      ...c,
      voice: stage.voice || c.voice,
      fields: c.fields.map((f) =>
        f.name === "Rôle" ? { ...f, value: stage.role } : f,
      ),
    };
  }
  if (
    at === undefined ||
    !c.identity.memories.some((m) => m.learned !== undefined && m.learned > at)
  )
    return c;
  const memories = c.identity.memories.filter(
    (m) => m.learned === undefined || m.learned <= at,
  );
  return { ...c, identity: { ...c.identity, memories } };
}
export function asOf(b: Book, at?: number): Book {
  if (
    at === undefined ||
    !paragraphs(b).some((p) =>
      p.known.some((a) => a.learned !== undefined && a.learned > at),
    )
  )
    return b;
  return {
    ...b,
    parts: b.parts.map((p) => ({
      ...p,
      chapters: p.chapters.map((c) => ({
        ...c,
        paragraphs: c.paragraphs.map((f) => ({
          ...f,
          known: f.known.filter(
            (k) => k.learned === undefined || k.learned <= at,
          ),
        })),
      })),
    })),
  };
}
type Material = {
  text: string;
  reason: string;
  source?: string;
  confidence?: number;
  emotion?: Emotion;
  document?: boolean;
  priority: number;
  allowed: boolean;
};
function belongs(
  story: Story,
  who: string,
  at: number,
  restricted: boolean,
  active: boolean,
) {
  return story.members.some(
    (m) =>
      m.who === who &&
      (!restricted || m.privileged) &&
      (m.start ?? -Infinity) <= at &&
      (m.end ?? Infinity) >= (active ? at : (story.since ?? -Infinity)),
  );
}
// La mémoire de l’acteur et le texte communicable sont deux listes différentes.
// Un ancien membre garde la version acquise avant sa sortie, sans droit de diffusion.
export function contextFor(
  b: Book,
  c: Card,
  frame: Frame = {},
  audience: string[] = [],
  question = "",
  trusted = false,
) {
  const run = b.worlds.find((w) => w.path === frame.path);
  const at = frame.at ?? (run ? atDate(b, frame) : Infinity);
  const known: Material[] = [];
  const terms = new Set(words(question));
  function add(
    text: string,
    reason: string,
    allowed: boolean,
    priority: number,
    extra: Partial<Material> = {},
  ) {
    if (!text.trim()) return;
    const matches = terms.size
      ? new Set(
          words(text + " " + reason + " " + (extra.source || "")).filter((x) =>
            terms.has(x),
          ),
        ).size
      : 0;
    known.push({
      ...extra,
      text: text.trim(),
      reason,
      allowed,
      priority: priority + matches * 12,
    });
  }
  if (run?.saga.enabled)
    for (const r of testimony(
      run,
      frame.tick !== undefined
        ? frame.tick + 1
        : frame.at !== undefined
          ? timeOf(run, frame.at) + 1
          : run.tick,
      c.id,
    ))
      add(r.text, r.reason, r.allowed, 8);
  if (run?.society.houses.length)
    for (const { text, allowed } of archiveContext(
      run,
      frame.tick !== undefined
        ? frame.tick + 1
        : frame.at !== undefined
          ? timeOf(run, frame.at) + 1
          : run.tick,
      c.id,
      audience,
    ))
      add(text, "Mémoire collective", allowed, 7);
  for (const s of run?.signals || []) {
    if (s.at <= at && s.from === c.id)
      add(s.text, "Information personnelle", false, 8, {
        source: s.source,
        confidence: s.certainty,
      });
  }
  for (const g of b.cards) {
    const t = g.story,
      self = g.id === c.id;
    add(t.public, "Histoire publique · " + g.name, true, self ? 6 : 1);
    if ((t.since ?? -Infinity) > at) continue;
    for (const restricted of [false, true]) {
      if (!self && !belongs(t, c.id, at, restricted, false)) continue;
      const all = [c.id, ...audience].every(
        (k) => g.id === k || belongs(t, k, at, restricted, true),
      );
      add(
        restricted ? t.restricted : t.inside,
        (restricted ? "Cercle restreint" : "Histoire interne") + " · " + g.name,
        audience.length > 0 && all,
        5,
      );
    }
  }
  const period = stageAt(c, at);
  if (period)
    add(
      period.role + " · " + period.text,
      "Parcours · " + dateLabel(b, period.at),
      true,
      20,
      { source: period.origin },
    );
  const life = c.story;
  for (const key of Object.keys(bioFields) as BioKey[]) {
    if (key !== "youth" && (life.adultFrom ?? -Infinity) > at) continue;
    add(life[key], bioFields[key], life.shared.includes(key), 6);
  }
  for (const e of orderOf(b).reverse()) {
    if (
      dayOf(e) > at ||
      (run?.source === "dur" && dayOf(e) > 10 && !e.witnesses?.length)
    )
      continue;
    const w = e.witnesses?.find(
      (x) => x.who === c.id && x.learned <= at && x.text.trim(),
    );
    if (w)
      add(w.text, "Souvenir · " + w.emotion, w.share, 9, {
        emotion: w.emotion,
        source: w.source || undefined,
        confidence: w.confidence,
      });
    else if (e.published !== undefined && e.published <= at)
      add(e.text, "Événement public · " + e.title, true, 7);
  }
  for (const d of b.sources) {
    if ((d.at ?? -Infinity) > at || (!d.everyone && !d.readers.includes(c.id)))
      continue;
    const source = [
      d.title || "Document",
      d.author,
      d.origin,
      d.at === undefined ? "" : dateLabel(b, d.at),
    ]
      .filter(Boolean)
      .join(" · ");
    for (const line of d.text.split(/\n\s*\n/)) {
      for (const chunk of line.match(/[\s\S]{1,950}(?:\s|$)|[\s\S]{1,950}/g) ||
        [])
        add(
          chunk,
          "Document",
          d.share,
          b.clock === "Date" && d.at === at ? 42 : 4,
          { source, document: true },
        );
    }
  }
  for (const r of narrative(b, c, frame, audience, trusted)) {
    const { text, reason, allowed, priority, ...extra } = r;
    add(text, reason, allowed, priority, extra);
  }
  const ranked = known
    .filter(
      (x) => x.allowed && (frame.freedom !== "Documentaire" || x.document),
    )
    .sort((a, b) => b.priority - a.priority);
  let budget = 5700;
  const spoken: Material[] = [];
  for (const row of ranked) {
    if (spoken.length === 14 || budget < 80) break;
    const text =
      row.text.length > budget ? row.text.slice(0, budget) : row.text;
    spoken.push({ ...row, text });
    budget -= text.length;
  }
  return { known, spoken };
}
export function lineOf(row: Material) {
  const text =
    row.confidence !== undefined && row.confidence < 3
      ? "Je n’en suis pas certain. " + row.text
      : row.text;
  return row.document ? "« " + text + " » — " + row.source : text;
}
export function sourceFor(
  b: Book,
  frame: Frame,
  c: Card,
  target?: string,
  group = false,
) {
  const link = target ? relation(b, c, target, frame) : undefined;
  if (!link) return;
  return {
    envers: b.cards.find((x) => x.id === target)?.name,
    sentiments: link.values,
    contexte: link.share && !group ? link.context : undefined,
  };
}

// Barrière de relecture contre la restitution littérale de passages hors champ.
export function protectedPassage(b: Book, leaked: (text?: string) => boolean) {
  return (
    b.cards.some((c) => {
      const t = c.story;
      return (
        leaked(t.secret) ||
        leaked(t.inside) ||
        leaked(t.restricted) ||
        Object.keys(bioFields).some((key) => leaked(t[key as BioKey])) ||
        c.identity.memories.some((m) => leaked(m.text))
      );
    }) ||
    b.tracks.some((t) =>
      t.rows.some((r) => leaked(r.text) || leaked(r.quote)),
    ) ||
    b.feelings.some((f) => leaked(f.context)) ||
    b.timeline.some(
      (e) =>
        leaked(e.text) ||
        e.witnesses?.some((w) => leaked(w.text) || leaked(w.source)),
    ) ||
    b.sources.some((d) => d.text.split(/\n\s*\n/).some(leaked))
  );
}
