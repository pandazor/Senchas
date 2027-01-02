import { z } from "zod";
const key = z
    .string()
    .regex(/^[\w-]{1,120}$/)
    .refine((k) => !(k in Object.prototype)),
  step = z.int().nonnegative();
export const roles = z.object({
  founder: key,
  since: step,
  auto: z.boolean().default(false),
  home: key,
});
export const activities = {
  Personnel: ["Journal", "Étudier", "Travailler", "Se reposer", "Voyager"],
  Relations: [
    "Rencontrer",
    "Écrire",
    "Présenter ses excuses",
    "Se rapprocher",
    "Défier",
  ],
  Famille: [
    "Former",
    "Prendre sous son aile",
    "Confier un secret",
    "Faire un don",
    "Se marier",
    "Adopter",
    "Accueillir un enfant",
    "Testament",
  ],
  Économie: ["Investir", "Emprunter", "Rembourser"],
  Politique: [
    "Proclamer",
    "Financer en secret",
    "Changer de camp",
    "Négocier",
    "Protéger",
    "Dénoncer",
    "Revendiquer",
  ],
  Clandestin: ["Enquêter", "Espionner", "Dissimuler"],
  Armée: ["S’engager", "Commander", "Déserter"],
} as const;
export type Verb = (typeof activities)[keyof typeof activities][number];
export const verbs = Object.values(activities).flat();
const delta = z.int().min(-100).max(100).default(0);
export const lived = z.object({
  verb: z.enum([...verbs, "Relais"]),
  duration: step.default(1),
  money: delta,
  health: delta,
  influence: delta,
  reputation: delta,
  skills: delta,
  bond: delta,
  debt: delta,
  lesson: delta,
  auto: z.boolean().default(false),
  home: key.optional(),
  location: z.string().optional(),
  detail: z.string().max(1200).optional(),
});
export type Lived = z.infer<typeof lived>;
