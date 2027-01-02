import { z } from "zod";

export const routes = [
  "Le royaume impossible",
  "Le sang et le mensonge",
  "Les trois héritiers",
] as const;
export const moves = [
  "Proclamer",
  "Financer en secret",
  "Changer de camp",
  "Protéger",
  "Négocier",
  "Dénoncer",
] as const;
export type Move = (typeof moves)[number];
export const schemes = [
  "Faux testament",
  "Vol du testament",
  "Filiation révélée",
  "Mariage clandestin",
  "Accusation d’illégitimité",
  "Achat de voix",
  "Discrédit",
  "Destitution",
  "Enlèvement",
  "Emprisonnement",
  "Assassinat",
  "Protection secrète",
  "Fuite organisée",
] as const;
export type Scheme = (typeof schemes)[number];
const key = z.string().min(1).max(120),
  text = z.string();
export const courtEvent = z.object({
  home: key,
  stage: z.enum([
    "Préparatifs",
    "Appui",
    "Complot",
    "Indice",
    "Négociations",
    "Ultimatum",
    "Guerre",
    "Campagne",
    "Défection",
    "Règlement",
    "Exil",
    "Réhabilitation",
    "Retour",
  ]),
  source: key.optional(),
  speaker: key,
  candidate: key,
  target: key.optional(),
  previous: key.optional(),
  faction: text.optional(),
  motive: text,
  move: z.enum(moves).optional(),
  scheme: z.enum(schemes).optional(),
  force: z.int().min(-150).max(150),
  evidence: text.optional(),
  testimony: text.optional(),
  reputation: z
    .object({ official: text, loyal: text, family: text, truth: text })
    .optional(),
  reputationOf: key.optional(),
  manual: z.boolean().optional(),
  sealed: z.boolean().optional(),
});
export type CourtEvent = z.infer<typeof courtEvent>;
