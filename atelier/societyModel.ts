import { z } from "zod";
export const templates = [
  "Famille",
  "Clan",
  "Maison noble",
  "Guilde",
  "Entreprise",
  "Organisation criminelle",
  "Ordre religieux",
  "Parti politique",
  "Royaume",
  "Civilisation",
  "Personnalisée",
] as const;
export const regimes = [
  "Conseil des anciens",
  "Patriarcat",
  "Matriarcat",
  "Héréditaire",
  "Direction élue",
  "Direction militaire",
  "Actionnariat",
  "Direction religieuse",
  "Direction clandestine",
  "Personnalisé",
] as const;
export const values = [
  "Ambition",
  "Cohésion",
  "Traditionalisme",
  "Pragmatisme",
  "Honneur",
  "Agressivité",
  "Discrétion",
  "Solidarité",
  "Tolérance",
  "Opportunisme",
] as const;
export const assets = [
  "Richesse",
  "Influence",
  "Réputation",
  "Armée",
  "Renseignement",
  "Effectifs",
  "Stabilité",
  "Légitimité",
] as const;
export const treaties = [
  "Alliance",
  "Contrat",
  "Mariage politique",
  "Financement",
  "Embargo",
  "Espionnage",
  "Insurrection",
  "Guerre",
  "Paix",
  "Absorption",
  "Fédération",
] as const;
export const actsOfState = [
  ...treaties,
  "Mission",
  "Recrutement",
  "Réforme",
  "Scission",
  "Succession",
  "Mariage",
  "Séparation",
  "Adoption",
  "Naissance",
  "Transmission",
  "Perte",
  "Falsification",
  "Vol",
  "Redécouverte",
] as const;
export const historicalViews = [
  "Publique",
  "Réelle",
  "Secrète",
  "Point de vue",
] as const;
export type View = (typeof historicalViews)[number];
export type Act = (typeof actsOfState)[number];
const text = z.string(),
  key = text.regex(/^[\w-]{1,120}$/).refine((k) => !(k in Object.prototype)),
  bool = z.boolean(),
  int = z.int(),
  rate = int.min(0).max(5),
  percent = int.min(0).max(100);
const fresh = () => crypto.randomUUID();
const memberSchema = z.object({
  who: key,
  role: text.default("Membre"),
  influence: percent.default(50),
  loyalty: rate.default(3),
  privileged: bool.default(false),
  start: int.optional(),
  end: int.optional(),
});
export type Member = z.infer<typeof memberSchema>;
export const member = (who: string): Member => memberSchema.parse({ who });
const aim = z.object({
  speeches: z.array(z.object({ who: key, yes: text, no: text })).default([]),
  after: text.default(""),
  onFailure: bool.default(false),
  id: key,
  title: text,
  act: z.enum(actsOfState),
  target: text.default(""),
  agent: text.default(""),
  other: text.default(""),
  importance: rate.default(4),
  budget: percent.default(40),
  since: int.optional(),
  due: int.optional(),
  hidden: bool.default(false),
  sacrifice: text.default(""),
  forbidden: z.array(z.enum(assets)).default([]),
  memo: text.default(""),
  version: text.default(""),
});
export type Plan = z.infer<typeof aim>;
export const planOf = (
  title: string,
  act: Act = "Mission",
  target = "",
): Plan => aim.parse({ id: fresh(), title, act, target });
const record = z.object({
  id: key,
  title: text,
  public: text.default(""),
  inside: text.default(""),
  secret: text.default(""),
  personal: text.default(""),
  historical: text.default(""),
  truth: text.default(""),
  keeper: text.default(""),
  since: int.default(0),
  lost: bool.default(false),
});
export type Archive = z.infer<typeof record>;
export const archive = (title: string): Archive =>
  record.parse({ id: fresh(), title });
const houseSchema = z.object({
  id: key,
  name: text,
  type: text,
  since: int.default(0),
  enabled: bool.default(true),
  mode: z.enum(["", "A", "B", "C"]).default(""),
  shield: bool.default(false),
  system: z.enum(regimes).default("Conseil des anciens"),
  custom: text.default(""),
  leader: text.default(""),
  heir: text.default(""),
  members: z.array(memberSchema).default([]),
  character: z.partialRecord(z.enum(values), rate).default({}),
  stock: z
    .partialRecord(z.enum(assets), percent)
    .default({ Richesse: 60, Influence: 50, Réputation: 50, Stabilité: 60 }),
  population: int.min(0).max(1e12).default(100),
  plans: z.array(aim).default([]),
  records: z.array(record).default([]),
  blocked: z.array(z.enum(actsOfState)).default([]),
  family: bool.default(false),
});
export type House = z.infer<typeof houseSchema>;
export const house = (id: string, name: string, type: string): House => {
  const h = houseSchema.parse({ id, name, type });
  if (["Famille", "Clan", "Maison noble", "Royaume"].includes(type)) {
    h.system = "Héréditaire";
    h.family = true;
    h.character = { Solidarité: 5, Traditionalisme: 4 };
  }
  if (type === "Entreprise" || type === "Guilde") {
    h.system = "Actionnariat";
    h.character = { Opportunisme: 5, Ambition: 4 };
  }
  if (type === "Organisation criminelle") {
    h.system = "Direction clandestine";
    h.character = { Discrétion: 5, Honneur: 1 };
    h.stock.Renseignement = 80;
  }
  if (type === "Ordre religieux") {
    h.system = "Direction religieuse";
    h.character = { Traditionalisme: 5, Honneur: 4 };
  }
  if (type === "Parti politique") h.system = "Direction élue";
  if (type === "Civilisation") h.stock.Armée = 60;
  return h;
};
const age = int.min(0).max(1000000);
const rules = z.object({
  race: text,
  adult: age.default(18),
  lifespan: age.default(82),
  fertility: percent.default(12),
  accident: percent.default(0),
  aging: bool.default(true),
  birth: bool.default(true),
  adoption: bool.default(true),
  marriage: bool.default(true),
  inherit: bool.default(true),
  death: bool.default(true),
});
export type Rules = z.infer<typeof rules>;
export const familyRules = (race: string): Rules => rules.parse({ race });
export const personSchema = z.object({
  who: key,
  name: text,
  race: text.default("Humain"),
  age,
  parents: z.array(key).default([]),
  partner: text.default(""),
  born: int.optional(),
  died: int.optional(),
  wealth: int.min(0).default(10),
  immortal: bool.default(false),
  frozen: bool.default(false),
  protected: bool.default(false),
  honor: rate.default(3),
  ambition: rate.default(3),
  sex: text.default(""),
  adopted: bool.default(false),
  education: text.default(""),
});
export type Life = z.infer<typeof personSchema>;
export const life = (who: string, name: string, age: number): Life =>
  personSchema.parse({ who, name, age });
const link = z.object({
  from: key,
  to: key,
  kind: text,
  hidden: bool,
  witnesses: z.array(key),
  tick: int,
  until: int.optional(),
});
export type Pact = z.infer<typeof link>;
export const societySchema = z.object({
  annualSteps: z.union([z.literal(1), z.literal(64)]).default(1),
  houses: z.array(houseSchema).default([]),
  lives: z.array(personSchema).default([]),
  rules: z.array(rules).default([]),
  links: z.array(link).default([]),
  generations: bool.default(false),
  yearDays: int.min(1).max(9999).default(365),
  promotions: z
    .array(z.object({ person: key, card: key, tick: int }))
    .default([]),
});
const ballot = z.object({
  who: key,
  name: text,
  seat: text.default(""),
  side: text.default(""),
  yes: bool,
  power: int.nonnegative(),
  reason: text,
  line: text,
  betrays: bool.default(false),
});
export type Vote = z.infer<typeof ballot>;
export const affair = z.object({
  house: key,
  other: text.default(""),
  delegate: text.default(""),
  mandate: text.default(""),
  votes: z.array(ballot).default([]),
  witnesses: z.array(key).default([]),
  cost: percent.default(0),
  explanation: text.default(""),
  outcome: text.default(""),
  related: text.default(""),
  subject: text.default(""),
  partner: text.default(""),
  successor: text.default(""),
  child: personSchema.optional(),
  split: houseSchema.optional(),
  record: text.default(""),
  version: text.default(""),
  changes: z.partialRecord(z.enum(assets), int).default({}),
  impact: z.partialRecord(z.enum(assets), int).default({}),
  trait: z.enum(values).optional(),
  drift: int.default(0),
  population: int.default(0),
  deliberation: int.nonnegative().default(0),
  directed: text.default(""),
  year: int.nonnegative().optional(),
  automatic: bool.default(false),
});
export type Affair = z.infer<typeof affair>;
