import { attitudes } from "./feudModel";
import { permissions, defaultPermissions } from "./scarModel";
import { z } from "zod";
import type { World } from "./worldModel";
import type { Book } from "./model";
import { regimes } from "./societyModel";

export const climates = [
  "Paisible",
  "Équilibré",
  "Instable",
  "Brutal",
  "Personnalisé",
] as const;
export const doctrines = ["Solidarité", "Union", "Fermeture"] as const;
export const durations = ["Immédiate", "Structurelle", "Culturelle"] as const;
export const fronts = [
  "Civile",
  "Militaire",
  "Économique",
  "Familiale",
  "Clandestine",
  "Religieuse",
] as const;
export const stages = [
  "Fondation",
  "Échanges",
  "Rivalité",
  "Crise",
  "Mobilisation",
  "Médiation",
  "Guerre",
  "Campagne",
  "Paix",
  "Relève",
  "Mémoire",
  "Reconstruction",
] as const;
const text = z.string(),
  level = z.int().min(0).max(100);
const rates = z.object({
  pressure: level,
  restraint: level,
  damage: level,
  forget: level,
});
export const climateRates = {
  Paisible: { pressure: 18, restraint: 86, damage: 24, forget: 74 },
  Équilibré: { pressure: 49, restraint: 50, damage: 50, forget: 50 },
  Instable: { pressure: 68, restraint: 30, damage: 63, forget: 38 },
  Brutal: { pressure: 88, restraint: 14, damage: 85, forget: 16 },
};
export const supply = z.object({
  id: text,
  name: text,
  seller: text,
  buyer: text,
  output: level,
  demand: level,
  reserve: level,
});
export type Supply = z.infer<typeof supply>;
const custom = z.object({
  who: text,
  front: z.enum(fronts),
  armed: z.boolean(),
});
export const era = z.object({
  version: z.union([z.literal(1), z.literal(2)]),
  feuds: z.enum(attitudes).optional(),
  scars: permissions.optional(),
  since: z.int().nonnegative(),
  climate: z.enum(climates),
  custom: rates,
  title: text,
  mandate: text,
  founder: text,
  partner: text,
  doctrine: z.enum(doctrines),
  duration: z.enum(durations),
  supplies: z.array(supply),
  profiles: z.array(custom),
  stories: z.array(
    z.object({ title: text, events: z.array(text), at: z.int().nonnegative() }),
  ),
});
export type Era = z.infer<typeof era>;
export const historicalStep = z.object({
  stage: z.enum(stages),
  year: z.int().min(0),
  pair: z.tuple([text, text]),
  tension: level,
  motive: text,
  front: z.enum(fronts).optional(),
  hidden: text.optional(),
  war: text.optional(),
  feud: text.optional(),
  dynasty: text.optional(),
  ally: text.optional(),
  tribute: text.optional(),
  system: z.enum(regimes).optional(),
  displaced: z.int().min(0).optional(),
  remembered: z.enum(durations).optional(),
  versionA: text.optional(),
  versionB: text.optional(),
  route: text.optional(),
  flows: z
    .array(
      z.object({ id: text, left: level, delivered: level, missing: level }),
    )
    .optional(),
  influence: z.int().optional(),
  recovered: text.optional(),
  doctrine: z.enum(doctrines).optional(),
  endYear: z.int().optional(),
  monument: text.optional(),
  ledger: z
    .array(
      z.object({
        who: text,
        wealth: z.int(),
        stability: z.int(),
        population: z.int(),
      }),
    )
    .optional(),
});
export type Step = z.infer<typeof historicalStep>;
export const durTitles = [
  "Les héritiers du dispensaire",
  "La république des quais",
  "Les seigneurs du marché noir",
];
export function goods(
  name: string,
  seller: string,
  buyer: string,
  output = 8,
  demand = 8,
  reserve = 12,
): Supply {
  return {
    id: crypto.randomUUID(),
    name,
    seller,
    buyer,
    output,
    demand,
    reserve,
  };
}
export function enableHistory(b: Book, w: World, policy?: number) {
  const h = w.society.houses.map((x) => x.id),
    dur = policy !== undefined;
  if (b.format === 14) b.format = 15;
  w.era = {
    version: 2,
    scars: defaultPermissions(),
    since: w.tick,
    climate: "Équilibré",
    custom: { ...climateRates.Équilibré },
    founder: h[0] || "",
    partner: h[policy === 1 ? 4 : 1] || "",
    mandate: dur ? w.society.houses[0].plans[0].id : "",
    title: dur ? w.society.houses[0].plans[0].title : "",
    duration: "Culturelle",
    doctrine: doctrines[policy ?? 0],
    supplies: dur
      ? [
          goods("Médicaments", h[1], h[0], 10, 10),
          goods("Soins", h[0], h[4], 8, 10),
          goods("Fret", h[4], h[1], 9, 9),
          goods("Permis de passage", h[2], h[4], 9, 9),
          goods("Vivres", h[3], h[0], 7, 7),
          goods("Passages clandestins", h[5], h[1], 4, 4),
        ]
      : [],
    profiles: dur
      ? [
          { who: h[2], front: "Militaire", armed: true },
          { who: h[5], front: "Clandestine", armed: true },
        ]
      : [],
    stories: [],
  };
  return w.era;
}
export const tuning = (r: Era) =>
  r.climate === "Personnalisé" ? r.custom : climateRates[r.climate];
