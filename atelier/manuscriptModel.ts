import { pressSchema } from "./pressModel";
import { editionSchema } from "./editionModel";
import { studioSchema, voices } from "./literaryModel";
import { z } from "zod";

export const pageTypes = [
  "Tome",
  "Partie",
  "Chapitre",
  "Prologue",
  "Scène",
  "Épilogue",
] as const;
export type Kind = (typeof pageTypes)[number];
export const progress = [
  "Idée",
  "Brouillon",
  "En rédaction",
  "À relire",
  "Validée",
] as const;
export { voices } from "./literaryModel";
export type Voice = (typeof voices)[number];
const text = z.string().default("");
const key = z
  .string()
  .regex(/^[\w-]{1,120}$/)
  .refine((k) => !(k in Object.prototype));
const actor = z.object({
  who: key,
  name: text,
  goal: text,
  privateGoal: text,
  state: text,
  emotion: text,
});
const pageSchema = z.object({
  id: key,
  kind: z.enum(pageTypes),
  parent: text,
  title: text,
  text,
  status: z.enum(progress).default("Idée"),
  at: z.int().optional(),
  tick: z.int().optional(),
  path: text,
  origin: text,
  source: text,
  place: text,
  hour: text,
  weather: text,
  ambiance: text,
  tension: text,
  ending: text,
  goal: text,
  pov: text,
  person: z
    .enum(["Première personne", "Troisième personne"])
    .default("Troisième personne"),
  reveals: text,
  needs: text,
  hidden: text,
  notes: text,
  threads: text,
  cast: z.array(actor).default([]),
  versions: z.array(z.object({ time: z.int(), label: text, text })).default([]),
  brief: text,
  draft: text,
  advice: text,
  summary: text,
});
export type Page = z.infer<typeof pageSchema>;
export type Role = z.infer<typeof actor>;
export function page(kind: Kind, parent = "", title = "") {
  return pageSchema.parse({ id: crypto.randomUUID(), kind, parent, title });
}
export const leaf = (p: Page) =>
  ["Scène", "Prologue", "Épilogue"].includes(p.kind);
export function accepts(parent: Page | undefined, type: Kind) {
  if (!parent) return true;
  if (parent.kind === "Tome") return type !== "Tome";
  if (parent.kind === "Partie") return !["Tome", "Partie"].includes(type);
  return parent.kind === "Chapitre" && type === "Scène";
}
export const manuscriptSchema = z
  .object({
    press: pressSchema.prefault({}),
    edition: editionSchema.prefault({}),
    studio: studioSchema.prefault({}),
    pages: z.array(pageSchema).default([]),
    mode: z.enum(["A", "B", "C"]).default("B"),
    pending: z.array(key).default([]),
    checkpoint: z.int().min(0).max(1000).default(1),
    batch: z.enum(["scène", "chapitre", "tome", "roman"]).default("scène"),
  })
  .superRefine((m, ctx) => {
    const map = new Map(m.pages.map((p) => [p.id, p]));
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    if (map.size !== m.pages.length) fail("Élément du manuscrit en double.");
    for (const p of m.pages) {
      if (
        p.parent &&
        (!map.has(p.parent) || !accepts(map.get(p.parent), p.kind))
      )
        fail("Structure du manuscrit incohérente.");
      const cast = new Set(p.cast.map((r) => r.who));
      if (cast.size !== p.cast.length || (p.pov && !cast.has(p.pov)))
        fail("Distribution du manuscrit invalide.");
    }
    if (
      new Set(m.pending).size !== m.pending.length ||
      m.pending.some((k) => !map.has(k) || !leaf(map.get(k)!))
    )
      fail("Scène en attente introuvable.");
  });
export type Manuscript = z.infer<typeof manuscriptSchema>;
