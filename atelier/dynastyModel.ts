import { z } from "zod";
const text = z.string(),
  key = text.min(1).max(120),
  int = z.int().nonnegative(),
  pct = int.max(100);
export const laws = [
  "Primogéniture",
  "Ultimogéniture",
  "Patriarcat",
  "Matriarcat",
  "Méritocratie",
  "Élection familiale",
  "Désignation",
  "Partage",
  "Personnalisé",
] as const;
export const origins = ["Conservés", "Perdus", "Cumulables"] as const;
export const forms = [
  "Familiale",
  "Dynastique",
  "Diplomatique",
  "Secrète",
  "Honorifique",
  "Tutelle",
] as const;
export const ties = [
  "Alliance militaire",
  "Accord commercial",
  "Protection",
  "Aucun",
] as const;
export const homes = [
  "Deux maisons",
  "Première maison",
  "Seconde maison",
] as const;
export const ends = [
  "Accord",
  "Partage",
  "Codirection",
  "Exil",
  "Prise de pouvoir",
  "Scission",
  "Guerre civile",
  "Intervention étrangère",
  "Réunification",
] as const;
export const law = z.object({
  system: z.enum(laws).default("Primogéniture"),
  origin: z.enum(origins).default("Cumulables"),
  adopt: z.boolean().default(true),
  spouse: z.boolean().default(false),
  branch: z.boolean().default(false),
  multiple: z.boolean().default(true),
  testament: z.boolean().default(true),
  renounce: z.boolean().default(true),
  will: text.default(""),
  seat: text.default(""),
  keeper: text.default(""),
  property: text.default(""),
  blood: pct.default(55),
  merit: pct.default(30),
  support: pct.default(15),
});
export type Law = z.infer<typeof law>;
export const pact = z.object({
  home: z.enum(homes).default("Deux maisons"),
  name: text.default(""),
  titles: z.boolean().default(true),
  alliance: z.enum(ties).default("Alliance militaire"),
  dot: pct.default(0),
  divorce: z
    .enum(["Libérer les maisons", "Maintenir le traité", "Restituer la dot"])
    .default("Libérer les maisons"),
});
export type PactTerms = z.infer<typeof pact>;
export const claim = z.object({
  id: key,
  legitimacy: pct,
  support: pct,
  army: pct,
  money: pct,
  ambition: pct,
  popularity: pct,
  score: z.int(),
  reason: text,
  minor: z.boolean(),
  backer: text,
});
export type Claim = z.infer<typeof claim>;
export const kinds = [
  "Loi",
  "Union",
  "Adoption",
  "Séparation",
  "Renonciation",
  "Révélation",
  "Naissance",
  "Patrimoine",
  "Succession",
  "Régence",
  "Majorité",
  "Contestation",
  "Verdict",
  "Transmission",
  "Revendication",
  "Refus",
  "Ralliement",
] as const;
export const order = z.object({
  kind: z.enum(kinds),
  home: key,
  other: text.optional(),
  who: text.optional(),
  to: text.optional(),
  form: z.enum(forms).optional(),
  law: law.optional(),
  pact: pact.optional(),
  order: int.optional(),
  choice: z.enum(ends).optional(),
});
export type Order = z.infer<typeof order>;
export const dyn = order.extend({
  reason: text.optional(),
  former: text.optional(),
  rival: text.optional(),
  root: text.optional(),
  until: int.optional(),
  claims: z.array(claim).optional(),
  shares: z.array(z.object({ id: key, amount: int })).optional(),
  seats: z.array(key).optional(),
  keeper: text.optional(),
  office: text.optional(),
  debt: int.optional(),
  affiliations: z.array(key).optional(),
  excluded: z.array(key).optional(),
  sponsor: text.optional(),
});
export type Deed = z.infer<typeof dyn>;
export const dynasty = z.object({
  court: int.optional(),
  since: int,
  opening: z.array(order.extend({ after: int })).default([]),
});
export const paths = [
  "Les deux couronnes",
  "L’enfant sans nom",
  "Le testament de Silas",
] as const;
