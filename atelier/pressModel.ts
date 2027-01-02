import { z } from "zod";
export const families = [
  "Chronologie",
  "Personnages",
  "Apparence",
  "Connaissances",
  "Relations",
  "Objets",
  "Géographie",
  "Intrigues",
] as const;
export const modes = [
  "Repère",
  "Évolution",
  "Témoignage",
  "Croyance",
  "Mensonge",
  "Secret",
  "Délai minimum",
] as const;
export const resolutions = [
  "À vérifier",
  "À corriger",
  "Justifiée",
  "Mensonge volontaire",
  "Fausse piste",
  "Ignorée",
  "Corrigée",
] as const;
export const genres = [
  "Mystère",
  "Promesse",
  "Menace",
  "Secret",
  "Prophétie",
  "Relation sentimentale",
  "Conflit politique",
  "Fausse piste",
  "Énigme insoluble",
] as const;
export const flow = [
  "En cours",
  "Résolue",
  "Fin ouverte",
  "Fausse piste",
  "À vérifier",
] as const;
export const assistants = [
  "Orthographe",
  "Typographie",
  "Style",
  "Dialogues",
  "Narration",
  "Rythme",
  "Vocabulaire",
] as const;
export const dials = [
  "Liberté de reformulation",
  "Conserver le vocabulaire",
  "Conserver le rythme",
  "Langage familier",
  "Particularités des personnages",
  "Répétitions volontaires",
];
export const promos = [
  "Résumé sans révélations",
  "Quatrième de couverture",
  "Accroche",
  "Synopsis éditeur",
  "Présentation de la saga",
  "Biographie",
];
export const tasks = [
  "Audit",
  "Lecture",
  "Correction",
  "Raccords",
  ...promos,
] as const;
export const solutions = ["Conservatrice", "Narrative", "Audacieuse"] as const;
export const inserts = [
  "Couverture",
  "Page de titre",
  "Mentions éditoriales",
  "Dédicace",
  "Préface",
  "Carte",
  "Sommaire",
  "Prologue",
  "Chapitres",
  "Épilogue",
  "Glossaire",
  "Arbre généalogique",
  "Remerciements",
  "À propos de l’auteur",
] as const;
export const views = [
  "Manuscrit",
  "Poche",
  "Grand format",
  "Numérique",
  "Double page",
  "Nuit",
] as const;
export const metaLabels = {
  title: "Titre",
  subtitle: "Sous-titre",
  author: "Auteur ou pseudonyme",
  series: "Saga",
  volume: "Numéro du tome",
  edition: "Édition",
  genre: "Genre",
  audience: "Public",
  lang: "Langue (code)",
  isbn: "ISBN",
  rights: "Mentions de droits",
};
const id = z.string().regex(/^[\w-]{1,120}$/),
  text = z.string().default("");
const fact = z.object({
  id,
  page: id,
  family: z.enum(families),
  subject: text,
  attribute: text,
  value: text,
  kind: z.enum(modes),
  quote: text,
  learned: z.int().optional(),
});
const decision = z.object({
  key: z.string(),
  state: z.enum(resolutions),
  note: text,
});
const thread = z.object({
  id,
  title: text,
  start: id,
  end: text,
  category: z.enum(genres),
  status: z.enum(flow),
});
const meta = z.object({
  title: text,
  subtitle: text,
  author: text,
  series: text,
  volume: text,
  edition: text,
  genre: text,
  audience: text,
  lang: z.string().default("fr"),
  isbn: text,
  rights: text,
});
const insert = z.object({
  name: z.enum(inserts),
  enabled: z.boolean(),
  text,
  image: z
    .string()
    .regex(/^(?:data:image\/(?:jpeg|png|webp);base64,[a-zA-Z0-9+/]+=*)?$/)
    .default(""),
});
const layout = z
  .array(insert)
  .length(inserts.length)
  .refine((a) => new Set(a.map((x) => x.name)).size === a.length);
const printable = z.object({
  id,
  meta,
  layout,
  time: z.int(),
  sections: z.array(
    z.object({
      id,
      tome: text,
      title: text,
      kind: z.enum([
        "Tome",
        "Partie",
        "Chapitre",
        "Scène",
        "Prologue",
        "Épilogue",
      ]),
      text,
    }),
  ),
});
const job = z.object({
  id,
  run: id,
  stamp: text,
  kind: z.enum(tasks),
  phase: z.enum(["Extrait", "Chapitre", "Tome", "Bilan", "Demande"]),
  pages: z.array(id),
  from: z.int().nonnegative(),
  to: z.int().nonnegative(),
  tome: text,
  focus: text,
  reference: text,
  chapter: text,
});
const result = job.extend({
  card: text,
  duration: z.int().nonnegative().default(0),
  response: text,
  model: text,
  time: z.int(),
});
export const pressSchema = z
  .object({
    mode: z.enum(["A", "B", "C"]).default("B"),
    checkpoint: z.int().min(1).max(200).default(5),
    facts: z.array(fact).default([]),
    decisions: z.array(decision).default([]),
    plots: z.array(thread).default([]),
    dictionary: text,
    dials: z
      .array(z.int().min(0).max(100))
      .length(6)
      .default([20, 90, 90, 90, 100, 95]),
    assistants: z
      .array(z.enum(assistants))
      .default(["Orthographe", "Typographie", "Style"]),
    notes: z
      .array(
        z.object({
          id,
          page: id,
          text,
          quote: text,
          mark: text,
          bookmark: z.boolean(),
        }),
      )
      .default([]),
    meta: meta.prefault({}),
    layout: layout.default(() =>
      inserts.map((name, i) => ({
        name,
        enabled: [0, 1, 2, 6, 7, 8, 9].includes(i),
        text: "",
        image: "",
      })),
    ),
    bio: text,
    promo: z.array(z.object({ name: z.enum(promos), text })).default([]),
    queue: z.array(job).default([]),
    results: z.array(result).default([]),
    editions: z.array(printable).default([]),
  })
  .superRefine((x, c) => {
    for (const j of x.queue) {
      const prose = j.phase === "Extrait" || j.kind === "Raccords";
      const validPhase =
        j.kind === "Correction"
          ? j.phase === "Extrait"
          : ["Audit", "Lecture"].includes(j.kind)
            ? j.phase !== "Demande"
            : j.phase === "Demande";
      if (
        !validPhase ||
        j.pages.length !== (prose ? 1 : 0) ||
        (j.phase === "Extrait" && (j.from >= j.to || j.to - j.from > 6200))
      )
        c.addIssue({ code: "custom", message: "Étape éditoriale invalide." });
    }
    for (const a of [x.facts, x.plots, x.notes, x.queue, x.results, x.editions])
      if (new Set(a.map((r) => r.id)).size !== a.length)
        c.addIssue({
          code: "custom",
          message: "Identifiant éditorial en double.",
        });
  });
export type Press = z.infer<typeof pressSchema>;
export type Fact = z.infer<typeof fact>;
export type Decision = z.infer<typeof decision>;
export type Thread = z.infer<typeof thread>;
export type Job = z.infer<typeof job>;
export type Result = z.infer<typeof result>;
export type Snapshot = z.infer<typeof printable>;
export type Section = Snapshot["sections"][number];
