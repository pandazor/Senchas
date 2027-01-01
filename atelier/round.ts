import {
  topicReaction,
  atDate,
  trackOf,
  createChange,
  initialTrust,
  reportTrust,
  relate,
  projectSpeaker,
  relation,
  judgment,
  voiceLine,
} from "./evolution";
import { actorAt, asOf, contextFor, feelingMood, lineOf } from "./story";
import {
  type Book,
  type Card,
  type Scene,
  type Seat,
  type Meeting,
  type Entry,
  type Emotion,
  type Bond,
  id,
  paragraphs,
  spokenFact,
  visibleFact,
  freshScene,
} from "./model";
import {
  normalize,
  words,
  available,
  effective,
  express,
  mood,
  reply,
} from "./agents";
import { accept } from "./inference";

export function invitation(c: Card): Seat {
  const t = effective(c);
  const aim =
    t.Méfiance >= 5
      ? "Dissimuler"
      : t.Sensibilité >= 5
        ? "Protéger"
        : t.Honneur >= 5
          ? "Enquêter"
          : t.Ambition >= 5
            ? "Négocier"
            : "Témoigner";
  const goal =
    c.identity.background.Priorité || c.identity.background.Ambitions || "";
  return { who: c.id, name: c.name, goal, aim, present: true };
}
export function draftMeeting(book: Book, s?: Scene): Meeting {
  const people = book.cards.filter(
    (c) => c.agent && (!s || s.participants.includes(c.id)),
  );
  return {
    id: id(),
    title: s?.title || "Nouvelle rencontre",
    scene: s?.id || "",
    topic: s?.title || "",
    tone: "",
    period: s?.chapter || 0,
    place: "",
    moment: "",
    seats: people.map(invitation),
    events: [],
    bonds: [],
    origin: "",
    fork: 0,
  };
}
export function crate(book: Book) {
  const m = draftMeeting(
    book,
    book.scenes.find((s) => s.id === "eighth_crate_draft"),
  );
  m.title = "La huitième caisse";
  m.place = "Bureau du dispensaire";
  m.moment = "Après le déchargement";
  m.tone = "Tension contenue";
  m.topic =
    "Le dispensaire signale une caisse de médicaments manquante. Qui peut confirmer la livraison ?";
  const roles: [string, Seat["aim"], string][] = [
    ["dagna", "Protéger", "Obtenir les médicaments pour mes patients."],
    ["nelo", "Témoigner", "Défendre ma réputation de mandataire."],
    ["desk", "Enquêter", "Comparer les deux bordereaux."],
    ["witnessPort", "Dissimuler", "Protéger mon identité au dépôt."],
  ];
  m.seats = roles.flatMap(([k, aim, goal]) => {
    const c = book.cards.find((c) => c.agent && c.id === k);
    return c ? [{ ...invitation(c), aim, goal }] : [];
  });
  return m;
}
const clamp = (n: number) => Math.max(0, Math.min(100, n));
export function baseline(book: Book, m: Meeting) {
  const bonds: Bond[] = [];
  for (const { who: from } of m.seats)
    for (const { who: to } of m.seats)
      if (to !== from) {
        const trust = Math.round(
          relate(book, from, to, m.frame, m.period).Confiance * 20,
        );
        bonds.push({
          from,
          to,
          trust,
          link: initialTrust(book, from, to, m.period).id,
        });
      }
  return bonds;
}
export function branch(m: Meeting, count: number) {
  const copy = structuredClone(m);
  copy.id = id();
  copy.title = m.title + " · Variante";
  copy.origin = m.id;
  copy.events = copy.events.slice(0, count);
  copy.fork = copy.events.length;
  return copy;
}
export const nameOf = (m: Meeting, k: string) =>
  m.seats.find((s) => s.who === k)?.name || "Narration";
export function cast(m: Meeting) {
  const seats = m.seats.map((s) => ({ ...s, emotion: "" as Emotion | "" }));
  for (const e of m.events) {
    const seat = seats.find(
      (s) => s.who === (e.kind === "Direction" ? e.target : e.speaker),
    );
    if (!seat) continue;
    if (e.kind === "Direction") {
      if (e.aim) seat.aim = e.aim;
      if (e.text) seat.goal = e.text;
      seat.emotion = e.emotion;
    }
    if (e.kind === "Entrée" || e.kind === "Sortie")
      seat.present = e.kind === "Entrée";
  }
  return seats;
}
export function bondsNow(m: Meeting) {
  const result = m.bonds.map((a) => ({ ...a, before: a.trust }));
  for (const e of m.events) {
    for (const a of e.reactions) {
      const l = result.find((l) => l.from === a.who && l.to === e.speaker);
      if (l) l.trust = clamp(l.trust + a.change);
    }
  }
  return result;
}
export const heard = (m: Meeting, k: string) =>
  m.events.filter((e) => e.audience.includes(k) && e.kind !== "Direction");
export const publicLine = (e: Entry) =>
  e.kind !== "Aparté" && e.kind !== "Direction";
export const speech = (e: Entry) =>
  e.kind === "Réplique" || e.kind === "Incarnation";
const attack = (s: string) =>
  /\b(mensonge|mens|mentez|menteur|menteuse|accuse|coupable|voleur|voleuse|trahi|faute|triche|menteurs)\b/.test(
    normalize(s),
  );
const thanks = (s: string) =>
  /\b(merci|raison|confirme|excuse|bravo|confiance|apprecie|aide)\b/.test(
    normalize(s),
  );
const join = (s: string) => [...new Set(words(s))];
function common(s: string, t: string) {
  const ws = join(t);
  return join(s).filter((k) => ws.includes(k)).length;
}
const numbers = [
  "zéro",
  "un",
  "deux",
  "trois",
  "quatre",
  "cinq",
  "six",
  "sept",
  "huit",
  "neuf",
  "dix",
];
const quantities = (s: string) =>
  (
    normalize(s).match(
      /\b(\d+|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)\b/g,
    ) || []
  ).map((n) => (numbers.indexOf(n) > 0 ? numbers.indexOf(n) : Number(n)));
function disagree(a: string, b: string) {
  const ns = quantities(b);
  return (
    common(a, b) > 0 &&
    ns.length > 0 &&
    quantities(a).length > 0 &&
    !quantities(a).some((n) => ns.includes(n))
  );
}
function perception(book: Book, m: Meeting, e: Entry): Entry["reactions"] {
  const bonds = bondsNow(m);
  return e.audience
    .filter((k) => k !== e.speaker)
    .map((who) => {
      const c = book.cards.find((c) => c.id === who);
      if (!c || !speech(e))
        return {
          who,
          response: "Entendu",
          change: 0,
          reason:
            e.kind === "Aparté"
              ? "Information reçue en privé"
              : "Témoin de la situation",
        };
      const trust =
        bonds.find((a) => a.from === who && a.to === e.speaker)?.trust ?? 50;
      const directed = e.target === who;
      const skeptical = effective(
        projectSpeaker(book, c, m.frame, e.speaker),
      ).Méfiance;
      const conflict = paragraphs(book).some((p) =>
        disagree(visibleFact(p, who), e.text),
      );
      const hostile = attack(e.text),
        friend = thanks(e.text);
      const doubt = conflict || hostile || trust < 35 || skeptical >= 4;
      const delta = hostile
        ? directed
          ? -14
          : -5
        : conflict
          ? -6
          : friend
            ? directed
              ? 9
              : 4
            : e.text.includes("?")
              ? 0
              : doubt
                ? -1
                : 2;
      return {
        who,
        change: clamp(trust + delta) - trust,
        response: conflict
          ? "Conteste"
          : doubt
            ? "Doute"
            : e.text.includes("?")
              ? "Entendu"
              : "Croit",
        reason: hostile
          ? "Accusation"
          : conflict
            ? "Écart avec sa version"
            : friend
              ? "Soutien exprimé"
              : doubt
                ? "Réserve personnelle"
                : delta
                  ? "Témoignage jugé plausible"
                  : "Question entendue",
      };
    });
}
type Intervention = Pick<Entry, "kind" | "text"> &
  Partial<Omit<Entry, "id" | "kind" | "text" | "reactions">>;
export function record(book: Book, m: Meeting, v: Intervention): Entry {
  const { kind, speaker = "", target = "" } = v;
  const present = cast(m)
    .filter(
      (s) => s.present && book.cards.some((c) => c.id === s.who && c.agent),
    )
    .map((s) => s.who);
  if (
    kind === "Entrée" &&
    m.seats.some((s) => s.who === speaker) &&
    !present.includes(speaker)
  )
    present.push(speaker);
  const audience =
    kind === "Aparté"
      ? present.filter((k) => v.audience?.includes(k))
      : kind === "Direction"
        ? []
        : present;
  if (
    (speaker && !present.includes(speaker)) ||
    (target && !present.includes(target)) ||
    (kind === "Aparté" && !audience.length) ||
    (kind === "Direction" && !target) ||
    (["Réplique", "Incarnation", "Entrée", "Sortie"].includes(kind) && !speaker)
  )
    throw Error("Intervenant absent");
  const e: Entry = {
    id: id(),
    speaker,
    target,
    kind,
    text: v.text.trim(),
    audience,
    emotion: v.emotion || "Calme",
    action: v.action || kind,
    cause: v.cause || "Intervention de l’auteur",
    fact: v.fact || "",
    reactions: [],
  };
  if (v.aim) e.aim = v.aim;
  e.reactions = perception(asOf(book, m.frame?.at), m, e);
  return e;
}
export type Plan = {
  c: Card;
  score: number;
  action: string;
  cause: string;
  emotion: Emotion;
  text: string;
  fact: string;
  target: string;
  kind: "Réplique" | "Sortie";
  aim: Seat["aim"];
};
// Un tour est calculé à partir de ce que chaque participant a réellement entendu.
export function plan(
  book: Book,
  m: Meeting,
  skip: string[] = [],
  free = false,
): Plan | undefined {
  book = asOf(book, m.frame?.at);
  const here = cast(m).filter(
    (s) => s.present && book.cards.some((c) => c.id === s.who && c.agent),
  );
  if (here.length < 2) return;
  const active = (k: string) => here.some((s) => s.who === k);
  const bonds = bondsNow(m);
  const candidates: Plan[] = [];
  for (const s of here) {
    const k = s.who;
    if (skip.includes(k)) continue;
    const character = actorAt(
      book.cards.find((c) => c.id === k)!,
      m.frame?.at,
    );
    const memory = heard(m, k),
      last = memory.at(-1);
    const duo =
      here.length === 2 ? here.find((x) => x.who !== k)?.who : undefined;
    const c = projectSpeaker(book, character, m.frame, duo);
    const t = effective(c);
    const said = memory.filter((e) => e.speaker === k && speech(e));
    const recent = memory.filter(publicLine).at(-1);
    const privateCue = last?.kind === "Aparté";
    const addressed =
      recent?.target === k ||
      !!(
        recent &&
        normalize(c.name) &&
        (" " + normalize(recent.text) + " ").includes(
          " " + normalize(c.name) + " ",
        )
      );
    const directed =
      addressed &&
      (recent?.kind !== "Réplique" ||
        recent.text.includes("?") ||
        attack(recent.text));
    const request =
      !!recent?.text.includes("?") && (!recent.target || directed);
    const latest = m.events.at(-1);
    const instructed = latest?.kind === "Direction" && latest.target === k;
    const replyTo =
      recent?.speaker && active(recent.speaker) && recent.speaker !== k
        ? recent.speaker
        : "";
    const incident = recent?.text || m.topic;
    const sensitivity = topicReaction(
      book,
      c,
      m.frame,
      replyTo || duo,
      incident,
    );
    if (sensitivity === "Sujet à éviter") continue;
    const attacked = attack(incident);
    const defender =
      attacked &&
      recent?.target &&
      recent.target !== k &&
      bonds.some(
        (b) => b.from === k && b.to === recent.target && b.trust >= 65,
      );
    const pressure = attacked && directed;
    const worry = mood(last?.text || m.tone, c);
    const challenge = recent?.reactions.some(
      (a) => a.who === k && a.response === "Conteste",
    );
    const material = contextFor(
      book,
      c,
      m.frame,
      here.filter((a) => a.who !== k).map((a) => a.who),
      m.topic + " " + incident,
    );
    const lead = material.spoken.find(
      (row) => !memory.some((e) => e.text.includes(row.text)),
    );
    const link = relation(book, c, replyTo || duo || "", m.frame);
    const emotion =
      s.emotion ||
      (pressure || challenge
        ? "Désaccord"
        : (sensitivity ? "Gêne" : undefined) ||
          judgment(book, c, m.frame, replyTo || duo) ||
          feelingMood(link) ||
          lead?.emotion ||
          worry);
    const prompt = request ? incident : "";
    const turn = {
      emotion,
      index: said.length,
      previous: said.map((a) => a.text),
      trusted: false,
    };
    const authorized = available(book, c, false, prompt);
    const topics = authorized
      .map((p) => {
        const text = spokenFact(p, k);
        const interest = p.known.find((a) => a.who === k)?.interest;
        const relevance = common(
          m.topic + " " + incident,
          [text, p.keywords, p.title].join(" "),
        );
        const rank =
          relevance * 6 +
          common(s.goal, [text, p.title].join(" ")) * 2 +
          (interest === "Obsessionnel" ? 7 : interest === "Important" ? 4 : 0);
        return { p, text, rank };
      })
      .filter(
        (x) =>
          !said.some(
            (e) =>
              e.fact === x.p.id ||
              normalize(e.text).includes(normalize(x.text)),
          ) && x.rank > 0,
      )
      .sort((a, b) => b.rank - a.rank);
    const top = topics[0];
    const asked = directed || instructed || privateCue;
    if (
      s.aim === "Observer" ||
      (!asked &&
        s.aim !== "Se retirer" &&
        (recent?.speaker === k ||
          t.Sociabilité <= 1 ||
          (t.Courage <= 1 && attacked)))
    )
      continue;
    if (recent?.speaker === k && !instructed && !privateCue) continue;
    const sinceCue = memory.slice(
      memory.reduce(
        (start, e, i) => (e.kind === "Réplique" ? start : i + 1),
        0,
      ),
    );
    const repeated = (what: string) =>
      sinceCue.some((e) => e.speaker === k && e.action === what);
    let text = "",
      action: string,
      fact = "",
      kind: Plan["kind"] = "Réplique";
    let target = replyTo;
    let score =
      t.Sociabilité +
      t.Courage +
      (instructed ? 180 : asked ? 60 : 0) +
      (challenge ? 15 : 0) +
      (defender ? 22 : 0) +
      (pressure ? 25 : 0) -
      said.length * 5;
    const cause = [
      asked
        ? instructed
          ? "Consigne de l’auteur"
          : privateCue
            ? "Réaction à un aparté"
            : "Interpellation"
        : challenge
          ? "Versions différentes"
          : "Initiative",
      s.aim,
      "Sociabilité " + t.Sociabilité + "/5",
      "Courage " + t.Courage + "/5",
    ];
    const local =
      request || directed
        ? reply(book, c, undefined, incident, said.at(-1)?.fact, false, turn)
        : undefined;
    if (m.frame?.freedom === "Documentaire") {
      if (!lead || s.aim === "Dissimuler") continue;
      text = lineOf(lead);
      action = "Citer un document";
      cause.push(lead.source || "Source");
    } else if (s.aim === "Se retirer" || (pressure && t.Courage <= 1)) {
      kind = "Sortie";
      action = "Quitter la pièce";
      text = c.name + " quitte la pièce.";
      target = "";
      score += 100;
    } else if (defender && !repeated("Défendre")) {
      text =
        "Une accusation ne suffit pas. Laissons " +
        nameOf(m, recent!.target) +
        " répondre.";
      action = "Défendre";
    } else if (s.aim === "Dissimuler") {
      if (!asked || repeated("Éluder")) continue;
      text =
        t.Méfiance >= 4
          ? "Pas devant tout le monde. Pouvons-nous en parler en privé ?"
          : "Pourquoi ne pas revenir à ce qui nous réunit ?";
      action = "Éluder";
    } else if (pressure && !repeated("Se défendre")) {
      action = "Se défendre";
      text = "Sur quoi repose cette accusation ?";
    } else if (
      local &&
      [
        "Réplique écrite",
        "Affection",
        "Rejet",
        "Présentation",
        "Préférences",
      ].includes(local.reason) &&
      !repeated(local.reason)
    ) {
      action = local.reason;
      text = local.answer;
      fact = local.memory;
    } else if (
      request &&
      local?.memory &&
      turn.previous.every((line) => line !== local.answer) &&
      /source|preuve|confirme/.test(normalize(incident))
    ) {
      text = local.answer;
      fact = local.memory;
      action = "Citer une source";
    } else if (lead && (lead.priority >= 12 || (!top && !said.length))) {
      text = lineOf(lead);
      action = lead.reason;
      cause.push(lead.source || lead.reason);
      score += Math.min(15, lead.priority);
    } else if (top) {
      fact = top.p.id;
      score += Math.min(24, top.rank);
      action = challenge ? "Confronter les versions" : "Témoigner";
      const testimony = top.p.known.find((x) => x.who === k);
      cause.push(
        top.p.title +
          " · " +
          testimony?.level +
          " · " +
          (testimony?.stance || "Sincère"),
      );
      if (common(s.goal, top.text + " " + top.p.title))
        cause.push("Sujet lié à son objectif");
      text = express(
        c,
        (challenge ? "Nos chiffres ne concordent pas. " : "") + top.text,
        turn,
      ).answer;
    } else if (privateCue && !repeated("Accuser réception")) {
      action = "Accuser réception";
      text = "Un instant… Je dois vérifier quelque chose.";
    } else if (
      s.aim === "Enquêter" &&
      !repeated("Interroger") &&
      (!said.length || memory.some((e) => e.speaker !== k && speech(e)))
    ) {
      const other =
        here.find(
          (a) =>
            a.who !== k &&
            !memory.some((e) => e.speaker === a.who && speech(e)),
        ) ||
        here.find((a) => a.who === replyTo) ||
        here.find((a) => a.who !== k)!;
      target = other.who;
      action = "Interroger";
      text =
        other.name +
        ", " +
        (c.identity.pronoun === "Tutoiement"
          ? "qu’as-tu vu exactement ?"
          : "qu’avez-vous vu exactement ?");
    } else if (s.aim === "Négocier" && !repeated("Négocier")) {
      action = "Négocier";
      text = "Sur quoi pourrions-nous nous mettre d’accord dès maintenant ?";
    } else if (s.aim === "Protéger" && !repeated("Protéger")) {
      action = "Protéger";
      text = /soin|medicament|dispensaire|patient/.test(normalize(m.topic))
        ? "Et les malades ? Qui leur apporte ce dont ils ont besoin en attendant ?"
        : "Avant de donner des noms, qui se porte garant de leur sécurité ?";
    } else if (!recent && !free && s.aim === "Témoigner" && !said.length) {
      text =
        c.identity.greet && c.voice.trim()
          ? c.voice
          : "Par où commençons-nous ?";
      action = "Ouvrir la discussion";
      score -= 20;
    } else if (request && !recent?.target && !said.length && !free) {
      text = "Je propose de commencer par ce que nous pouvons vérifier.";
      action = "Proposer une piste";
      score -= 20;
    } else if (asked && !repeated("Répondre")) {
      text = "Je n’ai rien de vérifiable à ajouter.";
      action = "Répondre";
    } else if (free && said.length < 2) {
      action = "Réagir";
      score -= 30;
    } else continue;
    if (text && kind === "Réplique")
      text = voiceLine(book, c, m.frame, duo, text, turn.previous);
    if (text && sinceCue.some((e) => normalize(e.text) === normalize(text)))
      continue;
    candidates.push({
      c,
      score,
      kind,
      action,
      text,
      fact,
      emotion,
      cause: cause.join(" · "),
      target,
      aim: s.aim,
    });
  }
  return candidates.sort((a, b) => b.score - a.score)[0];
}
export function nextEntry(
  book: Book,
  m: Meeting,
  p: Plan,
  text = p.text,
  source = "Classique",
) {
  return record(book, m, {
    kind: p.kind,
    speaker: p.c.id,
    target: p.target,
    text,
    emotion: p.emotion,
    action: p.action,
    fact: source === "Classique" ? p.fact : "",
    cause: p.cause + " · " + source,
  });
}

// Seuls les passages publics choisis passent dans le manuscrit.
export function transcript(m: Meeting, events: Entry[]) {
  return events
    .filter(publicLine)
    .map((e) =>
      speech(e) ? nameOf(m, e.speaker) + " — " + e.text : "*" + e.text + "*",
    )
    .join("\n\n");
}
export function transcribe(b: Book, m: Meeting, items: Entry[], scene = "") {
  const lines = items.filter(publicLine);
  if (!lines.length) return;
  const dest = scene ? b.scenes.find((s) => s.id === scene) : freshScene();
  if (!dest) return;
  if (!scene) {
    dest.title = m.title;
    dest.body = [m.place, m.moment, m.topic].filter(Boolean).join(" · ");
    b.scenes.unshift(dest);
  }
  for (const e of lines) {
    const k =
      speech(e) && b.cards.some((c) => c.id === e.speaker) ? e.speaker : "";
    if (k && !dest.participants.includes(k)) dest.participants.push(k);
    dest.lines.push({
      id: id(),
      speaker: k,
      line: !k && speech(e) ? nameOf(m, e.speaker) + " — " + e.text : e.text,
      fact: "",
    });
  }
  return dest.id;
}
export function remember(
  b: Book,
  m: Meeting,
  e: Entry,
  k: string,
  kind: "Lore" | "Souvenir",
) {
  if (!e.audience.includes(k) || e.kind === "Direction") return;
  const text = speech(e)
    ? nameOf(m, e.speaker) + " a dit « " + e.text + " »"
    : e.text;
  if (m.frame?.policy === "Bac à sable") return;
  if (m.frame?.path && m.frame.path !== "main") {
    trackOf(b, m.frame).rows.push(
      createChange(k, atDate(b, m.frame), "Souvenir", {
        meeting: m.id,
        turn: e.id,
        text,
        emotion: e.emotion,
        source: m.title,
        status: "Retenu",
      }),
    );
    return;
  }
  if (kind === "Souvenir") accept(b, k, text, e.emotion, kind, m.frame?.at);
  else if (b.cards.some((c) => c.id === k)) {
    // Une déclaration devient une connaissance rapportée et reste privée.
    const part = b.parts.find((p) => p.title === "Tables rondes") || {
      id: id(),
      title: "Tables rondes",
      chapters: [],
    };
    if (!b.parts.includes(part)) b.parts.push(part);
    const chapter = part.chapters.find((p) => p.title === m.title) || {
      id: id(),
      title: m.title,
      paragraphs: [],
    };
    if (!part.chapters.includes(chapter)) part.chapters.push(chapter);
    chapter.paragraphs.push({
      id: id(),
      title: "Témoignage · " + nameOf(m, k),
      text,
      secret: true,
      known: [
        {
          who: k,
          level: "En partie",
          version: text,
          share: "Garder le silence",
          source: m.title,
          learned: m.frame?.at,
        },
      ],
    });
  }
}
export function commitTrust(b: Book, m: Meeting, d: Bond) {
  const l = b.links.find(
    (l) => l.id === d.link && l.from === d.from && l.to === d.to,
  );
  if (m.frame?.policy === "Bac à sable") return;
  reportTrust(b, m, d.from, d.to, d.trust);
  if (m.frame?.path && m.frame.path !== "main") return;
  const prior = initialTrust(b, d.from, d.to, m.period).trust;
  if (l) {
    l.initialTrust ??= prior;
    l.trust = d.trust;
  } else if (
    !d.link &&
    [d.from, d.to].every((k) => b.cards.some((c) => c.id === k))
  )
    b.links.push({
      id: id(),
      from: d.from,
      to: d.to,
      trust: d.trust,
      initialTrust: prior,
      label: "Confiance",
      note: "Rencontre · " + m.title,
      since: m.period,
    });
}
