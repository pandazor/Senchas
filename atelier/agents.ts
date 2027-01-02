import {
  type Book,
  type Card,
  type Scene,
  type Paragraph,
  type Choice,
  type Identity,
  paragraphs,
  spokenFact,
  cite,
  interests,
  type Emotion,
  canSpeak,
  canTell,
  usable,
} from "./model";

export function normalize(s: string) {
  return s
    .toLocaleLowerCase("fr")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/œ/g, "oe")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
const common = new Set(
  "est qui que avec quoi sur les une des par sais savez connais connaissez vous pour ton mon moi elle dans quel quelle quelles quels sont plus dire parle parler tout cela connais peux peut pourriez pourrais aimes veux sais sait souhaiterais savoir raconte racontez sujet sujet concernant as donc comment pourquoi ou aussi nous fait fais font ta cet cette ces peux avoir dit dis sais dire avez autre choses chose votre tes mes".split(
    " ",
  ),
);
export const words = (s: string) =>
  normalize(s)
    .split(" ")
    .filter((w) => w.length >= 3 && !common.has(w))
    .map((w) => w.replace(/eaux$/, "eau").replace(/s$/, ""));
const bonus: Record<Identity["style"], [Choice["intent"], number]> = {
  Neutre: ["study", 0],
  Militaire: ["private", 10],
  Recycleur: ["study", 7],
  "Pirate alcoolique": ["broker", 12],
  Ministre: ["merchant", 9],
  Bricoleur: ["study", 8],
  Majordome: ["care", 7],
  Mercenaire: ["broker", 6],
};
export function effective(c: Card) {
  const v = { ...c.traits };
  for (const key of c.identity.disabled) v[key] = 3;
  return v;
}
function scores(c: Card) {
  const v = effective(c);
  const s = {
    study: v.Pragmatisme * 3 + v.Honneur * 2 + v.Curiosité - 3,
    private: v.Méfiance * 5 + 3 - v.Courage,
    care: v.Sensibilité * 5,
    merchant: v.Honneur * 4 + v.Loyauté + v.Sociabilité - 3,
    broker: v.Pragmatisme * 5 + v.Ambition - 3,
  };
  const [key, delta] = bonus[c.identity.style];
  s[key] += delta;
  switch (c.identity.temperament) {
    case "Yandere":
      s.private += 10;
      break;
    case "Tsundere":
      s.study += 7;
      break;
    case "Ami d’enfance":
      s.care += 7;
      break;
    case "Strict":
      s.merchant += 7;
      break;
    case "Sage":
      s.study += 9;
  }
  if (c.identity.tastes) {
    const preferred = new Set(words(c.identity.likes)),
      avoided = new Set(words(c.identity.dislikes));
    for (const [k, topics] of Object.entries({
      care: "entraide secours protection soins",
      study: "preuve enquête recyclage savoir",
      private: "discrétion prudence secret",
      broker: "argent profit risque",
      merchant: "honneur commerce accord",
    })) {
      for (const w of words(topics))
        s[k as Choice["intent"]] +=
          (preferred.has(w) ? 6 : 0) - (avoided.has(w) ? 6 : 0);
    }
  }
  return s;
}
export function recommend(c: Card, s: Scene, flags: string[], stock: number) {
  const score = scores(c);
  return s.choices
    .filter((a) => usable(a, flags, stock))
    .sort((a, b) => score[b.intent] - score[a.intent])[0];
}
const phrasing: Record<Identity["style"], string> = {
  Neutre: "",
  Militaire: "Rapport de situation.",
  Recycleur: "Regardons ce qu’on peut récupérer.",
  "Pirate alcoolique": "Pose ton verre et écoute.",
  Ministre: "Entre nous, en conseil restreint.",
  Bricoleur: "Voyons ce qui coince.",
  Majordome: "Si vous me permettez.",
  Mercenaire: "On va faire court.",
};
const attitude: Record<Identity["temperament"], string> = {
  Neutre: "",
  Tsundere: "Ne va pas croire que j’ai fait ça pour toi.",
  Yandere: "J’aurais préféré que ça reste entre nous. Rien qu’entre nous.",
  Strict: "Tenons-nous aux faits.",
  Sage: "Gardons-nous de conclure trop vite.",
  "Ami d’enfance": "Tu te souviens de notre règle ? On se dit tout.",
};
export type Turn = {
  emotion: Emotion;
  previous: string[];
  index: number;
  trusted: boolean;
  source?: boolean;
  advice?: boolean;
};
function affection(input: string) {
  return /\b(je (t|vous) (aime|adore|apprecie)|je tiens a (toi|vous)|tu (me plais|comptes pour moi)|vous (me plaisez|comptez pour moi))\b(?! (pas|plus|moins|guere)\b)/.test(
    input,
  );
}
export function mood(raw: string, c: Card, prior?: Emotion): Emotion {
  if (!c.identity.adaptive) return "Calme";
  const text = normalize(raw);
  if (
    /pas d accord|tu mens|vous mentez|mensonge|trahi|refuse|desaccord|ordre de|tu as tort|vous avez tort/.test(
      text,
    )
  )
    return "Désaccord";
  if (affection(text) || /honte|compliment|charmant|rougir/.test(text))
    return "Gêne";
  if (/furieux|insulte|colere|imbecile/.test(text)) return "Colère";
  if (/peur|danger|blesse|inquiet|menace|risque/.test(text))
    return "Inquiétude";
  if (/merci|bravo|heureux|victoire|reussi|felicitations/.test(text))
    return "Joie";
  if (/incroyable|surprise|inattendu/.test(text)) return "Surprise";
  if (/chagrin|deuil|triste|mort/.test(text)) return "Tristesse";
  return prior &&
    c.identity.intensity >= 60 &&
    /^(et |pourquoi|comment|precise)/.test(text)
    ? prior
    : "Calme";
}
export function express(c: Card, text: string, t: Turn, personal = true) {
  const p = c.identity,
    recent = t.previous.slice(-3);
  const fresh = (s: string) =>
    s &&
    (!p.variety || !recent.some((r) => r.includes(s))) &&
    !text.includes(s);
  const familiar = p.pronoun === "Tutoiement";
  const style =
      p.style === "Majordome" && familiar
        ? "Si tu me permets."
        : p.style === "Pirate alcoolique" && !familiar
          ? "Posez votre verre et écoutez."
          : phrasing[p.style],
    tone =
      !familiar && p.temperament === "Tsundere"
        ? "N’allez pas croire que j’ai fait ça pour vous."
        : !familiar && p.temperament === "Ami d’enfance"
          ? "Vous vous souvenez de notre règle ? On se dit tout."
          : attitude[p.temperament];
  const parts = [text];
  if (personal && p.intensity > 0) {
    if (t.index % 4 === 0 && fresh(style)) parts.unshift(style);
    else if ((t.emotion !== "Calme" || t.index % 4 === 2) && fresh(tone))
      parts.push(tone);
  }
  let tic = "";
  if (p.ticOn) {
    const rules = [
      ...p.rules,
      { trigger: p.trigger, chance: p.chance, text: p.tic, position: "Fin" },
    ];
    // Tirage stable pour rejouer la même conversation.
    const seed = Array.from(c.id + text).reduce(
      (a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0,
      t.index,
    );
    for (const r of rules) {
      const k = r.trigger,
        phrase = r.text.trim();
      if (!(
        k === t.emotion ||
        k === "Toujours possible" ||
        (k === "Confidence" && t.trusted) ||
        (k === "Conseil" && t.advice) ||
        (k === "Question sur la source" && t.source)
      ))
        continue;
      if (!fresh(phrase) || seed % 100 >= r.chance) continue;
      tic = phrase;
      if (r.position === "Début") parts.unshift(phrase);
      else parts.push(r.position === "Geste" ? "*" + phrase + "*" : phrase);
      break;
    }
  }
  let answer = parts.join(" ");
  if (p.variety && recent.includes(answer)) {
    answer =
      [
        "Je n’ai rien à ajouter pour le moment.",
        "On en a déjà parlé. Une autre question ?",
        "Pour le reste, je préfère attendre.",
        "Je m’en tiens à ma réponse.",
      ].find((v) => !recent.includes(v)) || answer;
    tic = "";
  }
  return { answer, tic };
}
export function spoken(c: Card, text: string, personal = true) {
  return express(
    c,
    text,
    { emotion: "Calme", previous: [], index: 0, trusted: false },
    personal,
  ).answer;
}
export function reaction(c: Card, choice: Choice, advice: Choice | undefined) {
  const v = effective(c);
  const concern: Record<Choice["intent"], string> = {
    care: "Qui va les mettre à l’abri ?",
    study: "Je voudrais quand même vérifier les pièces.",
    private: "Moins il y aura de témoins, mieux ce sera.",
    broker: "Qu’est-ce qu’on y gagne ?",
    merchant: "Et la parole que nous avons donnée ?",
  };
  const agreement: Record<Choice["intent"], string> = {
    care: "On s’occupe des gens d’abord. Je m’en charge.",
    study: "Gardons les originaux. Une copie, ça se discute.",
    private: "Je garde le dossier sous clé.",
    broker: "Je prends contact avec l’intermédiaire.",
    merchant: "Très bien. Je préviens nos partenaires.",
  };
  if (!advice) return "";
  const agrees = advice.intent === choice.intent;
  const prefix = agrees
    ? ""
    : v.Loyauté >= 4
      ? "Je suivrai vos ordres."
      : v.Honneur >= 4
        ? "Je veux que mon objection figure au registre."
        : "J’ai un doute.";
  return express(
    c,
    agrees ? agreement[choice.intent] : prefix + " " + concern[advice.intent],
    {
      emotion: agrees ? "Joie" : "Désaccord",
      previous: [],
      index: 0,
      trusted: false,
      advice: true,
    },
  ).answer;
}
export const available = (
  b: Book,
  c: Card,
  trusted: boolean,
  question = "",
  conditions: string[] = [],
  last = "",
) => {
  const tokens = new Set(words(question));
  return paragraphs(b).filter((p) => {
    const mentioned = [p.title, ...(p.keywords || "").split(",")].some(
      (phrase) => {
        const required = words(phrase);
        return !!required.length && required.every((w) => tokens.has(w));
      },
    );
    const interest = p.known.find((k) => k.who === c.id)?.interest;
    if (
      ["Non concerné", "Indifférent"].includes(interest || "") &&
      !mentioned &&
      !(
        last === p.id &&
        /source|preuve|precise|pourquoi|detail/.test(normalize(question))
      )
    )
      return false;
    return canTell(p, c.id, trusted, mentioned, conditions);
  });
};
export function reply(
  book: Book,
  c: Card,
  s: Scene | undefined,
  text: string,
  last?: string,
  trusted = false,
  turn?: Turn,
  conditions: string[] = [],
) {
  const input = normalize(text),
    keys = new Set(words(text)),
    v = effective(c),
    profile = c.identity;
  const match = (line: string) => words(line).filter((w) => keys.has(w)).length;
  const topics = available(book, c, trusted, text, conditions, last);
  const known = (p: Paragraph) => p.known.find((x) => x.who === c.id)!;
  topics.sort(
    (a, b) =>
      interests.indexOf(known(b).interest || "Normal") -
      interests.indexOf(known(a).interest || "Normal"),
  );
  const rank = (p: Paragraph) =>
    match(p.keywords || "") * 4 +
    match(p.title) * 3 +
    match(spokenFact(p, c.id));
  const first = topics.slice().sort((a, b) => rank(b) - rank(a))[0];
  const previous = topics.find((x) => x.id === last);
  function answer(
    line: string,
    reason: string,
    fact?: Paragraph,
    personal = true,
  ) {
    return {
      ...express(
        c,
        line,
        {
          ...(turn || {
            previous: [],
            index: 0,
            trusted,
            emotion: mood(text, c),
          }),
          source: src,
          advice: reason.includes("Conseil"),
        },
        personal && reason !== "Réplique écrite",
      ),
      memory: fact?.id || "",
      reason,
    };
  }
  const src =
    /\b(source|preuve|preuves|origine|confirme|qui t a dit|qui vous a dit|d ou tiens|comment le sais|comment sais|comment tu sais|fiable|certain)\b/.test(
      input,
    );
  const follow =
    /\b(precise|precision|ensuite|rappelle|repete|et alors|plus|continue|pourquoi|detail|details)\b/.test(
      input,
    );
  const topic =
    first && rank(first) > 0 ? first : src || follow ? previous : undefined;
  if (src && topic) {
    const a = known(topic);
    return answer(
      cite(a)
        ? "Ma source pour ça, c’est " + cite(a) + "."
        : "Je n’ai aucune source à citer pour ça.",
      a.level,
      topic,
    );
  }
  const script = c.answers.find(
    (a) =>
      match(a.keys) > 0 &&
      (!a.fact || topics.some((p) => p.id === a.fact)) &&
      canSpeak(book, { ...a, speaker: c.id }, trusted) &&
      a.line.trim(),
  );
  if (script)
    return answer(
      script.line,
      "Réplique écrite",
      topics.find((p) => p.id === script.fact),
      false,
    );
  if (
    /\b(conseil|conseilles|conseille|choisir|choix|ferais|recommandes|recommande)\b/.test(
      input,
    )
  ) {
    const option = s && recommend(c, s, [], 0);
    return answer(
      !s
        ? "Sur quelle scène ? La sélection se fait au-dessus de notre échange."
        : option
          ? "Je choisirais « " + option.label + " »."
          : "Je ne vois aucune option accessible dans ce dossier.",
      "Conseil sur les choix libres",
    );
  }
  if (affection(input)) {
    const tu = profile.pronoun === "Tutoiement";
    const lines: Record<Identity["temperament"], string> = {
      Yandere: tu
        ? "Vraiment ? Tu dis ça aux autres aussi ?"
        : "Vraiment ? Vous ne dites pas ça aux autres, j’espère…",
      Tsundere: "Ça ne change rien au programme de la journée… Enfin, merci.",
      Strict: "Merci. Je préfère que cela reste entre nous.",
      Sage: "C’est précieux, de savoir qu’on compte pour quelqu’un.",
      "Ami d’enfance":
        "Après toutes ces années, ça me fait toujours plaisir de l’entendre.",
      Neutre:
        profile.style === "Majordome"
          ? "Oh… J’en ai oublié le thé."
          : "Je ne m’y attendais pas… Ça me touche.",
    };
    const line = lines[profile.temperament];
    return answer(
      turn?.previous.at(-1)?.includes(line)
        ? "Je crois que je vais rougir."
        : line,
      "Affection",
      undefined,
      false,
    );
  }
  if (/\bje (ne )?(t|vous) aime (pas|plus)\b/.test(input))
    return answer(
      "Je comprends. Je vais prendre un peu de recul.",
      "Rejet",
      undefined,
      false,
    );
  if (
    /\b(aime|aimes|adores|detestes|preferes|preferences|gouts|plait)\b/.test(
      input,
    )
  ) {
    const prefs = [
      profile.likes.trim() && "J’aime " + profile.likes.trim() + ".",
      profile.dislikes.trim() &&
        "Je n’aime pas " + profile.dislikes.trim() + ".",
    ]
      .filter(Boolean)
      .join(" ");
    return answer(
      profile.tastes && prefs ? prefs : "Je garde mes goûts pour moi.",
      "Préférences",
      undefined,
      false,
    );
  }
  if (
    /\b(qui es tu|qui etes vous|presente toi|ton nom|votre nom|parle moi de toi)\b/.test(
      input,
    )
  ) {
    const role = c.fields.find(
      (f) => !f.hidden && normalize(f.name) === "role",
    )?.value;

    return answer(
      ["Je suis " + c.name + ".", role && role + "."].filter(Boolean).join(" "),
      "Présentation",
      undefined,
      false,
    );
  }
  if (/\b(bonjour|salut|bonsoir|coucou)\b/.test(input) && !topic)
    return answer(
      turn
        ? profile.familiarity >= 60
          ? "Salut !"
          : profile.pronoun === "Tutoiement"
            ? "Je t’écoute."
            : "Je vous écoute."
        : c.voice || "Bonjour, je suis " + c.name + ".",
      "Salutation",
      undefined,
      false,
    );
  const rumours =
    /\b(rumeur|rumeurs|soupcon|soupcons|soupconnes|bruit de couloir)\b/.test(
      input,
    );
  const kind = /soupcon/.test(input) ? "Soupçonne" : "Rumeur";
  const pool = rumours ? topics.filter((p) => known(p).level === kind) : topics;
  const general =
    /^(qu est ce que (tu sais|vous savez)|tu sais quoi|que (sais tu|savez vous|connais tu|connaissez vous)|dis moi tout|raconte moi|parle moi|quoi de neuf|que peux tu me dire|qu as tu appris|que sais tu d autre|autre chose|et sinon)$/.test(
      input,
    );
  const askMore = /\b(autre|sinon)\b/.test(input);
  const p =
    topic && pool.includes(topic)
      ? topic
      : askMore && pool.length
        ? pool[(pool.findIndex((v) => v.id === last) + 1) % pool.length]
        : general || rumours
          ? pool[0]
          : undefined;
  if (p) {
    const a = known(p);
    const prefix =
      (turn && turn.index > 0) ||
      a.stance === "Ment" ||
      a.level === "Rumeur" ||
      a.level === "Soupçonne"
        ? ""
        : v.Méfiance >= 4
          ? "Entre nous, uniquement. "
          : v.Honneur >= 4
            ? "Je m’en tiens au dossier. "
            : v.Sensibilité >= 4
              ? "Les gens passent avant tout. "
              : "";
    if (follow && previous === p && !rank(p) && cite(a))
      return answer(
        "Je tiens ça de " + cite(a) + ". " + spokenFact(p, c.id),
        a.level,
        p,
      );
    return answer(
      prefix + spokenFact(p, c.id),
      a.level + (cite(a) ? " · " + cite(a) : ""),
      p,
    );
  }
  if (/\b(merci|a bientot|au revoir)\b/.test(input))
    return answer("À bientôt.", "Conversation", undefined, false);
  const personal = profile.publicNotes.find(
    (k) =>
      match(k + " " + (profile.background[k] || "")) > 0 &&
      profile.background[k]?.trim(),
  );
  if (personal) return answer(profile.background[personal]!, personal);
  const memory = profile.memories.find(
    (m) =>
      (m.share === "Public" || (trusted && m.share === "Confident")) &&
      (match(m.text) > 0 || /souven|rappelle/.test(input)),
  );
  if (memory) return answer(memory.text, "Souvenir · " + memory.emotion);
  if (
    turn?.index &&
    turn.previous.length &&
    v.Humour === 5 &&
    turn.emotion === "Calme"
  )
    return answer(
      "Ma boule de cristal est en réparation. Une autre piste ?",
      "Aucune réponse communicable",
      undefined,
      false,
    );
  const familiar = profile.pronoun === "Tutoiement";
  return answer(
    profile.temperament === "Sage"
      ? rumours
        ? "Donnons-nous le temps de vérifier les faits. Je n’ai rien de solide pour l’instant."
        : "Il y a encore trop d’inconnues pour que je me prononce."
      : v.Méfiance >= 4
        ? "Je préfère garder le silence."
        : v.Pragmatisme >= 4
          ? "Il me faut un autre indice pour " +
            (familiar ? "te" : "vous") +
            " répondre."
          : "Je n’ai rien de fiable à " +
            (familiar ? "te" : "vous") +
            " dire là-dessus.",
    "Aucune réponse communicable",
    undefined,
    false,
  );
}
