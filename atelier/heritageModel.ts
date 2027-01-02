import { z } from "zod";
const key = z
    .string()
    .regex(/^[\w-]{1,120}$/)
    .refine((k) => !(k in Object.prototype)),
  step = z.int().nonnegative();
export const heritage = z.object({
  since: step,
  story: z.int().min(0).max(2).optional(),
});
export const media = [
  "Archives",
  "Tradition orale",
  "Objet",
  "Tradition familiale",
  "Secret",
  "Légende",
] as const;
export const occasions = [
  "Délai",
  "Majorité",
  "Couronne",
  "Guerre",
  "Naissance",
  "Mariage",
  "Ruine",
  "Rencontre",
  "Enquête",
  "Extinction",
  "Succession",
] as const;
export const bequests = [
  "Lettre",
  "Mission",
  "Confession",
  "Promesse",
  "Legs conditionnel",
  "Objet de famille",
  "Funérailles",
  "Secret de famille",
] as const;
export const names = [
  "Renier mon nom",
  "Prendre le nom du conjoint",
  "Fonder une branche",
  "Réhabiliter ma famille",
  "Révéler un crime",
  "Revendiquer un ancêtre",
  "Usurper un nom",
] as const;
export const traditions = [
  "Solidarité",
  "Médecine",
  "Armée",
  "Commerce",
  "Études",
  "Méfiance",
  "Clandestinité",
  "Honneur",
] as const;
export const clause = z.object({
  kind: z.enum(bequests),
  medium: z.enum(media),
  condition: z.enum(occasions),
  years: step.max(10000),
  depth: step.min(1).max(100),
  text: z.string().trim().min(1).max(1200),
  recipient: key.optional(),
});
export type Clause = z.infer<typeof clause>;
export type Tradition = (typeof traditions)[number];
export type NameAction = (typeof names)[number];
const delta = z.int().min(-100).max(100);
export const echo = z.object({
  origin: key,
  stage: z.enum(["Fondation", "Transmission", "Réponse", "Perte"]),
  holder: key,
  generation: step,
  home: key,
  medium: z.enum(media),
  tradition: z.enum(traditions),
  condition: z.enum(occasions),
  years: step,
  depth: step,
  clause: clause.optional(),
  title: z.string().max(220),
  account: z.string().max(1800),
  evidence: z.string().max(250).optional(),
  witnesses: z.array(key).max(18).optional(),
  family: delta.default(0),
  local: delta.default(0),
  institution: delta.default(0),
  money: delta.default(0),
  skill: delta.default(0),
  influence: delta.default(0),
  esteem: delta.default(0),
  name: z.string().max(90).optional(),
  choice: z.int().max(12).nonnegative().optional(),
  other: key.optional(),
  subject: key.optional(),
  victims: z.array(key).max(12).optional(),
  benefit: z.array(key).max(12).optional(),
  source: key.optional(),
  sign: z.int().min(-1).max(1).default(1),
});
export type Echo = z.infer<typeof echo>;

// No missing, cross-linked, post-closure or retroactive transmissions in imported journals.
export function checkHeritage(
  w: import("./worldModel").World,
  format: number,
  fail: (reason: string) => void,
  year: number,
) {
  const setup = w.heritage;
  if (!setup && !w.pending?.echo && !w.log.some((e) => e.echo)) return;
  if (
    !setup ||
    !w.play ||
    format < 20 ||
    setup.since < w.play.since ||
    setup.since > w.tick ||
    (setup.story !== undefined && setup.since !== 0)
  )
    return fail("Activation des héritages incompatible");
  const chains = new Map<
      string,
      {
        id: string;
        generation: number;
        holder: string;
        root: Echo;
        since: number;
      }
    >(),
    people = new Set(w.society.lives.map((p) => p.who));
  const houses = new Set(w.society.houses.map((h) => h.id));
  const seen = new Set<string>();
  for (const e of [...w.log, ...(w.pending ? [w.pending] : [])]) {
    if (e.affair?.child && e.kind !== "Auteur" && e.result === "Réussite")
      people.add(e.affair.child.who);
    const a = e.echo;
    if (a) {
      const prior = chains.get(a.origin),
        root = a.stage === "Fondation",
        closed = a.stage === "Perte" || a.stage === "Réponse";
      if (
        e.tick < setup.since ||
        seen.has(e.id) ||
        !people.has(a.holder) ||
        !houses.has(a.home) ||
        (a.clause &&
          (!root ||
            !e.private ||
            a.clause.depth !== a.depth ||
            a.clause.condition !== a.condition ||
            a.clause.years !== a.years ||
            a.clause.medium !== a.medium ||
            (a.clause.recipient && !people.has(a.clause.recipient)))) ||
        (a.source && !seen.has(a.source)) ||
        (root
          ? a.origin !== e.id || a.generation !== 0 || prior
          : !prior ||
            prior.id !== e.parent ||
            prior.root.condition !== a.condition ||
            prior.root.years !== a.years ||
            prior.root.depth !== a.depth ||
            (a.stage === "Réponse" &&
              (a.generation < a.depth ||
                e.tick - prior.since < a.years * year ||
                a.choice === undefined ||
                a.choice > 2)) ||
            (a.stage === "Transmission" && a.holder === prior.holder) ||
            (!e.private && !(a.stage === "Réponse" && a.choice === 2)) ||
            e.actor !== a.holder ||
            a.generation !==
              prior.generation + (a.stage === "Transmission" ? 1 : 0) ||
            (closed && a.holder !== prior.holder) ||
            e.lived ||
            e.affair ||
            e.plot ||
            e.saga)
      )
        fail("Chaîne de transmission incohérente");
      if (e !== w.pending) {
        if (closed || (!root && e.kind === "Auteur")) chains.delete(a.origin);
        else if (e.kind !== "Auteur" && e.result === "Réussite")
          chains.set(a.origin, {
            id: e.id,
            generation: a.generation,
            holder: a.holder,
            root: prior?.root ?? a,
            since: prior?.since ?? e.tick,
          });
      }
    }
    if (e !== w.pending && e.kind !== "Auteur" && e.result === "Réussite") {
      if (e.affair?.split) houses.add(e.affair.split.id);
      if (
        a?.stage === "Fondation" &&
        e.act === "Fonder une branche" &&
        a.name
      ) {
        if (houses.has(e.id)) fail("Branche familiale déjà présente");
        houses.add(e.id);
      }
    }
    seen.add(e.id);
  }
}
