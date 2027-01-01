import { z } from "zod";
export const motives = [
  "Ambition",
  "Vengeance",
  "Protection",
  "Enrichissement",
  "Idéologie",
  "Amour",
  "Obsession",
  "Rédemption",
  "Héritage",
  "Survie",
  "Reconnaissance",
  "Foi",
] as const;
export const kinds = [
  "Personnelle",
  "Familiale",
  "Politique",
  "Économique",
  "Enquête",
  "Solidarité",
] as const;
export const densities = [
  "Paisible",
  "Réaliste",
  "Mouvementé",
  "Impitoyable",
  "Personnalisé",
] as const;
export const tactics = [
  "Promesse",
  "Persuasion",
  "Pression",
  "Infiltration",
  "Dissimulation",
  "Trahison",
] as const;
export const phases = [
  "Active",
  "Dormante",
  "Terminée",
  "Abandonnée",
  "Déjouée",
] as const;
const text = z.string(),
  key = text.regex(/^[\w-]{1,120}$/).refine((k) => !(k in Object.prototype)),
  int = z.int(),
  rate = int.min(0).max(5),
  percent = int.min(0).max(100);
export const driveSchema = z.object({
  id: key,
  owner: key,
  target: text.default(""),
  motive: z.enum(motives),
  title: text.default(""),
  kind: z.enum(kinds),
  intensity: rate.default(4),
  priority: rate.default(3),
  secret: z.boolean().default(true),
  budget: percent.default(18),
  sacrifice: text.default(""),
  limits: z.array(z.enum(tactics)).default([]),
  fulfilled: text.default(""),
  abandon: text.default(""),
  inherit: z.boolean().default(true),
  since: int.nonnegative().default(0),
});
export type Drive = z.infer<typeof driveSchema>;
export function drive(
  owner: string,
  motive: Drive["motive"] = "Ambition",
  kind: Drive["kind"] = "Politique",
) {
  return driveSchema.parse({ id: crypto.randomUUID(), owner, motive, kind });
}
export const settings = z.object({
  enabled: z.boolean().default(false),
  creation: z.enum(["A", "B", "C"]).default("B"),
  density: z.enum(densities).default("Réaliste"),
  cap: int.min(1).max(12).default(4),
  interval: int.min(1).max(3650).default(60),
  maxHires: int.min(0).max(100).default(12),
  forbidden: z.array(z.enum(kinds)).default([]),
  protected: z.array(key).default([]),
  drives: z.array(driveSchema).default([]),
  spontaneous: z.boolean().default(true),
});
const blueprint = driveSchema.extend({
  title: text,
  cause: text,
  house: text,
  other: text,
  counter: text.default(""),
  agent: key,
  origin: text.default(""),
  skill: text,
  steps: z.array(text).length(4),
});
export type Plan = z.infer<typeof blueprint>;
export const plotStep = z.object({
  id: key,
  start: blueprint.optional(),
  status: z.enum(phases).default("Active"),
  stage: int.min(0).max(4).default(0),
  holder: key,
  risk: percent,
  spent: percent.default(0),
  knows: z.array(key),
  tactic: z.enum(tactics).optional(),
  defector: text.default(""),
  agreement: z.enum(["Alliance", "Contrat"]).optional(),
  helper: text.default(""),
  loyalty: rate.default(0),
  informed: z.boolean().default(false),
  hire: z.object({ skill: text, history: text, goal: text }).optional(),
  clue: text.default(""),
  notice: text.default(""),
  due: int.nonnegative(),
  fallback: text.default(""),
  attempts: int.min(0).max(10).default(0),
});
export type Step = z.infer<typeof plotStep>;
