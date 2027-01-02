import { z } from "zod";
export const voices = [
  "Scénariste",
  "Dialoguiste",
  "Narrateur",
  "Gardien du Lore",
  "Correcteur",
  "Lecteur critique",
  "Lecteur témoin",
] as const;
export const categories = [
  "Fait",
  "Mystère",
  "Objet",
  "Promesse",
  "Tradition",
  "Particularité",
  "Question ouverte",
  "Indice",
] as const;
export const states = [
  "Invention proposée",
  "Fait établi",
  "Hypothèse",
  "Mensonge",
  "Secret d’auteur",
  "Contradiction détectée",
] as const;
export const directions = [
  "Étoffer",
  "Dialogues",
  "Description",
  "Émotion",
  "Gestes",
  "Pensées",
  "Tension",
  "Ralentir",
  "Accélérer",
  "Scène intermédiaire",
] as const;
export const dials = [
  "Richesse descriptive",
  "Présence des dialogues",
  "Introspection",
  "Tension dramatique",
  "Liberté d’invention",
] as const;
const text = z.string().default("");
const id = z.string().min(1).max(120);
const entry = z.object({
  id,
  title: text,
  category: z.enum(categories).default("Fait"),
  status: z.enum(states).default("Invention proposée"),
  detail: text,
  source: id,
  payoff: text,
  chapter: z.boolean().default(false),
  stamp: text,
  shared: z.boolean().default(false),
  who: z.array(id).default([]),
});
export type Entry = z.infer<typeof entry>;
export const newEntry = (
  source: string,
  stamp: string,
  title: string,
  detail: string,
) => entry.parse({ id: crypto.randomUUID(), source, stamp, title, detail });
const range = z.int().min(0);
const edit = z.object({
  id,
  page: id,
  original: text,
  start: range,
  end: range,
  proposed: text,
  insert: z.boolean(),
  model: text,
  flag: text,
});
export type Revision = z.infer<typeof edit>;
const note = z.object({
  page: id,
  model: text,
  text,
  stamp: text,
  time: z.int(),
  voice: text,
  batch: id.optional(),
});
const dial = z.int().min(0).max(100);
export const studioSchema = z.object({
  synopsis: text,
  shareSynopsis: z.boolean().default(false),
  entries: z.array(entry).default([]),
  reports: z.array(note).default([]),
  notes: z.array(note).default([]),
  edits: z.array(edit).default([]),
  jobs: z
    .array(
      z.object({
        page: id,
        extract: z.boolean().default(false),
        voice: z.enum(voices),
        batch: id,
        stamp: text,
        start: range,
        end: range,
      }),
    )
    .default([]),
  direction: z.enum(directions).default("Étoffer"),
  length: z.int().min(30).max(1500).default(350),
  settings: z
    .tuple([dial, dial, dial, dial, dial])
    .default([55, 55, 40, 50, 20]),
  collect: z.boolean().default(false),
  pipeline: z.boolean().default(false),
  instruction: text,
});
export type Job = z.infer<typeof studioSchema>["jobs"][number];
