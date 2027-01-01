import { z } from "zod";
export const protectionLabels = {
  injuries: "Blessures permanentes",
  disappearances: "Disparitions et captivité",
  upheavals: "Bouleversements personnels",
  fatalities: "Décès des suites d’une blessure de guerre",
};
export const permissions = z.object({
  injuries: z.boolean(),
  disappearances: z.boolean(),
  upheavals: z.boolean(),
  fatalities: z.boolean(),
});
export const defaultPermissions = () => ({
  injuries: true,
  disappearances: true,
  upheavals: true,
  fatalities: true,
});
const text = z.string(),
  number = z.int(),
  power = number.min(0).max(100);
export const currents = [
  "Loyalistes",
  "Réformateurs",
  "Vétérans",
  "Revanchards",
  "Clandestins",
] as const;
const faction = z.object({
  name: z.enum(currents),
  power,
  members: z.array(text),
  leader: text,
  sponsor: text.optional(),
  infiltrator: text.optional(),
});
export type Faction = z.infer<typeof faction>;
export const legacyKinds = [
  "Matériel",
  "Moral",
  "Politique",
  "Affectif",
  "Conflictuel",
  "Culturel",
  "Secret",
  "Symbolique",
] as const;
export const scar = z.object({
  kind: z.enum([
    "Destin",
    "Transmission",
    "Courant",
    "Institution",
    "Archives",
    "Réconciliation",
    "Retour",
    "Deuil",
  ]),
  root: text,
  source: text,
  year: number.nonnegative(),
  house: text,
  other: text,
  title: text,
  account: text,
  until: number.nonnegative().optional(),
  who: text.optional(),
  role: text.optional(),
  from: text.optional(),
  kin: text.optional(),
  status: z
    .enum([
      "Blessure",
      "Disparition",
      "Captivité",
      "Exil",
      "Promotion",
      "Ruine",
      "Fortune",
      "Secours",
      "Engagement",
      "Séparation",
      "Retour",
    ])
    .optional(),
  honor: number.optional(),
  ambition: number.optional(),
  loyalty: number.optional(),
  wealth: number.optional(),
  voice: text.optional(),
  family: text.optional(),
  legend: text.optional(),
  conviction: text.optional(),
  heritage: z.enum(legacyKinds).optional(),
  generation: number.nonnegative().optional(),
  choice: z
    .enum(["Assumer", "Ignorer", "Contester", "Détourner", "Réconcilier"])
    .optional(),
  pressure: number.min(-20).max(20).default(0),
  power: power.optional(),
  parties: z.array(faction).optional(),
  policy: z
    .enum(["Réforme", "Scission", "Renversement", "Maintien"])
    .optional(),
});
export type Scar = z.infer<typeof scar>;
