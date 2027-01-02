import { heritage, echo } from "./heritageModel";
import { roles, lived } from "./incarnationModel";
import { courtEvent } from "./courtModel";
import { dynasty, dyn } from "./dynastyModel";
import { caseFile } from "./feudModel";
import { scar } from "./scarModel";
import { era, historicalStep } from "./horizonModel";
import { sagaSettings, crossing, move, legacy } from "./sagaModel";
import { settings, plotStep } from "./plotModel";
import { societySchema, affair } from "./societyModel";
import { z } from "zod";

export const policiesWorld = ["A", "B", "C"] as const;
export const modesWorld = ["Classique", "Hybride", "Immersion"] as const;
export const paces = ["Narratif", "Quotidien", "Détaillé"] as const;
export const periods = ["Matin", "Après-midi", "Soir", "Nuit"] as const;
export const skills = [
  "Initiative",
  "Patience",
  "Impulsivité",
  "Discipline",
  "Audace",
  "Opportunisme",
  "Prudence",
  "Manipulation",
] as const;
export const circulation = [
  "Libre",
  "Jamais",
  "Confident",
  "Faveur",
  "Pression",
  "Accident",
  "Condition",
] as const;
export const families = {
  Sociale: ["Visiter", "Inviter", "Remercier", "Présenter ses excuses"],
  Investigation: ["Enquêter", "Interroger", "Vérifier", "Surveiller"],
  Communication: ["Écrire", "Prévenir", "Relayer une rumeur"],
  Professionnelle: ["Travailler", "Négocier", "Recruter", "Démissionner"],
  Relationnelle: ["Séduire", "Éviter", "Protéger", "Se réconcilier"],
  Politique: [
    "Convaincre",
    "Soutenir",
    "Dénoncer",
    "Conspirer",
    "Renverser un gouvernement",
    "Déclarer la guerre",
  ],
  Personnelle: [
    "Se reposer",
    "Réfléchir",
    "Prier",
    "Étudier",
    "Boire",
    "Disparaître",
  ],
  Conflictuelle: ["Menacer", "Provoquer", "Trahir", "Se venger"],
};
export const acts = Object.values(families).flat();
export const grave = [
  "Démissionner",
  "Dénoncer",
  "Conspirer",
  "Renverser un gouvernement",
  "Déclarer la guerre",
  "Disparaître",
  "Trahir",
  "Se venger",
  "Menacer",
];
const text = z.string(),
  key = text.regex(/^[\w-]{1,120}$/).refine((k) => !(k in Object.prototype)),
  num = z.int(),
  rate = num.min(0).max(5),
  flag = z.boolean(),
  hour = num.min(0).max(23);
const objective = z.object({
  id: key,
  title: text,
  opening: text.default(""),
  positive: text.default(""),
  negative: text.default(""),
  why: text.default(""),
  action: text.default("Enquêter"),
  target: text.default(""),
  location: text.default(""),
  since: num.optional(),
  due: num.optional(),
  importance: rate.default(4),
  urgency: rate.default(3),
  secret: flag.default(true),
  major: flag.default(false),
  fixed: flag.default(false),
  helpers: z.array(key).default([]),
  rivals: z.array(key).default([]),
  sacrifice: text.default(""),
  success: text.default(""),
  abandon: text.default(""),
  requires: text.default(""),
  stop: text.default(""),
  chance: num.min(0).max(100).default(75),
});
export type Goal = z.infer<typeof objective>;
export const goal = (title: string, target = ""): Goal =>
  objective.parse({ id: crypto.randomUUID(), title, target });
const actor = z.object({
  who: key,
  enabled: flag.default(true),
  mode: z.enum(["", "A", "B", "C"]).default(""),
  protected: flag.default(false),
  skills: z.partialRecord(z.enum(skills), rate).default({}),
  schedule: z.array(text).length(4).default(["", "", "", ""]),
  activities: z
    .array(text)
    .length(4)
    .default(["Travailler", "Travailler", "Visiter", "Se reposer"]),
  goals: z.array(objective).default([]),
});
export type Actor = z.infer<typeof actor>;
export const profile = (who: string): Actor => actor.parse({ who });
const location = z.object({
  id: key,
  name: text,
  open: hour.default(0),
  close: num.min(1).max(24).default(24),
  allowed: z.array(key).default([]),
  travel: hour.default(0),
  description: text.default(""),
});
export type Place = z.infer<typeof location>;
export const place = (name: string): Place =>
  location.parse({ id: crypto.randomUUID(), name });
export const signal = z.object({
  id: key,
  from: key,
  text,
  topic: text.default(""),
  source: text,
  rule: z.enum(circulation),
  at: num,
  confidant: text.default(""),
  condition: text.default(""),
  certainty: rate.default(3),
  versions: z.array(text).default([]),
});
export type Signal = z.infer<typeof signal>;
const news = z.object({
  root: key,
  parent: text,
  version: text,
  certainty: rate,
  hops: num.nonnegative(),
});
const line = z.object({ speaker: key, text });
export type Speech = z.infer<typeof line>;
export const event = z.object({
  echo: echo.optional(),
  lived: lived.optional(),
  history: historicalStep.optional(),
  dyn: dyn.optional(),
  court: courtEvent.optional(),
  feud: caseFile.optional(),
  scars: z.array(scar).optional(),
  saga: crossing.optional(),
  moves: z.array(move).optional(),
  legacies: z.array(legacy).optional(),
  causes: z.array(key).optional(),
  plot: plotStep.optional(),
  affair: affair.optional(),
  id: key,
  at: num,
  tick: num.nonnegative(),
  actor: key,
  target: text,
  place: text,
  act: text,
  what: text,
  why: text,
  score: num,
  major: flag,
  private: flag.default(false),
  kind: z.enum([
    "Action",
    "Rencontre",
    "Message",
    "Transmission",
    "Auteur",
    "Objectif",
    "Conseil",
    "Génération",
    "Diplomatie",
    "Archives",
    "Organisation",
    "Intrigue",
    "Saga",
  ]),
  result: z.enum([
    "Réussite",
    "Échec",
    "Interruption",
    "Imprévu",
    "Refus",
    "Abandon",
  ]),
  parent: text.default(""),
  goal: text.default(""),
  news: news.optional(),
  meeting: text.optional(),
  lines: z.array(line).default([]),
  next: objective.optional(),
  model: flag.default(false),
  approved: flag.default(false),
  alternatives: z.array(text).default([]),
});
export type Incident = z.infer<typeof event>;
export const worldSchema = z.object({
  heritage: heritage.optional(),
  play: roles.optional(),
  dynasty: dynasty.optional(),
  era: era.optional(),
  saga: sagaSettings.prefault({}),
  plots: settings.prefault({}),
  society: societySchema.prefault({}),
  path: key,
  clock: text,
  start: num,
  end: num,
  pace: z.enum(paces),
  mode: z.enum(policiesWorld),
  tick: num.nonnegative(),
  seed: num.min(1).max(9999999),
  people: z.array(actor),
  places: z.array(location),
  signals: z.array(signal),
  actions: z.array(objective),
  log: z.array(event),
  pending: event.optional(),
  pauseMajor: flag.default(false),
  source: text.default(""),
  base: z.array(key).default([]),
});
export type World = z.infer<typeof worldSchema>;

export const yearLength = (w: World) =>
  units(w) *
  (w.clock === "Année" ? 1 : w.clock === "Date" ? 365 : w.society.yearDays);
export function units(w: World) {
  if (w.clock === "Année" && w.society?.annualSteps === 64) return 64;
  return w.pace === "Détaillé" ? 24 : w.pace === "Quotidien" ? 4 : 1;
}
function serialDate(n: number) {
  return (
    Date.UTC(Math.floor(n / 10000), (Math.floor(n / 100) % 100) - 1, n % 100) /
    86400000
  );
}
export function shift(clock: string, n: number, d: number) {
  if (clock !== "Date") return n + d;
  const date = new Date((serialDate(n) + d) * 86400000);
  return (
    date.getUTCFullYear() * 10000 +
    (date.getUTCMonth() + 1) * 100 +
    date.getUTCDate()
  );
}
export function span(clock: string, start: number, end: number) {
  if (![start, end].every((n) => Number.isSafeInteger(n) && Math.abs(n) < 1e10))
    return 0;
  if (clock !== "Date") return Math.max(0, end + 1 - start);
  if (
    [start, end].some(
      (n) => n < 10000101 || n > 99991231 || shift(clock, n, 0) !== n,
    )
  )
    return 0;
  return Math.max(0, serialDate(end) + 1 - serialDate(start));
}
export const slots = (w: World) => span(w.clock, w.start, w.end) * units(w);
export const dayAt = (w: World, t = w.tick) =>
  shift(
    w.clock,
    w.start,
    Math.floor(Math.min(t, Math.max(0, slots(w) - 1)) / units(w)),
  );
export function moment(w: World, t = w.tick) {
  const i = t % units(w);
  const h = units(w) === 24 ? i : units(w) === 4 ? [8, 14, 19, 23][i] : 12;
  const part = h < 6 || h >= 22 ? 3 : h < 12 ? 0 : h < 18 ? 1 : 2;
  return {
    h,
    part,
    label:
      w.pace === "Narratif"
        ? ""
        : w.pace === "Quotidien"
          ? periods[i]
          : h + " h",
  };
}
