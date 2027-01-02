import { z } from "zod";
export const pathsOfDur = [
  "Les enfants du pardon",
  "Le prix du sang",
  "Les mensonges de nos pères",
] as const;
export const attitudes = ["Libre", "Pardon", "Vengeance", "Vérité"] as const;
export const positions = [
  "Fidèle",
  "Revanchard",
  "Conciliateur",
  "Indifférent",
  "Opportuniste",
  "Enquêteur",
  "Dissident",
  "Fanatique",
] as const;
export const terms = [
  "Excuses publiques",
  "Compensation",
  "Restitution",
  "Monument commun",
  "Ouverture des archives",
  "Alliance matrimoniale",
  "Serment de secours",
  "Amnistie",
  "Procès historique",
  "Rencontre secrète",
  "Alliance de sang",
  "Protection militaire",
  "Dette d’honneur",
  "Pacte secret",
  "Rendre un objet familial",
  "Adoption d’un héritier",
  "Soutien financier",
] as const;
export const steps = [
  "Apaisement",
  "Méfiance",
  "Rivalité",
  "Hostilité",
  "Vendetta",
  "Crise politique",
  "Guerre ouverte",
];
export type Initiative =
  | "Négocier"
  | "Accepter"
  | "Refuser"
  | "Contre-proposer"
  | "Honorer"
  | "Trahir"
  | "Enquêter"
  | "Dissimuler"
  | "Relancer la vendetta"
  | "Pardonner";
const pct = z.int().min(0).max(100),
  n = z.int().nonnegative(),
  str = z.string();
const party = z.object({
  house: str.min(1),
  kin: str,
  who: str,
  witness: str,
  generation: n,
  stance: z.enum(positions),
  story: str,
  resentment: pct,
  revenge: pct,
  trust: pct,
  talk: pct,
  reliability: pct,
  influence: pct,
});
export const caseFile = z.object({
  root: str.min(1),
  title: str,
  year: n,
  since: n,
  due: n,
  level: z.int().min(0).max(6),
  action: z.enum([
    "Ouverture",
    "Proposition",
    "Contre-offre",
    "Refus",
    "Accord",
    "Respect",
    "Rupture",
    "Représailles",
    "Archives",
    "Oubli",
    "Dissimulation",
    "Pardon",
  ]),
  sides: z.tuple([party, party]),
  turn: z.union([z.literal(0), z.literal(1)]),
  clauses: z.array(z.enum(terms)),
  outcome: str,
  proof: str.optional(),
  sealed: z.boolean().optional(),
  closed: z.boolean(),
  reopened: z.boolean().optional(),
});
export type Feud = z.infer<typeof caseFile>;
export type Side = z.infer<typeof party>;
