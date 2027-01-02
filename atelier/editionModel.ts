import { z } from "zod";
export const verdicts = [
  "À surveiller",
  "Effet voulu",
  "Fausse piste volontaire",
  "À améliorer",
  "À corriger",
  "Sans importance",
] as const;
export const styles = [
  "Conservatrice",
  "Émotionnelle",
  "Narrative",
  "Audacieuse",
  "Personnalisée",
] as const;
export type Style = (typeof styles)[number];
export const gauges = [
  "Curiosité",
  "Tristesse",
  "Méfiance",
  "Compréhension",
  "Tension",
  "Ennui",
  "Attachement",
  "Envie de poursuivre",
] as const;
export const intents = [
  "Comprendre",
  "Soupçonner",
  "Ignorer",
  "Croire à tort",
] as const;
const presets = [
  [
    "Science-fiction",
    "Observe les règles du monde, les techniques, leur prix et leur cohérence.",
  ],
  [
    "Impatient",
    "Repère les longueurs et les passages qui te font sauter des lignes.",
  ],
  [
    "Sentimental",
    "Suis les liens, les gestes et les silences. Quelle émotion te reste ?",
  ],
  [
    "Vigilant",
    "Cherche une incohérence concrète de date, de comportement ou de savoir.",
  ],
  [
    "Détective",
    "Suis les indices et les mystères. Distingue hypothèse et preuve.",
  ],
  [
    "Occasionnel",
    "Exprime simplement ce qui t’a retenu ou perdu lors d’une lecture détendue.",
  ],
  [
    "Critique littéraire",
    "Examine la voix, les motifs, le point de vue et la construction du rythme.",
  ],
];
const key = z.string().regex(/^[\w-]{1,120}$/),
  text = z.string().default("");
const profile = z.object({ id: key, name: text, angle: text });
export type Profile = z.infer<typeof profile>;
const score = z.int().min(0).max(100);
export const scores = z.array(score).length(gauges.length);
const goal = z.object({
  target: key,
  subject: text,
  values: scores,
  ideas: z.array(z.string()).length(4),
  share: z.boolean().default(false),
});
export type Goal = z.infer<typeof goal>;
const card = z.object({
  id: key,
  target: key,
  stamp: text,
  author: text,
  text,
  verdict: z.enum(verdicts),
  instruction: text,
  closed: z.boolean().default(false),
  time: z.int(),
});
export type Remark = z.infer<typeof card>;
export const evaluation = z.object({
  avis: z.string().trim().min(1),
  notes: scores,
  mystere: z.enum(["ouvert", "résolu", "absent", "incertain"]),
});
const reading = evaluation.extend({
  id: key,
  target: key,
  stamp: text,
  profile,
  model: text,
  time: z.int(),
  pair: text,
  side: z.enum(["lecture", "initial", "montage"]),
  draft: text,
});
export type Reading = z.infer<typeof reading>;
const draft = z.object({
  id: key,
  card: key,
  page: key,
  stamp: text,
  original: text,
  style: text,
  model: text,
  text,
  time: z.int(),
  decision: z.enum(["En attente", "Écartée", "Adoptée"]).default("En attente"),
  follow: z.array(z.string()).default([]),
});
export type Draft = z.infer<typeof draft>;
const task = z.object({
  id: key,
  card: text,
  page: key,
  target: key,
  stamp: text,
  start: z.int().nonnegative(),
  end: z.int().nonnegative(),
  style: z.enum(styles).optional(),
  profile: profile.optional(),
  reread: profile.optional(),
  pair: text,
  side: z.enum(["lecture", "initial", "montage"]),
  draft: text,
});
export type Task = z.infer<typeof task>;
export const editionSchema = z
  .object({
    mode: z.enum(["A", "B", "C"]).default("B"),
    checkpoint: z.int().min(1).max(100).default(4),
    cards: z.array(card).default([]),
    goals: z.array(goal).default([]),
    profiles: z
      .array(profile)
      .min(1)
      .default(() =>
        presets.map(([name, angle], i) => ({ id: "profil-" + i, name, angle })),
      ),
    readings: z.array(reading).default([]),
    drafts: z.array(draft).default([]),
    queue: z.array(task).default([]),
  })
  .superRefine((e, ctx) => {
    for (const list of [e.cards, e.profiles, e.readings, e.drafts, e.queue]) {
      if (new Set(list.map((x) => x.id)).size !== list.length)
        ctx.addIssue({
          code: "custom",
          message: "Identifiant de révision en double.",
        });
    }
    for (const t of e.queue)
      if (
        !!t.style === !!t.profile ||
        t.end < t.start ||
        (t.side !== "lecture" && (!t.draft || !t.pair || !t.profile))
      )
        ctx.addIssue({
          code: "custom",
          message: "Étape de révision incomplète.",
        });
  });
