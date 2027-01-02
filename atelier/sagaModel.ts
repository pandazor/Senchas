import { z } from "zod";
const text = z.string(),
  key = text.regex(/^[\w-]{1,120}$/).refine((k) => !(k in Object.prototype)),
  keys = z.array(key).default([]),
  tick = z.int().nonnegative(),
  scale = z.int().min(0).max(5);
export const crossings = [
  "Convergence",
  "Opposition",
  "Dépendance",
  "Opportunisme",
  "Fusion",
  "Diversion",
  "Conséquence",
] as const;
export const movements = [
  "Don",
  "Vente",
  "Vol",
  "Perte",
  "Redécouverte",
  "Héritage",
  "Copie",
  "Falsification",
  "Destruction",
  "Lecture",
] as const;
export const authenticity = [
  "Authentique",
  "Incertaine",
  "Faux",
  "Copie",
] as const;
export const relic = z.object({
  id: key,
  title: text,
  category: text.default("Document"),
  creator: text.default(""),
  since: tick.default(0),
  owner: text.default(""),
  holder: text.default(""),
  origin: text.default(""),
  known: keys,
  content: text.default(""),
  truth: text.default(""),
  authenticity: z.enum(authenticity).default("Authentique"),
  material: scale.default(1),
  political: scale.default(2),
  sentimental: scale.default(2),
  subjects: keys,
  public: z.boolean().default(false),
  lost: z.boolean().default(false),
  destroyed: z.boolean().default(false),
});
export type Relic = z.infer<typeof relic>;
export const newRelic = (title: string, since = 0) =>
  relic.parse({ title, id: crypto.randomUUID(), since });
export const move = z.object({
  object: key,
  act: z.enum(movements),
  to: text.default(""),
  from: text.default(""),
  copy: relic.optional(),
  parent: text.default(""),
});
export type Move = z.infer<typeof move>;
export const legacy = z.object({
  from: key,
  to: text.default(""),
  choice: z.enum(["Assumer", "Refuser", "Enquêter", "Déformer", "Oubli"]),
  subject: text,
  version: text,
  root: key,
  previous: text.default(""),
  generation: tick,
  objects: keys,
  debts: z.int().nonnegative(),
  reputation: z.int(),
  plot: text.default(""),
});
export type Legacy = z.infer<typeof legacy>;
export const crossing = z.object({
  choices: z.array(text).default([]),
  stage: z.enum(["Occasion", "Décision", "Objet"]),
  plots: keys,
  causes: keys,
  relation: z.enum(crossings).default("Conséquence"),
  reasons: z.array(text).default([]),
  witnesses: keys,
  object: text.default(""),
  risk: z.array(z.int().min(-50).max(50)).default([]),
  channel: text.default(""),
  automatic: z.boolean().default(false),
});
export type Crossing = z.infer<typeof crossing>;
export const sagaSettings = z.object({
  enabled: z.boolean().default(false),
  director: z.enum(["A", "B", "C"]).default("B"),
  spacing: z.int().min(1).max(50).default(2),
  objects: z.array(relic).default([]),
  threads: z
    .array(
      z.object({
        id: key,
        title: text,
        since: tick,
        plots: keys,
        importance: scale,
      }),
    )
    .default([]),
});
