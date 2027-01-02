import { z } from "zod";
import {
  blank,
  newCard,
  bookSchema,
  freshScene,
  freshChoice,
  id,
  levels,
  permissions,
  calendars,
  changeSchema,
  type Book,
  type Card,
} from "./model";
import { audit, createCampaign, addQuest } from "./quests";
import { newFeeling } from "./story";
import { draftMeeting, invitation, baseline } from "./round";

const key = z.string().regex(/^[a-zA-Z0-9_-]{1,90}$/);
const text = z.string().trim().min(1).max(32000);
const time = z.int().nonnegative();
const ref = {
  source: text.optional(),
  passage: text.optional(),
  confiance: z
    .enum(["Confirmé", "Déduit", "Hypothèse", "Inventé", "Contradictoire"])
    .optional(),
};
const entity = { id: key, nom: text, alias: z.array(text).optional(), ...ref };
const choice = z.strictObject({
  texte: text,
  consequence: text,
  suite: key.optional(),
  requis: z.array(text).optional(),
  donne: z.array(text).optional(),
  cache: z.boolean().optional(),
  cout: time.optional(),
  gain: time.optional(),
});
export const types = {
  personnages: z.strictObject({
    ...entity,
    role: text.optional(),
    naissance: time.optional(),
    mort: time.optional(),
    portrait: text.optional(),
    jeunesse: text.optional(),
    caractere: text.optional(),
    voix: text.optional(),
    secret: text.optional(),
    etapes: z
      .array(
        z.strictObject({
          date: time,
          role: text,
          texte: text,
          voix: text.optional(),
          source: text.optional(),
        }),
      )
      .optional(),
  }),
  organisations: z.strictObject({
    ...entity,
    type: text.optional(),
    histoire: text.optional(),
    interne: text.optional(),
    membres: z.array(key).optional(),
  }),
  relations: z.strictObject({
    de: key,
    vers: key,
    nature: text,
    date: time.optional(),
    fin: time.optional(),
    secret: z.boolean().optional(),
    sentiments: z
      .strictObject({
        Empathie: z.int().min(0).max(5).optional(),
        Respect: z.int().min(0).max(5).optional(),
        Amour: z.int().min(0).max(5).optional(),
        Haine: z.int().min(0).max(5).optional(),
        Loyauté: z.int().min(0).max(5).optional(),
        Confiance: z.int().min(0).max(5).optional(),
      })
      .optional(),
    ...ref,
  }),
  evenements: z.strictObject({
    titre: text,
    date: time,
    texte: text,
    lieu: text.optional(),
    publication: time.optional(),
    temoins: z.array(key).optional(),
    ...ref,
  }),
  savoirs: z.strictObject({
    titre: text,
    texte: text,
    date: time.optional(),
    secret: z.boolean().optional(),
    lecteurs: z.array(
      z.strictObject({
        qui: key,
        appris: time,
        niveau: z.enum(levels),
        version: text.optional(),
        via: text.optional(),
        parole: z.enum(permissions).optional(),
      }),
    ),
    ...ref,
  }),
  souvenirs: z.strictObject({ qui: key, date: time, texte: text, ...ref }),
  quetes: z.strictObject({
    id: key,
    titre: text,
    texte: text,
    participants: z.array(key).optional(),
    choix: z.array(choice).min(1),
    importance: z.int().min(1).max(3).optional(),
    ...ref,
  }),
  rencontres: z.strictObject({
    titre: text,
    date: time,
    sujet: text,
    lieu: text.optional(),
    participants: z.array(key).min(2),
    ...ref,
  }),
  alertes: z.strictObject({ texte: text, ...ref }),
};
export type Section = keyof typeof types;
export const sections = Object.keys(types) as Section[];
const groups = Object.fromEntries(
  sections.map((k) => [k, z.array(types[k]).max(8000).optional()]),
) as { [K in Section]: z.ZodOptional<z.ZodArray<(typeof types)[K]>> };
export const exchange = z.strictObject({
  version: z.literal(1).optional(),
  titre: text.optional(),
  calendrier: z.enum(calendars).optional(),
  ...groups,
});
export type Exchange = z.infer<typeof exchange>;
export const schema = () => z.toJSONSchema(exchange);
export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim() || s.toLowerCase();
export function readExchange(raw: string) {
  const res = exchange.safeParse(
    JSON.parse(
      raw
        .trim()
        .replace(/^\x60\x60\x60(?:json)?\s*/i, "")
        .replace(/\s*\x60\x60\x60$/, ""),
    ),
  );
  if (!res.success)
    throw Error(
      res.error.issues
        .slice(0, 6)
        .map((i) => i.path.join(".") + " · " + i.message)
        .join("\n"),
    );
  return res.data;
}
export function provenance(x: {
  source?: string;
  confiance?: string;
  passage?: string;
}) {
  return [x.confiance || "À vérifier", x.source, x.passage]
    .filter(Boolean)
    .join(" · ");
}
const period = (n: number | undefined, clock: Book["clock"], end = false) => {
  if (n !== undefined && clock === "Date" && n < 10000)
    return n * 10000 + (end ? 1231 : 101);
  return n;
};
export function compileExchange(data: Exchange) {
  const d = exchange.parse(data);
  const book = blank(d.titre || "Nouvelle lecture");
  const entities = new Map<string, Card>(),
    names = new Map<string, string>();
  const errors: string[] = [],
    warnings: string[] = [];
  book.clock = d.calendrier || "Chapitre";
  const date = (n: number) => period(n, book.clock)!;
  const unique = (l: string[], where: string) => {
    if (l.length !== new Set(l).size)
      errors.push(where + " · référence répétée");
    return [...new Set(l)];
  };
  function get(key: string, where: string, at?: number) {
    const c = entities.get(key);
    if (!c) errors.push(where + " · fiche inconnue « " + key + " »");
    else if (
      at !== undefined &&
      ((c.since ?? 0) > at || (c.until ?? Infinity) < at)
    )
      errors.push(where + " · " + c.name + " hors de sa période de vie");
    return c;
  }
  function refs(list: string[] | undefined, where: string, at?: number) {
    return unique(list || [], where).flatMap((k) => {
      const c = get(k, where, at);
      return c ? [c.id] : [];
    });
  }
  for (const k of sections)
    for (const item of d[k] || []) {
      const label =
        "nom" in item
          ? item.nom
          : "titre" in item
            ? item.titre
            : "nature" in item
              ? item.nature
              : item.texte.slice(0, 60);
      if (!item.source || !item.confiance || item.confiance !== "Confirmé")
        warnings.push(label + " · " + provenance(item));
      if (book.clock === "Date") {
        for (const n of ["date", "publication", "naissance", "mort", "fin"]) {
          const v = Reflect.get(item, n);
          if (typeof v === "number" && !validDay(date(v)))
            errors.push(label + " · date invalide " + v);
        }
      }
    }
  function register(k: string, c: Card, aliases: string[] = []) {
    if (entities.has(k)) errors.push("Identifiant en double · " + k);
    entities.set(k, c);
    for (const name of [c.name, ...aliases]) {
      const old = names.get(norm(name));
      if (old && old !== k)
        warnings.push(
          "Homonyme ou alias · " + name + " (" + old + " / " + k + ")",
        );
      names.set(norm(name), k);
    }
    const n = book.cards.length;
    c.x = 56 + (n % 5) * 307;
    c.y = 50 + Math.floor(n / 5) * 205;
    book.cards.push(c);
  }
  for (const p of d.personnages || []) {
    const c = newCard(p.nom);
    register(p.id, c, p.alias);
    c.since = period(p.naissance, book.clock);
    c.until = period(p.mort, book.clock, true);
    if ((c.since ?? 0) > (c.until ?? Infinity))
      errors.push(p.nom + " · décès antérieur à la naissance");
    c.note = [
      provenance(p),
      p.alias?.join(", "),
      p.portrait,
      p.jeunesse,
      p.caractere,
    ]
      .filter(Boolean)
      .join("\n");
    c.fields[4].value = p.role || "";
    c.story.appearance = p.portrait || "";
    c.story.youth = p.jeunesse || "";
    c.story.values = p.caractere || "";
    c.story.secret = p.secret || "";
    c.voice = p.voix || "";
    if (p.etapes) {
      unique(
        p.etapes.map((e) => String(date(e.date))),
        p.nom,
      );
      c.story.stages = p.etapes.map((e) => {
        get(p.id, p.nom, date(e.date));
        if (book.clock === "Date" && !validDay(date(e.date)))
          errors.push(p.nom + " · date invalide");
        return {
          at: date(e.date),
          text: e.texte,
          role: e.role,
          origin: e.source || provenance(p),
          voice: e.voix || "",
        };
      });
    }
  }
  for (const o of d.organisations || []) {
    const c = newCard(o.nom, o.type || "Institution", 0, 0, "#dfb778");
    register(o.id, c, o.alias);
    c.agent = false;
    c.note = provenance(o);
    c.story.public = o.histoire || "";
    c.story.inside = o.interne || "";
    c.story.members = refs(o.membres, o.nom).map((who) => ({
      who,
      privileged: false,
    }));
    if (o.membres?.some((k) => !entities.get(k)?.agent))
      errors.push(o.nom + " · les membres doivent être des personnages");
  }
  for (const r of d.relations || []) {
    const start = period(r.date, book.clock),
      until = period(r.fin, book.clock, true);
    const a = get(r.de, r.nature),
      b = get(r.vers, r.nature);
    if (!a || !b) continue;
    if (a === b || (until ?? Infinity) < (start ?? 0))
      errors.push(r.nature + " · lien invalide");
    if (
      start !== undefined &&
      (start < (a.since ?? 0) || start < (b.since ?? 0))
    )
      warnings.push(r.nature + " · lien avant la naissance");
    if (
      start !== undefined &&
      (start > (a.until ?? Infinity) || start > (b.until ?? Infinity))
    )
      warnings.push(r.nature + " · lien posthume");
    book.links.push({
      id: id(),
      from: a.id,
      to: b.id,
      label: r.nature,
      note: provenance(r),
      secret: r.secret,
      since: start,
      until,
    });
    if (r.sentiments) {
      const f = newFeeling(a.id, b.id);
      f.since = start;
      f.values = { ...f.values, ...r.sentiments };
      f.context = r.nature;
      f.share = false;
      if (book.feelings.some((x) => x.from === a.id && x.to === b.id))
        errors.push(r.nature + " · sentiments en double");
      else book.feelings.push(f);
    }
  }
  for (const e of d.evenements || []) {
    const at = date(e.date),
      published = period(e.publication, book.clock);
    if (published !== undefined && published < at)
      errors.push(e.titre + " · révélation avant les faits");
    const readers = refs(e.temoins, e.titre, at);
    book.timeline.push({
      id: id(),
      title: e.titre,
      text: e.texte,
      at,
      period: at,
      published,
      place: e.lieu || "",
      moment: provenance(e),
      witnesses: readers.map((who) => ({
        who,
        learned: at,
        text: e.texte,
        emotion: "Calme",
        confidence: 3,
        source: provenance(e),
        share: false,
      })),
    });
    book.sources.push({
      id: id(),
      title: e.titre,
      origin: provenance(e),
      text: e.texte,
      author: "",
      at: published ?? at,
      readers,
      everyone: published !== undefined,
      share: published !== undefined,
    });
  }
  const facts = (d.savoirs || []).map((s) => {
    unique(
      s.lecteurs.map((a) => a.qui),
      s.titre,
    );
    const known = s.lecteurs.flatMap((a) => {
      const learned = date(a.appris),
        c = get(a.qui, s.titre, learned);
      if (book.clock === "Date" && !validDay(learned))
        errors.push(s.titre + " · date d’apprentissage invalide");
      if (s.date !== undefined && learned < date(s.date))
        errors.push(s.titre + " · acquis avant les faits");
      if (["En partie", "Rumeur", "Soupçonne"].includes(a.niveau) && !a.version)
        errors.push(s.titre + " · indiquer la version connue");
      if (s.secret && a.parole === "Libre")
        warnings.push(s.titre + " · secret diffusé librement");
      return c
        ? [
            {
              who: c.id,
              level: a.niveau,
              learned,
              version: a.version || "",
              via: a.via,
              source: "Repère " + (s.date ?? "non daté"),
              share:
                a.parole ||
                (s.secret
                  ? ("Garder le silence" as const)
                  : ("Par défaut" as const)),
            },
          ]
        : [];
    });
    return { id: id(), title: s.titre, text: s.texte, secret: s.secret, known };
  });
  if (facts.length)
    book.parts.push({
      id: id(),
      title: "Savoirs",
      chapters: [{ id: id(), title: book.title, paragraphs: facts }],
    });
  for (const r of d.souvenirs || []) {
    const c = get(r.qui, "Souvenir", date(r.date));
    if (c)
      book.tracks[0].rows.push(
        changeSchema.parse({
          id: id(),
          kind: "Souvenir",
          who: c.id,
          text: r.texte,
          at: date(r.date),
          source: provenance(r),
          status: "Retenu",
        }),
      );
  }
  for (const r of d.rencontres || []) {
    const m = draftMeeting(book),
      at = date(r.date);
    const people = refs(r.participants, r.titre, at);
    m.seats = book.cards
      .filter((c) => people.includes(c.id) && c.agent)
      .map(invitation);
    if (m.seats.length !== people.length)
      errors.push(r.titre + " · seuls les personnages peuvent siéger");
    Object.assign(m, {
      title: r.titre,
      topic: r.sujet,
      place: r.lieu || "",
      period: at,
      frame: { at, freedom: "Interprétation", policy: "Bac à sable" },
    });
    m.bonds = baseline(book, m);
    book.meetings.push(m);
  }
  const quests = d.quetes || [];
  const scenes = new Map(quests.map((q) => [q.id, freshScene()]));
  unique(
    quests.map((q) => q.id),
    "Quêtes",
  );
  for (const q of quests) {
    const s = scenes.get(q.id)!;
    s.title = q.titre;
    s.body = q.texte;
    s.category = book.title;
    s.notes = provenance(q);
    s.priority = q.importance || 1;
    s.draft = false;
    s.participants = refs(q.participants, q.titre);
    s.choices = q.choix.map((c) => {
      const target = c.suite ? scenes.get(c.suite) : undefined;
      if (c.suite && !target)
        errors.push(q.titre + " · suite inconnue " + c.suite);
      return {
        ...freshChoice(),
        label: c.texte,
        result: c.consequence,
        next: target?.id || "",
        ...(target ? {} : { end: true as const }),
        need: c.requis?.length ? [c.requis] : [],
        hidden: !!c.cache,
        set: c.donne || [],
        cost: c.cout || 0,
        reward: c.gain || 0,
      };
    });
    book.scenes.push(s);
  }
  if (book.scenes.length) {
    const campaign = createCampaign(book, book.scenes[0]);
    book.scenes.slice(1).forEach((s) => addQuest(campaign, s));
    for (const issue of audit(book, campaign))
      warnings.push("Parcours · " + issue.message);
  }
  for (const a of d.alertes || []) warnings.push(a.texte);
  if (
    !book.cards.length &&
    !book.scenes.length &&
    !book.timeline.length &&
    !facts.length
  )
    errors.push("Ajoutez au moins une fiche, un fait ou une quête.");
  return {
    book: errors.length ? null : bookSchema.parse(book),
    errors,
    warnings,
  };
}
function validDay(n: number) {
  const v = String(n);
  if (v.length !== 8) return false;
  const t = new Date(
    v.slice(0, 4) + "-" + v.slice(4, 6) + "-" + v.slice(6) + "T00:00:00Z",
  );
  return (
    Number.isFinite(t.getTime()) &&
    t.toISOString().slice(0, 10).replaceAll("-", "") === v
  );
}
