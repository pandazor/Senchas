import { checkHeritage } from "./heritageModel";
import { manuscriptSchema } from "./manuscriptModel";
import { worldSchema, slots, yearLength } from "./worldModel";
import { z } from "zod";
export const id = () => crypto.randomUUID() as string;
export const intents = {
  study: "Enquêter",
  care: "Protéger",
  broker: "Négocier",
  merchant: "Coopérer",
  private: "Rester discret",
};
export const levels = [
  "Ignore",
  "Incapable de l’imaginer",
  "Rumeur",
  "Soupçonne",
  "En partie",
  "Totalement",
] as const;
const str = z.string(),
  num = z.int(),
  uid = str.regex(/^[\w-]{1,120}$/).refine((k) => !(k in Object.prototype));
const picture = str.regex(
  /^(?:|cargo|data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+)$/,
);
const choiceBase = z.object({
  id: uid,
  label: str,
  result: str,
  intent: z.enum(intentsKeys()),
  need: z.array(z.array(str)).default([]),
  hidden: z.boolean().default(false),
  outcome: z.enum(["", "partial"]).default(""),
  trade: num.default(0),
  under: num.default(0),
  cost: num.default(0),
  reward: num.default(0),
  wait: num.default(0),
});
function intentsKeys() {
  return ["merchant", "private", "broker", "study", "care"] as const;
}
const sceneBase = z.object({
  id: uid,
  title: str,
  body: str,
  category: str,
  after: str.default(""),
  chapter: num.default(0),
  priority: num.default(0),
  delay: num.default(0),
  duration: num.default(0),
  random: z.boolean().default(false),
  when: z.array(str).default([]),
  choices: z.array(choiceBase),
});
export const permissions = [
  "Par défaut",
  "Libre",
  "Confident seulement",
  "Garder le silence",
  "Sur demande",
  "Sous condition",
] as const;
export const interests = [
  "Non concerné",
  "Indifférent",
  "Faible",
  "Normal",
  "Important",
  "Obsessionnel",
] as const;
export const stances = ["Sincère", "Se trompe", "Ment"] as const;
const knowledge = z.object({
  learned: num.optional(),
  interest: z.enum(interests).optional(),
  stance: z.enum(stances).optional(),
  story: str.optional(),
  when: str.optional(),
  via: str.optional(),
  trust: num.min(0).max(5).optional(),
  condition: str.optional(),
  hideSource: z.boolean().optional(),
  who: uid,
  level: z.enum(levels),
  version: str,
  source: str.optional(),
  share: z.enum(permissions).optional(),
});
export type Knowledge = z.infer<typeof knowledge>;
const discovery = knowledge.extend({ id: uid, fact: str });
export type Discovery = z.infer<typeof discovery>;
const paragraph = z.object({
  id: uid,
  title: str,
  text: str,
  known: z.array(knowledge),
  secret: z.boolean().optional(),
  keywords: str.optional(),
});
const chapter = z.object({
  id: uid,
  title: str,
  paragraphs: z.array(paragraph),
});
const part = z.object({ id: uid, title: str, chapters: z.array(chapter) });
const response = z.object({
  id: uid,
  speaker: str,
  line: str,
  fact: str.default(""),
});
const choiceSchema = choiceBase.extend({
  learn: z.array(discovery).default([]),
  later: str.default(""),
  next: str.default(""),
  end: z.literal(true).optional(),
  route: str.default(""),
  access: z.enum(["", "Ouvrir", "Fermer"]).default(""),
  set: z.array(str).default([]),
  lines: z.array(response).default([]),
});
export const sceneSchema = sceneBase.extend({
  draft: z.boolean().default(false),
  choices: z.array(choiceSchema),
  notes: str.default(""),
  timeout: str.default(""),
  participants: z.array(uid).default([]),
  lines: z.array(response).default([]),
  image: picture.default(""),
});
const field = z.object({ id: uid, name: str, value: str, hidden: z.boolean() });
export const traits = [
  "Honneur",
  "Pragmatisme",
  "Loyauté",
  "Sensibilité",
  "Méfiance",
  "Curiosité",
  "Sociabilité",
  "Courage",
  "Ambition",
  "Humour",
] as const;
const personality = z.object({
  Honneur: num,
  Pragmatisme: num,
  Loyauté: num,
  Sensibilité: num,
  Méfiance: num,
  Curiosité: num.default(3),
  Sociabilité: num.default(3),
  Courage: num.default(3),
  Ambition: num.default(3),
  Humour: num.default(3),
});
export const styles = [
  "Neutre",
  "Militaire",
  "Recycleur",
  "Pirate alcoolique",
  "Ministre",
  "Bricoleur",
  "Majordome",
  "Mercenaire",
] as const;
export const temperaments = [
  "Neutre",
  "Tsundere",
  "Yandere",
  "Ami d’enfance",
  "Sage",
  "Strict",
] as const;
export const emotions = [
  "Calme",
  "Inquiétude",
  "Désaccord",
  "Gêne",
  "Colère",
  "Joie",
  "Surprise",
  "Tristesse",
] as const;
export type Emotion = (typeof emotions)[number];
export const triggers = [
  "Toujours possible",
  "Confidence",
  "Conseil",
  "Question sur la source",
  ...emotions,
] as const;
export const ticRule = z.object({
  id: uid,
  text: str,
  trigger: z.enum(triggers),
  position: z.enum(["Début", "Fin", "Geste"]),
  chance: num.min(0).max(100),
});
export const backgrounds = [
  "Passé",
  "Éducation",
  "Convictions",
  "Expertise",
  "Ambitions",
  "Priorité",
  "Préoccupation",
  "Peurs",
  "Contradictions",
  "Limites morales",
  "Sources habituelles",
  "Inspirations",
  "Exemples de dialogue",
] as const;
const percent = (value: number) => num.min(0).max(100).default(value);
const identity = z.object({
  disabled: z.array(z.enum(traits)).default([]),
  background: z.partialRecord(z.enum(backgrounds), str).default({}),
  publicNotes: z.array(z.enum(backgrounds)).default([]),
  memories: z
    .array(
      z.object({
        id: uid,
        text: str,
        share: z.enum(["Privé", "Public", "Confident"]),
        learned: num.optional(),
        emotion: z.enum(emotions),
      }),
    )
    .default([]),
  creativity: percent(50),
  length: percent(45),
  familiarity: percent(30),
  intensity: percent(50),
  pronoun: z.enum(["Vouvoiement", "Tutoiement"]).default("Vouvoiement"),
  variety: z.boolean().default(true),
  greet: z.boolean().default(true),
  adaptive: z.boolean().default(true),
  preferScript: z.boolean().default(true),
  chance: percent(20),
  trigger: z.enum(triggers).default("Toujours possible"),
  rules: z.array(ticRule).default([]),
  sex: str.default("Non précisé"),
  style: z.enum(styles).default("Neutre"),
  temperament: z.enum(temperaments).default("Neutre"),
  tastes: z.boolean().default(false),
  likes: str.default(""),
  dislikes: str.default(""),
  ticOn: z.boolean().default(false),
  tic: str.default(""),
});
export type Identity = z.infer<typeof identity>;
export const ranks = ["Principal", "Secondaire", "Figurant"] as const;
const era = {
  since: num.nonnegative().optional(),
  until: num.nonnegative().optional(),
};
export const calendars = [
  "Chapitre",
  "Jour",
  "Année",
  "Date",
  "Repère",
  "Calendrier imaginaire",
] as const;
export const freedoms = ["Documentaire", "Interprétation", "Uchronie"] as const;
export const policies = ["Auteur", "Bac à sable", "Autonome"] as const;
const frame = z.object({
  tick: num.nonnegative().optional(),
  path: uid.optional(),
  policy: z.enum(policies).optional(),
  at: num.optional(),
  freedom: z.enum(freedoms).optional(),
  occasion: str.optional(),
});
export type Frame = z.infer<typeof frame>;
const member = z.object({
  who: uid,
  start: num.optional(),
  end: num.optional(),
  privileged: z.boolean(),
});
const story = z.object({
  stages: z
    .array(
      z.strictObject({
        at: num,
        role: str,
        text: str,
        origin: str,
        voice: str,
      }),
    )
    .optional(),
  public: str.default(""),
  inside: str.default(""),
  restricted: str.default(""),
  secret: str.default(""),
  since: num.optional(),
  members: z.array(member).default([]),
  appearance: str.default(""),
  youth: str.default(""),
  education: str.default(""),
  life: str.default(""),
  hire: str.default(""),
  values: str.default(""),
  joy: str.default(""),
  regret: str.default(""),
  shared: z.array(str).default([]),
  adultFrom: num.optional(),
});
export type Story = z.infer<typeof story>;
export const sentiments = [
  "Empathie",
  "Loyauté",
  "Amour",
  "Gêne",
  "Respect",
  "Haine",
  "Confiance",
  "Peur",
  "Jalousie",
  "Admiration",
] as const;
const scale = num.min(0).max(5);
const feeling = z.object({
  from: uid,
  to: uid,
  context: str,
  share: z.boolean(),
  since: num.optional(),
  values: z.record(z.enum(sentiments), scale),
});
export type Feeling = z.infer<typeof feeling>;
const source = z.object({
  id: uid,
  title: str,
  author: str,
  origin: str,
  at: num.optional(),
  text: str,
  readers: z.array(uid),
  everyone: z.boolean(),
  share: z.boolean(),
});
export type Source = z.infer<typeof source>;
const witness = z.object({
  who: uid,
  learned: num,
  text: str,
  emotion: z.enum(emotions),
  confidence: scale,
  source: str,
  share: z.boolean(),
});
export type Witness = z.infer<typeof witness>;
export const sensibilities = [
  "Rancune",
  "Indulgence",
  "Susceptibilité",
  "Attachement",
  "Nostalgie",
  "Résilience",
  "Mémoire",
  "Remise en question",
] as const;
export type Sensitivity = (typeof sensibilities)[number];
export const axes = [
  ...sentiments,
  "Gratitude",
  "Culpabilité",
  "Tendresse",
  "Mépris",
  "Attirance",
  "Dépendance affective",
  "Sécurité",
] as const;
export type Axis = (typeof axes)[number];
export const memoryKinds = [
  "Immédiate",
  "Épisodique",
  "Émotionnelle",
  "Relationnelle",
  "Conviction",
] as const;
export const habits = [
  "Surnom",
  "Tutoiement",
  "Vouvoiement",
  "Rituel",
  "Geste",
  "Plaisanterie",
  "Salutation",
  "Sujet sensible",
  "Sujet à éviter",
] as const;
export const duties = [
  "Promesse",
  "Dette",
  "Serment",
  "Menace",
  "Faveur",
  "Objectif commun",
] as const;
export const outcomes = ["Tenue", "Rompue", "Pardonnée", "Annulée"] as const;
export const kinds = [
  "Souvenir",
  "Sentiment",
  "Engagement",
  "Habitude",
  "Humeur",
  "Trait",
  "Journal",
  "Issue",
  "Rappel",
  "Confiance",
] as const;
const mind = z.object({
  temper: z.partialRecord(z.enum(sensibilities), scale).default({}),
  locked: z.array(z.enum(traits)).default([]),
  extra: z.array(z.enum(axes)).default([]),
});
export const changeSchema = z.object({
  tick: num.nonnegative().optional(),
  id: uid,
  at: num,
  occurred: num.optional(),
  who: uid,
  other: uid.optional(),
  kind: z.enum(kinds),
  status: z.enum(["À revoir", "Retenu", "Refusé"]).default("À revoir"),
  text: str.default(""),
  quote: str.default(""),
  reason: str.default(""),
  source: str.default(""),
  meeting: uid.optional(),
  turn: uid.optional(),
  ref: uid.optional(),
  emotion: z.enum(emotions).default("Calme"),
  importance: scale.default(3),
  intensity: scale.default(3),
  confidence: scale.default(3),
  share: z.enum(["Privé", "Public", "Duo", "Confident"]).default("Privé"),
  fixed: z.boolean().default(false),
  fade: z.boolean().default(true),
  memory: z.enum(memoryKinds).default("Épisodique"),
  axis: z.enum([...axes, ...traits]).optional(),
  delta: num.min(-1000).max(1000).default(0),
  due: num.optional(),
  habit: z.enum(habits).default("Surnom"),
  duty: z.enum(duties).default("Promesse"),
});
export type Change = z.infer<typeof changeSchema>;
const track = z.object({ id: uid, name: str, rows: z.array(changeSchema) });
export type Track = z.infer<typeof track>;
export const mainTrack = (): Track => ({
  id: "main",
  name: "Récit principal",
  rows: [],
});

const cardSchema = z.object({
  mind: mind.prefault({}),
  story: story.prefault({}),
  ...era,
  rank: z.enum(ranks).optional(),
  identity: identity.prefault({}),
  id: uid,
  name: str,
  kind: str,
  color: str.regex(/^#[0-9a-f]{6}$/i),
  image: picture,
  fields: z.array(field),
  note: str,
  x: num.min(0).max(50000),
  y: num.min(0).max(50000),
  agent: z.boolean(),
  traits: personality,
  voice: str,
  answers: z.array(z.object({ id: uid, keys: str, line: str, fact: str })),
});
const relation = z.object({
  initialTrust: num.min(0).max(100).optional(),
  trust: num.min(0).max(100).optional(),
  ...era,
  secret: z.boolean().optional(),
  witnesses: z.array(uid).optional(),
  id: uid,
  from: uid,
  to: uid,
  label: str,
  note: str,
});
export const presets = [
  "Univers",
  "Géopolitique",
  "Institutions",
  "Dynasties",
  "Personnages",
  "Intrigue",
  "Quête",
  "Proximité",
  "Personnalisée",
] as const;
export const mapView = z.object({
  preset: z.enum(presets).default("Univers"),
  pov: str.default(""),
  period: num.nonnegative().default(0),
  scene: str.default(""),
  focus: str.default(""),
  types: z.array(str).default([]),
  ranks: z.array(z.enum(ranks)).default([...ranks]),
  relation: str.default(""),
});
export type MapView = z.infer<typeof mapView>;
export const aims = [
  "Enquêter",
  "Témoigner",
  "Protéger",
  "Négocier",
  "Dissimuler",
  "Observer",
  "Se retirer",
] as const;
const seat = z.object({
  who: uid,
  name: str,
  goal: str,
  aim: z.enum(aims),
  present: z.boolean(),
});
const reaction = z.object({
  who: uid,
  response: z.enum(["Entendu", "Croit", "Doute", "Conteste"]),
  change: num.min(-100).max(100),
  reason: str,
});
export const modes = [
  "Incarnation",
  "Narration",
  "Aparté",
  "Direction",
] as const;
const entry = z.object({
  id: uid,
  kind: z.enum([...modes, "Entrée", "Sortie", "Réplique"]),
  speaker: str,
  target: str,
  audience: z.array(uid),
  text: str,
  emotion: z.enum(emotions),
  aim: z.enum(aims).optional(),
  cause: str,
  action: str,
  fact: str,
  reactions: z.array(reaction),
});
const bond = z.object({
  from: uid,
  to: uid,
  trust: num.min(0).max(100),
  link: str,
});
const meeting = z.object({
  frame: frame.optional(),
  id: uid,
  title: str,
  scene: str,
  place: str,
  moment: str,
  period: num.nonnegative(),
  tone: str,
  topic: str,
  seats: z.array(seat),
  bonds: z.array(bond),
  events: z.array(entry),
  origin: str.default(""),
  fork: num.nonnegative().default(0),
});
export type Meeting = z.infer<typeof meeting>;
export type Entry = z.infer<typeof entry>;
export type Seat = z.infer<typeof seat>;
export type Bond = z.infer<typeof bond>;
const salon = z.strictObject({
  chapters: z.array(str).min(1),
  ceiling: num.positive(),
  cast: z.array(
    z.object({
      who: uid,
      first: num.positive(),
      last: num.positive(),
      aliases: z.array(str),
      team: z.array(uid),
    }),
  ),
  threads: z.array(
    z.object({
      id: uid,
      who: uid,
      at: num.positive(),
      freedom: z.enum(freedoms),
      as: str,
      trusted: z.boolean(),
      lines: z.array(
        z.object({
          question: str,
          answer: str,
          evidence: z.array(str),
          passages: z.array(str).optional(),
        }),
      ),
    }),
  ),
});
export type Reading = z.infer<typeof salon>;
const projectBase = z.strictObject({
  reading: salon.optional(),
  manuscript: manuscriptSchema.prefault({}),
  worlds: z.array(worldSchema).default([]),
  tracks: z
    .array(track)
    .min(1)
    .default(() => [mainTrack()]),
  clock: z.enum(calendars).default("Chapitre"),
  unit: str.default("Cycle"),
  feelings: z.array(feeling).default([]),
  sources: z.array(source).default([]),
  examples: z
    .array(z.object({ id: uid, aspect: z.enum(backgrounds), text: str }))
    .default([]),
  meetings: z.array(meeting).default([]),
  timeline: z
    .array(
      z.object({
        id: uid,
        title: str,
        place: str,
        moment: str,
        period: num.nonnegative(),
        at: num.optional(),
        reveal: num.optional(),
        published: num.optional(),
        witnesses: z.array(witness).optional(),
        text: str,
      }),
    )
    .default([]),
  views: z.array(z.object({ id: uid, name: str, view: mapView })).default([]),
  format: z
    .union([
      z.literal(1),
      z.literal(2),
      z.literal(3),
      z.literal(4),
      z.literal(5),
      z.literal(6),
      z.literal(7),
      z.literal(8),
      z.literal(9),
      z.literal(10),
      z.literal(11),
      z.literal(12),
      z.literal(13),
      z.literal(14),
      z.literal(15),
      z.literal(16),
      z.literal(17),
      z.literal(18),
      z.literal(19),
      z.literal(20),
      z.literal(21),
      z.literal(22),
    ])
    .transform((n) =>
      n >= 14
        ? (n as 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 22)
        : (14 as const),
    ),
  campaigns: z
    .array(
      z.strictObject({
        id: uid,
        title: str,
        quests: z.array(
          z.strictObject({
            id: uid,
            title: str,
            scenes: z.array(uid),
          }),
        ),
      }),
    )
    .optional(),
  variant: z
    .object({ key: uid, title: str, point: str, at: z.int().nonnegative() })
    .optional(),
  title: str,
  cards: z.array(cardSchema),
  links: z.array(relation),
  parts: z.array(part),
  scenes: z.array(sceneSchema),
});
export type Book = z.infer<typeof projectBase>;
export type Scene = z.infer<typeof sceneSchema>;
export type Choice = z.infer<typeof choiceSchema>;
export type Card = z.infer<typeof cardSchema>;
export type Line = z.infer<typeof response>;
export type Paragraph = z.infer<typeof paragraph>;
export type Edit = (fn: (d: Book) => void, key?: string) => void;
export type Props = { book: Book; edit: Edit };
export const paragraphs = (b: Book) =>
  b.parts.flatMap((p) => p.chapters.flatMap((c) => c.paragraphs));
export const who = (b: Book, k: string) =>
  b.cards.find((c) => c.id === k)?.name || "Narration";
export const freshChoice = () =>
  choiceSchema.parse({
    id: id(),
    label: "Nouveau choix",
    result: "",
    intent: "study",
  });
export const freshScene = () =>
  sceneSchema.parse({
    id: id(),
    title: "Nouvelle scène",
    draft: true,
    category: "Brouillons",
    priority: 1,
    body: "",
    choices: [freshChoice()],
  });
export const freshLine = (): Line => ({
  id: id(),
  speaker: "",
  fact: "",
  line: "",
});
export const newCard = (
  name = "Nouvelle fiche",
  kind = "Personnage",
  x = 60,
  y = 70,
  color = "#72cdc3",
): Card => ({
  id: id(),
  identity: identity.parse({}),
  mind: mind.parse({}),
  story: story.parse({}),
  name,
  kind,
  x,
  y,
  color,
  note: "",
  image: "",
  agent: kind === "Personnage",
  fields: [
    "Nom",
    "Prénom",
    "Race",
    "Âge",
    "Rôle",
    "Position",
    "Pays",
    "Clan",
    "Famille",
    "Ennemi",
    "Allié",
  ].map((name) => ({
    id: id(),
    name,
    value: "",
    hidden: kind !== "Personnage",
  })),
  traits: personality.parse({
    Honneur: 3,
    Pragmatisme: 3,
    Loyauté: 3,
    Sensibilité: 3,
    Méfiance: 3,
  }),
  answers: [],
  voice: "",
});
export const removeCard = (b: Book, k: string) => {
  for (const w of b.worlds) {
    w.people = w.people.filter((x) => x.who !== k);
    if (w.pending && (w.pending.actor === k || w.pending.target === k))
      delete w.pending;
  }
  for (const l of b.links)
    if (l.witnesses) l.witnesses = l.witnesses.filter((id) => id !== k);
  b.views = b.views.filter(({ view }) => view.pov !== k && view.focus !== k);
  b.cards = b.cards.filter((c) => c.id !== k);
  for (const c of b.cards)
    c.story.members = c.story.members.filter((x) => x.who !== k);
  for (const e of b.timeline)
    if (e.witnesses) e.witnesses = e.witnesses.filter((x) => x.who !== k);
  for (const d of b.sources) d.readers = d.readers.filter((x) => x !== k);
  for (const t of b.tracks) {
    t.rows = t.rows.filter((r) => r.who !== k && r.other !== k);
    const valid = new Set(t.rows.map((r) => r.id));
    t.rows = t.rows.filter((r) => !r.ref || valid.has(r.ref));
  }
  b.feelings = b.feelings.filter((f) => f.from !== k && f.to !== k);
  b.links = b.links.filter((l) => l.from !== k && l.to !== k);
  for (const s of b.scenes) {
    s.participants = s.participants.filter((i) => i !== k);
    for (const c of s.choices) c.learn = c.learn.filter((a) => a.who !== k);
    for (const item of [s, ...s.choices])
      item.lines = item.lines.filter((l) => l.speaker !== k);
  }
  for (const p of paragraphs(b)) p.known = p.known.filter((e) => e.who !== k);
};
export const removeScene = (b: Book, k: string) => {
  for (const m of b.meetings) if (m.scene === k) m.scene = "";
  b.views = b.views.filter(({ view }) => view.scene !== k);
  b.scenes = b.scenes.filter((s) => s.id !== k);
  for (const campaign of b.campaigns ?? [])
    for (const q of campaign.quests)
      q.scenes = q.scenes.filter((id) => id !== k);
  for (const s of b.scenes) {
    if (s.after === k) s.after = "";
    for (const c of s.choices)
      if (c.next === k) {
        c.next = "";
        // Une suppression ne doit pas faire bifurquer une branche vers la suite commune.
        if (
          b.format >= 21 ||
          b.scenes.some((n) => n.after === s.id && n.chapter > 0)
        ) {
          if (b.format < 21) b.format = 21;
          c.end = true;
        }
      }
  }
};
export function dependents(b: Book) {
  return [
    ...b.cards.flatMap((c) => c.answers),
    ...b.scenes.flatMap((s) => [
      ...s.lines,
      ...s.choices.flatMap((c) => [...c.lines, ...c.learn]),
    ]),
  ];
}
export const bookSchema = projectBase.superRefine((b, ctx) => {
  const fail = (message: string) => ctx.addIssue({ code: "custom", message });
  function ids(items: { id: string }[]) {
    const keys = new Set(items.map((i) => i.id));
    if (keys.size !== items.length) fail("Identifiant en double");
    return keys;
  }
  const cards = ids(b.cards),
    scenes = ids(b.scenes),
    facts = ids(paragraphs(b));
  if (b.reading) {
    const r = b.reading;
    if (
      b.format < 22 ||
      r.ceiling > r.chapters.length ||
      r.threads.some((t) => t.at > r.chapters.length)
    )
      fail("Limite de lecture invalide");
    ids(r.threads);
  }
  if (b.campaigns) {
    if (b.format < 21) fail("Campagne sans format 21");
    ids(b.campaigns);
    const quests = b.campaigns.flatMap((c) => c.quests);
    ids(quests);
    const members = new Set<string>();
    for (const q of quests)
      for (const key of q.scenes) {
        if (!scenes.has(key) || members.has(key))
          fail("Scène inconnue ou déjà rattachée à une quête");
        members.add(key);
      }
  }
  ids(b.links);
  ids(b.examples);
  ids(b.timeline);
  ids(b.sources);
  function participants(keys: string[]) {
    if (new Set(keys).size !== keys.length || keys.some((k) => !cards.has(k)))
      fail("Participant inconnu ou en double dans le récit");
  }
  for (const c of b.cards) {
    participants(c.story.members.map((x) => x.who));
    for (const x of c.story.members)
      if (x.start !== undefined && x.end !== undefined && x.end < x.start)
        fail("Dates d’appartenance inversées");
  }
  for (const d of b.sources) participants(d.readers);
  for (const e of b.timeline)
    participants((e.witnesses || []).map((x) => x.who));
  const pairs = new Set<string>();
  for (const f of b.feelings) {
    participants([f.from, f.to]);
    const key = f.from + ":" + f.to;
    if (pairs.has(key)) fail("Sentiments en double");
    pairs.add(key);
  }
  const paths = ids(b.tracks);
  if (!paths.has("main")) fail("Récit principal absent");
  for (const t of b.tracks) {
    const changes = ids(t.rows);
    for (const r of t.rows) {
      if (!cards.has(r.who) || (r.other && !cards.has(r.other)))
        fail("Personnage inconnu dans le journal");
      if (r.occurred !== undefined && r.occurred > r.at)
        fail("Souvenir antérieur à son origine");
      if (r.ref && !changes.has(r.ref))
        fail("Origine inconnue dans le journal");
      if (
        r.kind === "Trait" &&
        (!traits.some((k) => k === r.axis) || Math.abs(r.delta) > 1)
      )
        fail("Évolution de trait invalide");
      if (r.kind === "Sentiment" && !axes.some((k) => k === r.axis))
        fail("Sentiment invalide");
    }
  }
  if (new Set(b.worlds.map((w) => w.path)).size !== b.worlds.length)
    fail("Simulation en double");
  for (const w of b.worlds) {
    if (
      (w.era || w.log.some((e) => e.history) || w.pending?.history) &&
      b.format < 15
    )
      fail("Historique sans format 15");
    if (
      w.era?.version === 2
        ? !w.era.scars
        : w.log.some((e) => e.scars?.length) || w.pending?.scars?.length
    )
      fail("Règles des héritages historiques manquantes");
    if (w.era) {
      ids(w.era.supplies);
      if (
        w.era.since > w.tick ||
        w.era.supplies.some((g) => g.seller === g.buyer)
      )
        fail("Chronologie ou dépendance historique invalide");
    }
    if (!paths.has(w.path) || w.path === "main")
      fail("Parcours de simulation inconnu");
    if (!slots(w) || w.tick > slots(w) || !calendars.some((c) => c === w.clock))
      fail("Calendrier de simulation invalide");
    participants(w.people.map((p) => p.who));
    ids(w.log);
    if (w.era?.feuds && (b.format < 16 || w.era.version !== 2))
      fail("Règles des vendettas manquantes");
    if (w.dynasty && (b.format < 17 || w.dynasty.since > w.tick))
      fail("Activation dynastique incompatible avec le livre");
    const from = w.dynasty?.court;
    if (
      from !== undefined &&
      (b.format < 18 || from < w.dynasty!.since || from > w.tick)
    )
      fail("Activation de la cour incompatible avec ce livre");
    checkHeritage(w, b.format, fail, yearLength(w));
    const campaign = w.play;
    if (
      campaign &&
      (b.format < 19 ||
        !w.dynasty ||
        campaign.since > w.tick ||
        !w.society.generations)
    )
      fail("Incarnation incompatible avec ce livre");
    let played = campaign?.founder;
    const people = new Map<string, number>(),
      deaths = new Set<string>();
    if (campaign) {
      for (const p of w.society.lives) {
        people.set(p.who, p.born ?? 0);
        if (p.died !== undefined && p.died <= campaign.since) deaths.add(p.who);
      }
      if (!w.society.houses.some((h) => h.id === campaign.home))
        fail("Maison de départ inconnue");
    }
    const cases = new Map<string, string>();
    for (const e of [...w.log, ...(w.pending ? [w.pending] : [])]) {
      if (
        campaign &&
        e !== w.pending &&
        e.kind !== "Auteur" &&
        e.result === "Réussite"
      ) {
        const child = e.affair?.child;
        if (child) people.set(child.who, e.tick);
        if (e.act === "Décès" && e.affair) deaths.add(e.affair.subject);
      }
      if (e.lived) {
        if (
          (people.get(e.actor) ?? Infinity) > e.tick ||
          (e.target && (people.get(e.target) ?? Infinity) > e.tick) ||
          e.target === e.actor ||
          e.act !== e.lived.verb
        )
          fail("Personne ou geste inconnu");
        if (
          !campaign ||
          e.tick < campaign.since ||
          !e.private ||
          e.actor !== played ||
          e.affair ||
          e.plot ||
          e.court ||
          e.dyn ||
          e.saga
        )
          fail("Acte personnel incompatible");
        if (e.lived.verb === "Relais") {
          if (
            !e.target ||
            !deaths.has(e.actor) ||
            deaths.has(e.target) ||
            e.target === played ||
            e === w.pending ||
            e.result !== "Réussite"
          )
            fail("Relais impossible");
          played = e.target;
        } else if (deaths.has(e.actor)) fail("Geste posthume");
      }
      if (
        e.dyn &&
        (!w.dynasty ||
          e.tick < w.dynasty.since ||
          !e.affair ||
          e.dyn.home !== e.affair.house ||
          (e.dyn.kind === "Adoption" && e.dyn.who === e.dyn.to))
      )
        fail("Acte dynastique incohérent");
      if (
        e.court &&
        (from === undefined ||
          e.tick < from ||
          e.affair?.house !== e.court.home ||
          (e.court.sealed && !e.private))
      )
        fail("Acte de cour incohérent");
      const f = e.feud;
      if (f) {
        const pair = JSON.stringify(f.sides.map((t) => t.house));
        if (
          !w.era?.feuds ||
          f.sides[0].house === f.sides[1].house ||
          f.since > f.year ||
          e.private ||
          (f.action === "Ouverture"
            ? f.root !== e.id
            : cases.get(f.root) !== pair)
        )
          fail("Affaire familiale sans origine valide");
        if (
          f.action === "Ouverture" &&
          e.result === "Réussite" &&
          e.kind !== "Auteur"
        )
          cases.set(f.root, pair);
      }
      if (e.history?.feud && !cases.has(e.history.feud))
        fail("Cause familiale inconnue");
    }
    if (campaign && (people.get(campaign.founder) ?? Infinity) > campaign.since)
      fail("Personnage initial inconnu");
    ids(w.places);
    ids(w.signals);
    ids(w.actions);
    ids(w.society.houses);
    ids(w.plots.drives);
    ids([
      ...w.saga.objects,
      ...w.log.flatMap(
        (e) => e.moves?.flatMap((m) => (m.copy ? [m.copy] : [])) || [],
      ),
    ]);
    ids(w.saga.threads);
    const plots = new Set<string>();
    for (const e of [...w.log, ...(w.pending ? [w.pending] : [])]) {
      if (!e.plot || e.kind === "Auteur") continue;
      if (e.kind !== "Intrigue" || plots.has(e.plot.id) === !!e.plot.start)
        fail("Origine d’intrigue incohérente");
      if (e.plot.hire && !e.affair?.child) fail("Recrue sans identité");
      plots.add(e.plot.id);
    }
    if (
      new Set(w.society.lives.map((l) => l.who)).size !== w.society.lives.length
    )
      fail("Personne en double dans la généalogie");
    for (const h of w.society.houses) {
      ids(h.records);
      ids(h.plans);
      if (new Set(h.members.map((m) => m.who)).size !== h.members.length)
        fail("Siège en double");
      if (
        h.members.some(
          (m) =>
            m.start !== undefined && m.end !== undefined && m.start > m.end,
        )
      )
        fail("Dates du mandat inversées");
    }
    if (new Set(w.people.map((p) => p.who)).size !== w.people.length)
      fail("Présence en double");
    for (const p of w.people) ids(p.goals);
    if (w.pending && (w.pending.tick !== w.tick || w.tick >= slots(w)))
      fail("Décision hors période");
    for (const e of [...w.log, ...(w.pending ? [w.pending] : [])]) {
      if (
        e.lines.length &&
        (e.lines.length !== 2 ||
          !e.target ||
          e.actor === e.target ||
          e.lines[0].speaker !== e.actor ||
          e.lines[1].speaker !== e.target)
      )
        fail("Dialogue non conforme à la rencontre");
      if (e.news && !w.signals.some((s) => s.id === e.news?.root))
        fail("Origine de la nouvelle absente");
    }
    if (
      w.pending &&
      !w.pending.affair &&
      !w.pending.echo &&
      !w.pending.lived &&
      !w.pending.plot &&
      !w.pending.saga &&
      (!cards.has(w.pending.actor) ||
        (w.pending.target && !cards.has(w.pending.target)))
    )
      fail("Participant absent de la décision");
    if (
      w.log.some(
        (e, i) => e.tick >= w.tick || (i && w.log[i - 1].tick >= e.tick),
      )
    )
      fail("Journal de simulation incohérent");
  }
  ids(b.meetings);
  for (const m of b.meetings) {
    if (m.frame?.path && !paths.has(m.frame.path))
      fail("Variante de rencontre inconnue");
    if (m.scene && !scenes.has(m.scene)) fail("Scène de rencontre inconnue");
    // Les sièges conservent le nom des intervenants archivés après suppression de leur fiche.
    const cast = new Set(m.seats.map((s) => s.who));
    if (cast.size !== m.seats.length) fail("Participant en double");
    ids(m.events);
    const here = new Set(m.seats.filter((s) => s.present).map((s) => s.who));
    for (const a of m.bonds)
      if (!cast.has(a.from) || !cast.has(a.to) || a.from === a.to)
        fail("Relation de rencontre invalide");
    for (const e of m.events) {
      if (e.kind === "Entrée") here.add(e.speaker);
      if (
        (e.speaker && !here.has(e.speaker)) ||
        (e.target && !here.has(e.target)) ||
        e.audience.some((k) => !here.has(k)) ||
        e.reactions.some((a) => !e.audience.includes(a.who)) ||
        (e.kind === "Direction" && (e.audience.length || !e.target)) ||
        (e.kind === "Aparté" && !e.audience.length) ||
        (["Réplique", "Incarnation", "Entrée", "Sortie"].includes(e.kind) &&
          !e.speaker)
      )
        fail("Intervention ou audience invalide");
      if (e.kind === "Sortie") here.delete(e.speaker);
    }
  }
  ids(b.views);
  for (const { view } of b.views)
    if (
      (view.scene && !scenes.has(view.scene)) ||
      (view.pov && !cards.has(view.pov)) ||
      (view.focus && !cards.has(view.focus))
    )
      fail("Vue invalide");
  for (const item of [...b.links, ...b.cards])
    if (item.until && item.since && item.until < item.since)
      fail("Période inversée");
  for (const l of b.links)
    if (l.witnesses?.some((k) => !cards.has(k)))
      fail("Témoin de relation inconnu");
  ids(b.parts);
  ids(b.parts.flatMap((p) => p.chapters));
  for (const p of paragraphs(b)) {
    if (
      p.known.some((a) => !cards.has(a.who)) ||
      new Set(p.known.map((a) => a.who)).size !== p.known.length
    )
      fail("Témoin invalide");
  }
  for (const c of b.cards) {
    ids(c.fields);
    ids(c.answers);
    ids(c.identity.rules);
    ids(c.identity.memories);
  }
  for (const l of b.links)
    if (!cards.has(l.from) || !cards.has(l.to) || l.from === l.to)
      fail("Lien invalide");
  for (const s of b.scenes) {
    ids(s.choices);
    if (
      s.participants.some((k) => !cards.has(k)) ||
      (s.after && !scenes.has(s.after))
    )
      fail("Scène incomplète");
    for (const c of s.choices) {
      if (c.end && (b.format < 21 || c.next))
        fail("Fin de parcours incohérente");
      ids(c.learn);
      if (c.learn.some((r) => !cards.has(r.who) || !facts.has(r.fact)))
        fail("Transmission sans fiche ou paragraphe");
    }
    for (const c of s.choices)
      if (c.next && !scenes.has(c.next)) fail("Branche introuvable");
    for (const a of [s, ...s.choices]) {
      ids(a.lines);
      for (const l of a.lines)
        if (l.speaker && !cards.has(l.speaker)) fail("Intervenant inconnu");
    }
  }
  for (const l of dependents(b))
    if (l.fact && !facts.has(l.fact)) fail("Paragraphe inconnu");
});
export const gameScene = (s: Scene) => sceneBase.parse(s);
export const blank = (title: string): Book => ({
  format: 14,
  manuscript: manuscriptSchema.parse({}),
  worlds: [],
  tracks: [mainTrack()],
  clock: "Chapitre",
  unit: "Cycle",
  feelings: [],
  sources: [],
  examples: [],
  meetings: [],
  timeline: [],
  views: [],
  title,
  cards: [],
  links: [],
  scenes: [],
  parts: [],
});
export function visibleFact(p: Paragraph, k: string) {
  const e = p.known.find((row) => row.who === k);
  if (e?.stance === "Se trompe" && !levels.slice(0, 2).includes(e.level))
    return e.story?.trim() || "";
  switch (e?.level) {
    case "Totalement":
      return p.text;
    case "Rumeur":
      return e.version.trim() ? "On raconte que… " + e.version : "";
    case "Soupçonne":
      return e.version.trim() ? "J’ai un soupçon. " + e.version : "";
    case "En partie":
      return e.version;
    default:
      return "";
  }
}
export function spokenFact(p: Paragraph, k: string) {
  const e = p.known.find((row) => row.who === k);
  return e?.stance === "Ment" ? e.story?.trim() || "" : visibleFact(p, k);
}
export function cite(e: Knowledge) {
  if (e.hideSource || e.stance === "Ment") return "";
  const value = e.source?.trim() || "";
  // Les premiers imports Cortex concaténaient la preuve intégrale et la source.
  if (
    e.level !== "Totalement" &&
    /^(Confirmé|À vérifier|Déduit|Hypothèse|Contradictoire|Inventé) · /.test(
      value,
    )
  ) {
    return e.learned === undefined ? "" : "Repère " + e.learned;
  }
  return value;
}
export function canTell(
  p: Paragraph,
  k: string,
  trusted = false,
  requested = false,
  conditions: string[] = [],
) {
  const e = p.known.find((v) => v.who === k);
  if (
    !e ||
    !visibleFact(p, k).trim() ||
    !spokenFact(p, k).trim() ||
    e.share === "Garder le silence"
  )
    return false;
  return e.share === "Sur demande"
    ? requested && (trusted || !p.secret)
    : e.share === "Sous condition"
      ? !!e.condition?.trim() &&
        conditions.includes(p.id) &&
        (trusted || !p.secret)
      : trusted ||
        e.share === "Libre" ||
        (!p.secret && e.share !== "Confident seulement");
}
export function canSpeak(b: Book, line: Line, trusted = false) {
  if (!line.fact) return true;
  const p = paragraphs(b).find((p) => p.id === line.fact);
  return (
    !!p &&
    canTell(p, line.speaker, trusted) &&
    p.known.some(
      (a) =>
        a.who === line.speaker &&
        a.level === "Totalement" &&
        (!a.stance || a.stance === "Sincère"),
    )
  );
}
// Le parcours ne touche jamais au lore de référence. Une rumeur ne vaut pas une preuve.
export function learn(b: Book, list: Discovery[]) {
  if (!list.length) return b;
  const copy = { ...b, parts: structuredClone(b.parts) };
  const facts = paragraphs(copy);
  for (const { id: _id, fact, ...data } of list) {
    const { who, level, version, share } = data;
    void _id;
    const p = facts.find((p) => p.id === fact);
    if (!p) continue;
    const prior = p.known.find((a) => a.who === who);
    if (
      prior?.level === "Incapable de l’imaginer" ||
      level === "Ignore" ||
      level === "Incapable de l’imaginer" ||
      (data.stance === "Se trompe"
        ? !data.story?.trim()
        : level !== "Totalement" && !version.trim())
    )
      continue;
    if (
      (prior?.level === "Totalement" && level !== "Totalement") ||
      (prior?.level === "En partie" && ["Rumeur", "Soupçonne"].includes(level))
    )
      continue;
    p.known = p.known.filter((e) => e.who !== who);
    p.known.push({
      interest: prior?.interest,
      condition: prior?.condition,
      hideSource: prior?.hideSource,
      ...data,
      share: share && share !== "Par défaut" ? share : prior?.share,
    });
  }
  return copy;
}
export function allowed(a: string[][], flags: string[]) {
  return !a.length || a.some((and) => and.every((k) => flags.includes(k)));
}
export function usable(c: Choice, flags: string[], stock: number) {
  return allowed(c.need, flags) && stock >= c.cost;
}
export const nextScene = (b: Book, s: Scene, c: Choice) =>
  c.end
    ? undefined
    : c.next
      ? b.scenes.find((n) => n.id === c.next)
      : b.scenes.find((n) => n.after === s.id && n.chapter > 0);
export function effects(c: Choice) {
  return [
    c.cost && "−" + c.cost + " biens",
    c.reward && "+" + c.reward + " crédits",
    c.trade && "Marchand " + signed(c.trade),
    c.under && "Receleur " + signed(c.under),
    c.route && c.access && c.access + " · " + c.route,
    ...c.set.map((k) => "+" + k),
    c.wait && c.wait + " s",
    c.outcome && "Partiel",
  ]
    .filter(Boolean)
    .join(" · ");
}
const signed = (n: number) => (n > 0 ? "+" + n : n);
export function problems(s: Scene, keys: string[]) {
  const errors: string[] = [];
  if (!s.title.trim() || !s.body.trim() || !s.category.trim())
    errors.push("Compléter titre, texte et catégorie.");
  if (!s.chapter && s.priority < 1)
    errors.push("Priorité minimale de 1 pour que cet événement soit proposé.");
  if (s.chapter && (s.duration || s.delay || s.when.length))
    errors.push("Le jeu attend un chapitre sans délai, échéance ni condition.");
  if (!s.choices.length) errors.push("Ajouter un choix.");
  if (!s.choices.some((c) => !c.cost && !c.reward && !c.need.length))
    errors.push("Prévoir une issue libre.");
  if (s.choices.some((c) => !c.label.trim() || !c.result.trim()))
    errors.push("Compléter chaque choix et son résultat.");
  if (
    s.choices.some(
      (c) =>
        c.cost < 0 ||
        c.cost > 10000 ||
        c.reward < 0 ||
        c.reward > 10000 ||
        c.wait < 0 ||
        c.wait > 3600 ||
        (!s.chapter && c.wait),
    )
  )
    errors.push("Montant ou attente incompatible avec le jeu.");
  if (s.delay < 0 || s.duration < 0 || s.chapter < 0)
    errors.push("Durée ou chapitre négatif.");
  if (
    [...s.when, ...s.choices.flatMap((c) => c.need.flat())].some(
      (k) => !keys.includes(k),
    )
  )
    errors.push("Condition personnalisée réservée à l’atelier.");
  return errors;
}
