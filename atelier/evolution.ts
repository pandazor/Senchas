import { dayAt } from "./worldModel";
import {
  type Book,
  type Card,
  type Axis,
  type Frame,
  type Meeting,
  type Entry,
  type Emotion,
  type Change,
  type Sensitivity,
  changeSchema,
  id,
  traits,
  axes,
  sentiments,
  who,
} from "./model";
import { normalize, words } from "./agents";
export function createChange(
  who: string,
  at: number,
  kind: Change["kind"],
  params: Partial<Change> = {},
): Change {
  return changeSchema.parse({ id: id(), who, at, kind, ...params });
}
export function trackOf(b: Book, f?: Frame) {
  return (
    b.tracks.find((t) => t.id === (f?.path || "main")) ??
    b.tracks.find((t) => t.id === "main")!
  );
}
export const temper = (c: Card, k: Sensitivity) => c.mind.temper[k] ?? 3;
export const clamp = (n: number, max = 1000) => Math.max(0, Math.min(max, n));
export function atDate(b: Book, f?: Frame) {
  if (f?.at !== undefined) return f.at;
  const run = b.worlds.find((w) => w.path === f?.path);
  if (run) return dayAt(run);
  const points = [
    ...b.timeline.map((x) => x.at ?? x.period),
    ...trackOf(b, f).rows.map((r) => r.at),
  ];
  return points.length
    ? points.reduce((a, v) => Math.max(a, v))
    : b.clock === "Date"
      ? Number(new Date().toISOString().slice(0, 10).replaceAll("-", ""))
      : 1;
}
export function serial(b: Book, n: number) {
  if (b.clock !== "Date" || String(n).length !== 8) return n;
  return (
    Date.UTC(Math.floor(n / 10000), (Math.floor(n / 100) % 100) - 1, n % 100) /
    86400000
  );
}
export function active(b: Book, f?: Frame) {
  const dated = trackOf(b, f).rows.filter(
    (r) =>
      r.status === "Retenu" &&
      r.at <= (f?.at ?? Infinity) &&
      (f?.tick === undefined || r.tick === undefined || r.tick <= f.tick),
  );
  const ids = new Map(dated.map((r) => [r.id, r.at]));
  return dated
    .filter((r) => !r.ref || (ids.get(r.ref) ?? Infinity) <= r.at)
    .sort((a, b) => a.at - b.at);
}
export function minor(r: Change) {
  return (
    !r.fixed &&
    r.importance <= 3 &&
    r.intensity <= 3 &&
    ((r.kind === "Sentiment" && Math.abs(r.delta) <= 50) ||
      (r.kind === "Souvenir" &&
        r.share === "Privé" &&
        r.memory !== "Conviction") ||
      (r.kind === "Humeur" && r.intensity <= 3) ||
      r.kind === "Rappel")
  );
}
export function storeChanges(b: Book, f: Frame | undefined, rows: Change[]) {
  if (f?.policy === "Bac à sable") return;
  const t = trackOf(b, f);
  const existing = new Set(t.rows.map((r) => r.id));
  for (const r of rows) {
    if (existing.has(r.id)) continue;
    if (f?.policy === "Autonome" && r.status === "À revoir" && minor(r))
      r.status = "Retenu";
    if (f?.tick !== undefined) r.tick = f.tick;
    t.rows.push(r);
    existing.add(r.id);
  }
}
export function forkTrack(b: Book, m: Meeting, copy: Meeting) {
  const allowed = new Set(copy.events.map((e) => e.id));
  const date = atDate(b, m.frame);
  const rows = active(b, m.frame).filter(
    (r) =>
      r.at <= date && (r.meeting !== m.id || (!!r.turn && allowed.has(r.turn))),
  );
  const keys = new Set(rows.map((r) => r.id));
  const path = id();
  b.tracks.push({
    id: path,
    name: copy.title,
    rows: structuredClone(rows.filter((r) => !r.ref || keys.has(r.ref))).map(
      (r) => (r.meeting === m.id ? { ...r, meeting: copy.id } : r),
    ),
  });
  copy.frame = { ...copy.frame, path };
}
export function undoTurn(b: Book, m: Meeting) {
  const turn = m.events.pop();
  if (!turn) return;
  const t = trackOf(b, m.frame);
  const gone = new Set(
    t.rows
      .filter((r) => r.meeting === m.id && r.turn === turn.id)
      .map((r) => r.id),
  );
  t.rows = t.rows.filter(
    (r) => !gone.has(r.id) && (!r.ref || !gone.has(r.ref)),
  );
}
export function initialTrust(b: Book, from: string, to: string, period = 0) {
  const l = b.links.find(
    (a) =>
      a.from === from &&
      a.to === to &&
      (!period ||
        ((!a.since || a.since <= period) && (!a.until || a.until >= period))) &&
      (!a.secret || a.witnesses?.includes(from)),
  );
  const label = normalize(l?.label || "");
  return {
    id: l?.id || "",
    trust:
      l?.initialTrust ??
      l?.trust ??
      (/conflit|ennemi|rival/.test(label)
        ? 20
        : /amitie|ami|alliance solide|famille|mariage/.test(label)
          ? 80
          : 50),
  };
}
export function relate(
  b: Book,
  from: string,
  to: string,
  f: Frame = {},
  period = 0,
) {
  const base = b.feelings.find(
    (r) =>
      r.from === from &&
      r.to === to &&
      (r.since ?? -Infinity) <= (f.at ?? Infinity),
  );
  const start: Partial<Record<Axis, number>> = {
    Empathie: 2,
    Respect: 2,
    Confiance: initialTrust(b, from, to, period).trust / 20,
    ...base?.values,
  };
  const values = Object.fromEntries(
    axes.map((k) => [k, (start[k] ?? 0) * 200]),
  ) as Record<Axis, number>;
  for (const r of active(b, f)) {
    if (r.who !== from || r.other !== to || r.at < (base?.since ?? -Infinity))
      continue;
    if (r.kind === "Confiance") values.Confiance = clamp(r.delta);
    if (r.kind === "Sentiment" && r.axis && axes.some((k) => k === r.axis)) {
      const key = r.axis as Axis;
      values[key] = clamp(values[key] + r.delta);
    }
  }
  for (const axis of axes) values[axis] /= 200;
  return values;
}
export function relation(b: Book, c: Card, to: string, f: Frame = {}) {
  const row = b.feelings.find(
    (r) =>
      r.from === c.id &&
      r.to === to &&
      (r.since ?? -Infinity) <= (f.at ?? Infinity),
  );
  if (
    !row &&
    !active(b, f).some(
      (r) =>
        r.who === c.id &&
        r.other === to &&
        ["Sentiment", "Confiance"].includes(r.kind),
    )
  )
    return;
  const v = relate(b, c.id, to, f);
  return {
    ...row,
    values: Object.fromEntries(
      [...sentiments, ...c.mind.extra].map((k) => [k, v[k]]),
    ) as typeof v,
  };
}
export function resolveDuty(b: Book, f: Frame | undefined, r: Change) {
  const issue = active(b, f)
    .slice()
    .reverse()
    .find((x) => x.kind === "Issue" && x.ref === r.id && x.at >= r.at);
  return (
    issue?.text ||
    (r.due !== undefined && atDate(b, f) > r.due ? "En retard" : "En attente")
  );
}
export function recollections(b: Book, c: Card, f: Frame = {}) {
  const now = serial(b, atDate(b, f)),
    all = active(b, f);
  const list = all.filter((r) => r.who === c.id && r.kind === "Souvenir");
  return list.map((r) => {
    const last =
      all
        .slice()
        .reverse()
        .find((x) => x.kind === "Rappel" && x.ref === r.id && x.at >= r.at)
        ?.at ?? r.at;
    const age = Math.max(0, now - serial(b, last));
    const link =
      r.emotion === "Joie"
        ? temper(c, "Nostalgie")
        : r.emotion === "Colère"
          ? temper(c, "Rancune")
          : temper(c, "Attachement");
    const span =
      ((r.importance + 1) * (temper(c, "Mémoire") + 2 + link) +
        r.intensity * 3) *
      {
        Immédiate: 0.2,
        Épisodique: 1,
        Émotionnelle: 1.5,
        Relationnelle: 2,
        Conviction: 4,
      }[r.memory];
    const clarity =
      r.fixed || !r.fade
        ? 100
        : clamp(Math.round(100 - (age * 100) / span), 100);
    return { r, clarity, last };
  });
}
export function judgment(
  b: Book,
  c: Card,
  f: Frame = {},
  to?: string,
): Emotion | undefined {
  const now = serial(b, atDate(b, f));
  const last = active(b, f)
    .slice()
    .reverse()
    .find(
      (r) =>
        r.who === c.id &&
        (!r.other || r.other === to) &&
        (r.kind === "Humeur" || (r.kind === "Souvenir" && r.intensity >= 4)),
    );
  if (!last) return;
  const duration =
    (last.intensity + 1) * (6 - temper(c, "Résilience")) +
    (last.emotion === "Colère" ? temper(c, "Rancune") : 0);
  return now - serial(b, last.at) <= duration ? last.emotion : undefined;
}
export function patterns(b: Book, c: Card, f: Frame = {}, to?: string) {
  const map = new Map<Change["habit"], Change>();
  if (to)
    for (const r of active(b, f))
      if (r.kind === "Habitude" && r.who === c.id && r.other === to) {
        if (r.habit === "Tutoiement") map.delete("Vouvoiement");
        if (r.habit === "Vouvoiement") map.delete("Tutoiement");
        map.set(r.habit, r);
      }
  return [...map.values()];
}
export function projectSpeaker(
  b: Book,
  c: Card,
  f: Frame = {},
  to?: string,
): Card {
  const profile = {
    ...c,
    traits: { ...c.traits },
    identity: { ...c.identity },
  };
  for (const r of active(b, f)) {
    if (r.kind !== "Trait" || r.who !== c.id) continue;
    const key = traits.find((k) => k === r.axis);
    if (key && !c.mind.locked.includes(key))
      profile.traits[key] = clamp(profile.traits[key] + r.delta, 5);
  }
  for (const r of patterns(b, c, f, to)) {
    if (r.habit === "Tutoiement" || r.habit === "Vouvoiement")
      profile.identity.pronoun = r.habit;
    if (
      r.habit === "Salutation" &&
      r.text &&
      (r.share === "Public" || r.share === "Duo")
    )
      profile.voice = r.text;
  }
  return profile;
}
export function topicReaction(
  b: Book,
  c: Card,
  f: Frame | undefined,
  to: string | undefined,
  question: string,
) {
  if (f?.freedom === "Documentaire" || !to) return;
  const asked = " " + normalize(question) + " ";
  return patterns(b, c, f, to).find(
    (r) =>
      ["Sujet à éviter", "Sujet sensible"].includes(r.habit) &&
      r.text.split(/[,\n]+/).some((label) => {
        const term = normalize(label);
        return term.length > 1 && asked.includes(" " + term + " ");
      }),
  )?.habit;
}
export function voiceLine(
  b: Book,
  c: Card,
  f: Frame | undefined,
  to: string | undefined,
  answer: string,
  previous: string[],
  group = false,
) {
  if (!to || group || f?.freedom === "Documentaire") return answer;
  const habits = patterns(b, c, f, to).filter(
    (r) => r.text.trim() && (r.share === "Public" || r.share === "Duo"),
  );
  const line = habits.find(
    (x) =>
      ["Surnom", "Geste", "Rituel", "Plaisanterie"].includes(x.habit) &&
      !answer.includes(x.text) &&
      !previous.slice(-3).some((q) => q.includes(x.text)),
  );
  if (!line) return answer;
  return line.habit === "Surnom"
    ? line.text + "… " + answer
    : line.habit === "Geste"
      ? "(" + line.text + ") " + answer
      : answer + " " + line.text;
}
export function narrative(
  b: Book,
  c: Card,
  f: Frame = {},
  audience: string[] = [],
  trusted = false,
) {
  const result: {
    text: string;
    reason: string;
    allowed: boolean;
    priority: number;
    emotion: Emotion;
    confidence: number;
  }[] = [];
  const can = (r: Change) =>
    r.share === "Public" ||
    (r.share === "Confident" && trusted) ||
    (r.share === "Duo" &&
      !!r.other &&
      audience.length === 1 &&
      audience[0] === r.other);
  for (const { r, clarity } of recollections(b, c, f)) {
    if (!clarity) continue;
    result.push({
      text: clarity < 35 ? "J’ai un souvenir flou de cet épisode." : r.text,
      reason: "Mémoire · " + r.memory,
      allowed: can(r),
      priority: 5 + r.importance,
      emotion: r.emotion,
      confidence: Math.min(r.confidence, Math.ceil(clarity / 20)),
    });
  }
  for (const r of active(b, f)) {
    if (r.kind !== "Engagement" || (r.who !== c.id && r.other !== c.id))
      continue;
    const state = resolveDuty(b, f, r);
    const partner = r.who === c.id ? r.other : r.who;
    if (r.who !== c.id && r.share === "Privé") continue;
    result.push({
      text:
        r.duty +
        " de " +
        who(b, r.who) +
        " · " +
        r.text +
        " · " +
        state +
        (r.due !== undefined ? " · échéance " + r.due : ""),
      reason: "Engagement · " + state,
      allowed: can({ ...r, other: partner }),
      priority: state === "En retard" ? 11 : 6,
      emotion: state === "En retard" ? "Inquiétude" : "Calme",
      confidence: r.confidence,
    });
  }
  return result;
}
function observed(
  c: Card,
  line: string,
  trust: number,
  hostile: boolean,
  warm: boolean,
  promise: boolean,
) {
  const concern = hostile || /mort|abandon|blesse|danger|arret/.test(line);
  const emotion: Emotion = hostile
    ? temper(c, "Susceptibilité") >= 3
      ? "Colère"
      : "Désaccord"
    : warm
      ? "Joie"
      : concern
        ? "Inquiétude"
        : promise
          ? "Surprise"
          : "Calme";
  const meaning = hostile
    ? "Je me suis senti mis en cause."
    : warm
      ? "Ces mots m’ont touché."
      : trust < 35 || c.traits.Méfiance >= 4
        ? "Je veux vérifier cette version."
        : c.traits.Sensibilité >= 4 && concern
          ? "Je pense aux personnes en danger."
          : promise
            ? "Je compte sur cette parole."
            : c.traits.Honneur >= 4
              ? "Je retiens ce qui a été dit devant moi."
              : "Je garde ces mots en mémoire.";
  return { emotion, meaning };
}
export function derive(b: Book, m: Meeting, e: Entry) {
  const rows: Change[] = [];
  if (
    m.frame?.policy === "Bac à sable" ||
    m.frame?.freedom === "Uchronie" ||
    ["Direction", "Entrée", "Sortie"].includes(e.kind) ||
    !e.text.trim() ||
    m.frame?.freedom === "Documentaire"
  )
    return rows;
  const at = atDate(b, m.frame),
    line = normalize(e.text);
  const promise =
    /\b(je (te |vous |le )?(promets|jure|m engage)|promis|tu as ma parole|vous avez ma parole)\b/.test(
      line,
    );
  const threat =
    /\b(je (te|vous) (tuerai|retrouverai|detruirai|ferai payer)|tu (paieras|le regretteras)|vous (paierez|le regretterez))\b/.test(
      line,
    );
  const debt = /\b(je (te|vous) dois|j ai une dette)\b/.test(line);
  const favor = /\b(je (te|vous) (rends|offre) (un|ce) service)\b/.test(line);
  const common =
    /\b(notre (objectif|mission)|nous devons ensemble|ensemble nous allons)\b/.test(
      line,
    );
  const hostile =
    threat ||
    (/\b(menteu[rs]e?|trahi[rs]?|mens|mentez|mensonge|accuse|coupable|faute|voleur|voleuse|deteste|hais)\b/.test(
      line,
    ) &&
      !/\b(pas (un |une )?(menteur|menteuse|coupable|voleur|voleuse)|pas (ta|votre) faute)\b/.test(
        line,
      ));
  const warm =
    /\b(merci|bravo|remercie|fier|sauve|protege|apprecie|aime|soutien|aide)\b/.test(
      line,
    );
  const pardon = /\b(pardonne|excuse|desole|regrette)\b/.test(line);
  const src = { turn: e.id, meeting: m.id, quote: e.text, source: m.title };
  const audience = b.cards.filter(
    (c) => e.audience.includes(c.id) && c.id !== e.speaker,
  );
  const speaker = b.cards.find((c) => c.id === e.speaker);
  const add = (c: Card, kind: Change["kind"], v: Partial<Change>) =>
    rows.push(createChange(c.id, at, kind, { ...src, ...v }));
  const target =
    audience.find((c) => c.id === e.target) ||
    (!e.target && audience.length === 1 ? audience[0] : undefined);
  if ((promise || threat || debt || favor || common) && speaker && target) {
    const due = line.match(
      /\b(?:jour|chapitre|an|repere|cycle) (\d{1,8})\b/,
    )?.[1];
    add(speaker, "Engagement", {
      other: target.id,
      text: e.text,
      due: due && Number(due) >= at ? Number(due) : undefined,
      share: "Duo",
      importance: 5,
      reason: "Parole adressée à " + target.name,
      duty: threat
        ? "Menace"
        : debt
          ? "Dette"
          : favor
            ? "Faveur"
            : common
              ? "Objectif commun"
              : line.includes("jure")
                ? "Serment"
                : "Promesse",
    });
  }
  for (const actor of audience) {
    const c = projectSpeaker(b, actor, m.frame, speaker?.id);
    const related = speaker && speaker.id !== c.id ? speaker.id : undefined;
    const aimed = target === actor;
    const opinion = related
      ? relate(b, c.id, related, m.frame).Confiance * 20
      : 50;
    const { emotion, meaning } = observed(
      c,
      line,
      opinion,
      hostile && aimed,
      warm && aimed,
      promise,
    );
    const noted = e.reactions.find((a) => a.who === c.id);
    const stance =
      noted?.response === "Conteste"
        ? "Cela contredit ce que je sais."
        : meaning;
    const notable =
      hostile ||
      warm ||
      promise ||
      pardon ||
      e.kind === "Aparté" ||
      e.kind === "Narration" ||
      e.emotion !== "Calme";
    const intensity =
      hostile && aimed
        ? Math.min(5, 2 + temper(c, "Susceptibilité"))
        : notable
          ? 3
          : 1;
    const reason =
      stance + " " + (aimed ? "Parole adressée." : "Témoin de la scène.");
    if (
      notable ||
      aimed ||
      !m.events.some(
        (x) =>
          x.id !== e.id && x.speaker === e.speaker && x.audience.includes(c.id),
      )
    ) {
      add(c, "Souvenir", {
        other: related,
        emotion,
        intensity,
        importance: promise ? 4 : notable ? 3 : 1,
        reason,
        confidence: clamp(
          Math.round(opinion / 25) +
            1 -
            (temper(c, "Remise en question") >= 4 ? 1 : 0),
          5,
        ),
        memory:
          intensity >= 4
            ? "Émotionnelle"
            : related && aimed
              ? "Relationnelle"
              : notable
                ? "Épisodique"
                : "Immédiate",
        text:
          (speaker ? speaker.name + " a dit « " + e.text + " »" : e.text) +
          " " +
          stance,
      });
    }
    if (!related || !aimed) continue;
    const effect = (axis: Axis, delta: number, because: string) =>
      add(c, "Sentiment", {
        other: related,
        axis,
        delta,
        text: because,
        reason,
        emotion,
        intensity,
        importance: Math.abs(delta) > 50 ? 4 : 2,
      });
    if (hostile) {
      effect(
        "Confiance",
        -20 * (1 + temper(c, "Susceptibilité")),
        "Accusation directe",
      );
      effect(
        "Respect",
        -10 * (1 + temper(c, "Rancune")),
        "Blessure personnelle",
      );
    } else if (pardon) {
      effect(
        "Haine",
        -10 * temper(c, "Indulgence"),
        "Excuses entendues, sans rétablissement automatique de la confiance",
      );
    } else if (warm) {
      effect("Confiance", 20 + 5 * temper(c, "Attachement"), "Soutien reçu");
      effect("Respect", 20, "Marque de considération");
      if (c.mind.extra.includes("Gratitude"))
        effect("Gratitude", 35, "Reconnaissance");
    } else if (
      e.reactions.find((a) => a.who === c.id)?.response === "Conteste"
    ) {
      effect("Confiance", -40, "Versions contradictoires");
    }
    if (threat) effect("Peur", 70, "Menace entendue");
    if (/\b(je t aime|je vous aime|amoureux|amoureuse)\b/.test(line)) {
      effect("Gêne", 30, "Déclaration intime");
      if (opinion >= 60)
        effect("Amour", 65, "Déclaration reçue dans une relation de confiance");
    }
    if (speaker && /\b(je t admire|je vous admire)\b/.test(line))
      add(speaker, "Sentiment", {
        axis: "Admiration",
        delta: 60,
        other: c.id,
        text: "Admiration exprimée",
        importance: 4,
      });
    if (speaker && /\b(je suis jaloux|je suis jalouse)\b/.test(line))
      add(speaker, "Sentiment", {
        axis: "Jalousie",
        delta: 60,
        other: c.id,
        text: "Jalousie exprimée",
        importance: 4,
      });
    if (/\b(chagrin|j ai perdu|je souffre|mon deuil)\b/.test(line))
      effect(
        "Empathie",
        15 + 5 * c.traits.Sensibilité,
        "Confidence douloureuse",
      );
    if (/\b(protege|sauve|secours)\b/.test(line)) {
      effect("Loyauté", 55, "Soutien dans le danger");
      if (c.mind.extra.includes("Sécurité"))
        effect("Sécurité", 35, "Soutien dans le danger");
    }
    if (/\b(deteste|hais|trahi)\b/.test(line))
      effect("Haine", 60, "Rupture exprimée");
    if (changesMood(emotion))
      add(c, "Humeur", {
        other: related,
        emotion,
        intensity,
        reason,
        text: meaning,
      });
    const alias = e.text.match(
      /^\s*(patron(?:ne)?|chef|mon ami[e]?|capitaine|fr[eè]re|ma vieille|ma grande|mon vieux|princesse)\b/i,
    )?.[1];
    if (
      alias &&
      speaker &&
      !patterns(b, speaker, m.frame, c.id).some((r) => r.text === alias)
    ) {
      add(speaker, "Habitude", {
        habit: "Surnom",
        other: c.id,
        text: alias,
        share: "Duo",
        reason: "Formule d’adresse entendue",
      });
    }
    if (
      speaker &&
      /^(tu |toi |ton |tes )/.test(line) &&
      projectSpeaker(b, speaker, m.frame, c.id).identity.pronoun ===
        "Vouvoiement"
    ) {
      add(speaker, "Habitude", {
        habit: "Tutoiement",
        other: c.id,
        text: "Passage au tutoiement",
        share: "Duo",
        reason: "Changement de registre",
      });
    }
    const earlier = active(b, m.frame).filter(
      (r) => r.who === c.id && r.other === related,
    );
    const prior = earlier.filter(
      (r) =>
        r.kind === "Sentiment" &&
        r.axis === "Confiance" &&
        r.delta * (hostile ? -1 : 1) > 0,
    );
    if (
      (hostile || warm) &&
      new Set(prior.map((r) => r.turn || r.id)).size >= 2 &&
      !c.mind.locked.includes("Méfiance") &&
      !earlier.some((r) => r.kind === "Trait" && r.at >= prior.at(-2)!.at)
    ) {
      add(c, "Trait", {
        other: related,
        axis: "Méfiance",
        delta: hostile ? 1 : -1,
        importance: 5,
        text: hostile
          ? "Plusieurs accusations ont laissé une trace."
          : "Des soutiens répétés encouragent à faire confiance.",
        reason: "Deux précédents validés et cette rencontre.",
      });
    }
    if (
      prior.length >= 2 &&
      (hostile || warm) &&
      !earlier.some(
        (r) => r.memory === "Conviction" && r.at >= prior.at(-2)!.at,
      )
    ) {
      add(c, "Souvenir", {
        memory: "Conviction",
        text: hostile
          ? "J’ai appris à peser chacun de mes mots devant " +
            speaker?.name +
            "."
          : "J’ai appris à compter sur " + speaker?.name + ".",
        importance: 5,
        other: related,
        reason: "Impression récurrente à confirmer.",
        emotion,
      });
    }
    const cues = words(line);
    const echo = earlier
      .slice()
      .reverse()
      .find(
        (r) =>
          r.kind === "Souvenir" &&
          r.turn !== e.id &&
          new Set(words(r.text).filter((x) => cues.includes(x))).size >= 2,
      );
    if (echo)
      add(c, "Rappel", {
        ref: echo.id,
        text: "Souvenir ravivé",
        other: related,
        reason: "Plusieurs termes du souvenir reviennent.",
      });
  }
  return rows;
}
function changesMood(e: Emotion) {
  return e !== "Calme" && e !== "Surprise";
}
export function reviewTurn(b: Book, m: Meeting, e: Entry) {
  if (
    m.frame?.policy === "Bac à sable" ||
    trackOf(b, m.frame).rows.some((r) => r.meeting === m.id && r.turn === e.id)
  )
    return;
  storeChanges(b, m.frame, derive(b, m, e));
}
export function reportTrust(
  b: Book,
  m: Meeting,
  from: string,
  to: string,
  trust: number,
) {
  const rows = trackOf(b, m.frame).rows;
  for (const r of rows)
    if (
      r.meeting === m.id &&
      r.who === from &&
      r.other === to &&
      (r.kind === "Confiance" ||
        (r.kind === "Sentiment" && r.axis === "Confiance"))
    )
      r.status = "Refusé";
  const value = createChange(from, atDate(b, m.frame), "Confiance", {
    other: to,
    status: "Retenu",
    delta: trust * 10,
    text: "Bilan de confiance",
    source: m.title,
    meeting: m.id,
    turn: m.events.at(-1)?.id,
  });
  rows.push(value);
}
