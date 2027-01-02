import { dayAt, event, slots, type Incident, type World } from "./worldModel";
import {
  age,
  childrenOf,
  citizen,
  living,
  personName,
  rule,
  snapshot,
  valid,
  type State,
} from "./society";
import { free, ledger, ancestors } from "./lineage";
import {
  clause,
  echo,
  type Clause,
  type Echo,
  type NameAction,
  type Tradition,
} from "./heritageModel";
import { memory, recordOf, type Trail } from "./familyMemory";
import {
  kinHouse,
  ledgerOfLife,
  person,
  storyOf,
  yearLength,
} from "./incarnation";
export { recordOf, traces } from "./familyMemory";

export const quayChildren = ["sila", "teo", "ninon"];
type Option = {
  label: string;
  account: string;
  tradition: Tradition;
  medium: Echo["medium"];
  sign: number;
  family: number;
  local: number;
  institution: number;
  money?: number;
};
export const openings: {
  name: string;
  title: string;
  hook: string;
  proof: string;
  options: Option[];
}[] = [
  {
    name: "Iris",
    title: "Le serment de la couronne",
    hook: "Soren a perdu son cheval. La grille va tomber. Osric vous a ordonné de tenir la porte fermée, même pour votre frère. Le capitaine attend votre signe.",
    proof: "Le registre de garde porte les deux ordres.",
    options: [
      {
        label: "Relever la grille",
        account: "Iris a désobéi pour sauver Soren. Il lui doit la vie.",
        tradition: "Honneur",
        medium: "Archives",
        sign: 1,
        family: 9,
        local: 6,
        institution: -7,
      },
      {
        label: "Tenir mon poste",
        account:
          "Iris a laissé Soren franchir seul les douves. Il a survécu et juré de le faire payer.",
        tradition: "Armée",
        medium: "Tradition orale",
        sign: -1,
        family: -9,
        local: -4,
        institution: 12,
      },
      {
        label: "Faire ouvrir le souterrain",
        account:
          "Un passeur a conduit Soren en sécurité. En échange, Iris lui a confié le sceau du palais.",
        tradition: "Clandestinité",
        medium: "Objet",
        sign: -1,
        family: 5,
        local: 2,
        institution: -5,
      },
    ],
  },
  {
    name: "Noé",
    title: "Le crime de nos pères",
    hook: "Sous la doublure du manteau de votre mère, deux dépositions portent la même signature. L’une accuse Lyra. L’autre prouve qu’elle était absente. Le greffier vous offre une bourse.",
    proof: "Une empreinte de cire brisée en deux.",
    options: [
      {
        label: "Montrer les dépositions",
        account:
          "Noé a lavé le nom de Lyra en publiant les deux actes. Les greffiers ont perdu leur charge.",
        tradition: "Études",
        medium: "Archives",
        sign: 1,
        family: 9,
        local: 8,
        institution: -6,
      },
      {
        label: "Brûler la preuve",
        account:
          "Noé a brûlé la déposition qui innocentait sa mère. Une apprentie l’a vu faire.",
        tradition: "Méfiance",
        medium: "Tradition orale",
        sign: -1,
        family: -8,
        local: -4,
        institution: 5,
      },
      {
        label: "Faire chanter le greffier",
        account: "Noé a exigé le prix du silence. Le greffier a gardé le reçu.",
        tradition: "Clandestinité",
        medium: "Secret",
        sign: -1,
        family: -5,
        local: 0,
        institution: -4,
        money: 12,
      },
      {
        label: "Négocier le retour de Lyra",
        account:
          "Noé a obtenu la réhabilitation de Lyra en échange du silence de sa lignée.",
        tradition: "Commerce",
        medium: "Tradition familiale",
        sign: 1,
        family: 6,
        local: -3,
        institution: 4,
      },
    ],
  },
  {
    name: "Alix",
    title: "La dette des quais",
    hook: "Le grenier du port brûle. Sila tient Téo par le poignet. Ninon se cache derrière un tonneau. Un contremaître propose de les prendre tous les trois au travail dès ce soir.",
    proof: "Trois encoches dans une plaque de cuivre.",
    options: [
      {
        label: "Ouvrir mon refuge",
        account:
          "Alix a pris Sila, Téo et Ninon sous son aile. Les quais leur ont offert un toit.",
        tradition: "Solidarité",
        medium: "Tradition orale",
        sign: 1,
        family: 8,
        local: 12,
        institution: 1,
      },
      {
        label: "Les confier au contremaître",
        account:
          "Alix a reçu le prix du travail des trois enfants. Sila a retenu son nom.",
        tradition: "Commerce",
        medium: "Objet",
        sign: -1,
        family: -7,
        local: -13,
        institution: 3,
        money: 9,
      },
      {
        label: "Demander les trois adoptions",
        account:
          "Alix a demandé à accueillir les trois enfants dans sa famille. Chaque adoption sera examinée séparément.",
        tradition: "Médecine",
        medium: "Tradition familiale",
        sign: 1,
        family: 12,
        local: 7,
        institution: 3,
      },
      {
        label: "Quitter les quais",
        account:
          "Alix a laissé les trois enfants se débrouiller. Sur les quais, on se souvient de la porte close.",
        tradition: "Méfiance",
        medium: "Légende",
        sign: -1,
        family: -3,
        local: -6,
        institution: 0,
      },
    ],
  },
];

export function reputation(w: World, id: string) {
  return { ...recordOf(w, id), personal: storyOf(w, id).reputation };
}
function canWrite(w: World, s: State) {
  if (
    !w.play ||
    !w.heritage ||
    w.pending ||
    w.tick >= slots(w) ||
    (w.tick === 0 && w.heritage.story !== undefined)
  )
    return;
  const p = person(w, s),
    h = kinHouse(s, p.who);
  if (
    h &&
    free(w, s, p.who) &&
    !w.plots.protected.includes(p.who) &&
    storyOf(w, p.who).until <= w.tick
  )
    return { p, h };
}
function seed(
  w: World,
  who: string,
  home: string,
  title: string,
  what: string,
  data: Partial<Echo>,
) {
  const id = crypto.randomUUID();
  return event.parse({
    id,
    actor: who,
    act: title,
    what,
    at: dayAt(w),
    tick: w.tick,
    target: "",
    place: "",
    why: "Acte fondateur",
    kind: "Transmission",
    result: "Réussite",
    major: true,
    private: true,
    score: 0,
    echo: {
      origin: id,
      stage: "Fondation",
      generation: 0,
      holder: who,
      home,
      medium: "Archives",
      tradition: "Honneur",
      years: 0,
      depth: 2,
      condition: "Délai",
      title,
      account: what,
      ...data,
    },
  });
}
function opening(w: World, i: number) {
  const index = w.heritage!.story!,
    theme = openings[index],
    o = theme.options[i],
    who = w.play!.founder;
  const involved = [["soren"], ["lyra"], quayChildren][index];
  const positive =
    index === 1
      ? i === 0 || i === 3
      : index === 2
        ? i === 0 || i === 2
        : i !== 1;
  return seed(w, who, w.play!.home, theme.title, o.account, {
    choice: i,
    family: o.family,
    local: o.local,
    institution: o.institution,
    sign: o.sign,
    medium: o.medium,
    tradition: o.tradition,
    money: o.money,
    years: 35,
    depth: index === 1 ? 3 : 2,
    other: ["maison-du-phare", "maison-silas", "quais"][index],
    evidence: theme.proof,
    witnesses: [who, ...involved],
    benefit: positive ? involved : [],
    victims: positive ? [] : involved,
    subject: involved[0],
  });
}
export function prepareLegacy(w: World, input: Clause) {
  const s = snapshot(w),
    owner = canWrite(w, s),
    parsed = clause.safeParse(input);
  if (!owner || !parsed.success) return false;
  const { p, h } = owner,
    c = parsed.data;
  if (
    c.recipient &&
    (!free(w, s, c.recipient) ||
      c.recipient === p.who ||
      w.plots.protected.includes(c.recipient))
  )
    return false;
  const funded = c.kind === "Legs conditionnel";
  if (funded && (p.wealth < 5 || age(w, p) < rule(w, p).adult)) return false;
  const tradition: Tradition = funded
    ? "Commerce"
    : c.kind === "Confession"
      ? "Méfiance"
      : c.kind === "Secret de famille"
        ? "Clandestinité"
        : c.kind === "Mission"
          ? "Études"
          : c.kind === "Funérailles"
            ? "Solidarité"
            : "Honneur";
  const medium =
    c.kind === "Objet de famille"
      ? "Objet"
      : c.kind === "Secret de famille"
        ? "Secret"
        : c.medium;
  w.pending = seed(
    w,
    p.who,
    h.id,
    c.kind,
    "Je dépose mes volontés sous scellés.",
    {
      clause: { ...c, medium },
      title: c.kind,
      medium,
      tradition,
      condition: c.condition,
      depth: c.depth,
      years: c.years,
      account: "Un pli reste à ouvrir.",
      money: funded ? -5 : 0,
      witnesses: [p.who],
      benefit: c.recipient ? [c.recipient] : [],
    },
  );
  return true;
}
export const deeds = [
  "Sauver une vie",
  "Épargner un ennemi",
  "Trahir un allié",
  "Financer un artisan",
  "Fonder une école",
] as const;
type Deed = (typeof deeds)[number];
const projects: Record<Deed, [Tradition, Echo["medium"], string]> = {
  "Sauver une vie": ["Solidarité", "Tradition orale", "a sauvé la vie de"],
  "Épargner un ennemi": ["Honneur", "Tradition orale", "a accordé sa grâce à"],
  "Trahir un allié": ["Méfiance", "Archives", "a trahi la confiance de"],
  "Financer un artisan": ["Commerce", "Objet", "a financé l’atelier de"],
  "Fonder une école": ["Études", "Archives", "a fondé une école pour"],
};
export function price(act: Deed) {
  return act === "Fonder une école" ? 8 : act === "Financer un artisan" ? 5 : 0;
}
export function found(w: World, act: Deed, target: string, evidence: string) {
  const s = snapshot(w),
    owner = canWrite(w, s),
    q = citizen(s, target);
  if (
    !owner ||
    !q ||
    !deeds.includes(act) ||
    target === owner.p.who ||
    !free(w, s, target) ||
    w.plots.protected.includes(target) ||
    !free(w, s, owner.p.who, true)
  )
    return false;
  const { p, h } = owner,
    fee = price(act);
  if (p.wealth < fee) return false;
  const [tradition, medium, text] = projects[act],
    sign = act === "Trahir un allié" ? -1 : 1;
  w.pending = seed(
    w,
    p.who,
    h.id,
    act,
    p.name + " " + text + " " + q.name + ".",
    {
      tradition,
      medium,
      sign,
      money: -fee,
      subject: target,
      other: kinHouse(s, target)?.id,
      evidence: evidence.trim().slice(0, 250) || undefined,
      witnesses: [p.who, target],
      benefit: sign === 1 ? [target] : [],
      victims: sign === -1 ? [target] : [],
      family: 4 * sign,
      local: 6 * sign,
      institution: 3 * sign,
      esteem: 3 * sign,
    },
  );
  w.pending.target = target;
  return true;
}
export function changeName(w: World, action: NameAction, value = "") {
  const s = snapshot(w),
    owner = canWrite(w, s);
  if (!owner || !free(w, s, owner.p.who, true)) return false;
  const { p, h } = owner;
  let name = value.trim().slice(0, 90);
  if (action === "Prendre le nom du conjoint") {
    if (!p.partner) return false;
    name = recordOf(w, p.partner).name || kinHouse(s, p.partner)?.name || "";
  } else if (action === "Renier mon nom") name = "Sans maison revendiquée";
  else if (action === "Revendiquer un ancêtre") {
    if (value === p.who || !ancestors(s, p.who).has(value)) return false;
    name = "Lignée de " + personName(s, value);
  } else if (
    action === "Réhabiliter ma famille" ||
    action === "Révéler un crime"
  )
    name = h.name;
  if (
    !name ||
    (action === "Fonder une branche" && s.houses.some((h) => h.name === name))
  )
    return false;
  const fraud = action === "Usurper un nom",
    cut = action === "Renier mon nom" || action === "Révéler un crime";
  const renamed = name.slice(0, 90);
  w.pending = seed(w, p.who, h.id, action, action + " · " + renamed, {
    name: renamed,
    medium: fraud ? "Secret" : "Archives",
    tradition: fraud ? "Clandestinité" : "Honneur",
    sign: fraud ? -1 : 1,
    depth: fraud ? 2 : 1,
    years: fraud ? 40 : 0,
    family: cut ? -10 : 6,
    local: cut ? 8 : 2,
    institution: fraud ? 5 : cut ? -4 : 3,
    witnesses: [p.who],
  });
  return true;
}

// A personal note is never copied into the account available to descendants.
const seeds: Record<string, [Tradition, Echo["medium"], number, string]> = {
  "Prendre sous son aile": [
    "Solidarité",
    "Tradition orale",
    1,
    "Une protection sur les quais",
  ],
  Former: ["Études", "Tradition familiale", 1, "L’enseignement du mentor"],
  "Faire un don": ["Commerce", "Objet", 1, "Les cinq pièces de la famille"],
  "Confier un secret": ["Clandestinité", "Secret", -1, "Le pacte du silence"],
  Déserter: ["Armée", "Archives", -1, "Le poste abandonné"],
  Commander: ["Armée", "Archives", 1, "La patrouille"],
  Défier: ["Méfiance", "Tradition orale", -1, "Le défi"],
  Dissimuler: ["Clandestinité", "Secret", -1, "La piste effacée"],
  Investir: ["Commerce", "Archives", 1, "La première mise"],
  "Présenter ses excuses": ["Honneur", "Tradition orale", 1, "La main tendue"],
  Dénoncer: ["Méfiance", "Archives", -1, "La dénonciation"],
  Protéger: ["Honneur", "Archives", 1, "La vie épargnée"],
  "Changer de camp": ["Méfiance", "Légende", -1, "Le serment rompu"],
  "Financer en secret": [
    "Clandestinité",
    "Secret",
    -1,
    "Le financement occulte",
  ],
  Adoption: ["Solidarité", "Archives", 1, "La famille choisie"],
  Union: ["Honneur", "Archives", 1, "L’union des maisons"],
};
export function rememberAct(w: World, s: State, e: Incident) {
  if (!w.heritage || e.echo || !valid(e)) return;
  const who = ledgerOfLife(w).active;
  const act =
    e.lived?.verb ??
    (e.court?.speaker === who
      ? e.court.move
      : e.dyn?.who === who
        ? e.dyn.kind
        : undefined);
  if (
    !act ||
    !Object.hasOwn(seeds, act) ||
    e.dyn?.form === "Secrète" ||
    (e.lived?.bond && e.lived.bond < 0 && act !== "Défier")
  )
    return;
  const index = memory(w);
  if (e.lived?.auto && (!e.major || index.routine.has(who))) return;
  if (!e.lived && !e.approved) return;
  const home = kinHouse(s, who);
  if (!home) return;
  const [tradition, medium, sign, title] = seeds[act];
  const to = e.lived ? e.target : e.court?.candidate || e.dyn?.to;
  const involved = to && citizen(s, to) ? [to] : [];
  const account =
    personName(s, who) +
    " · " +
    act +
    (involved.length ? " · " + personName(s, to!) : "");
  e.echo = echo.parse({
    origin: e.id,
    stage: "Fondation",
    holder: who,
    home: home.id,
    generation: 0,
    title,
    account,
    sign,
    medium,
    tradition,
    condition: "Délai",
    years: 15,
    depth: act === "Former" ? 1 : 2,
    other: to ? kinHouse(s, to)?.id : undefined,
    subject: involved[0],
    witnesses: [who, ...involved],
    benefit: sign > 0 ? involved : [],
    victims: sign < 0 ? involved : [],
    evidence:
      medium === "Objet"
        ? "La pièce de la première bourse"
        : medium === "Archives"
          ? "Inscription dans le registre familial"
          : undefined,
    family: 3 * sign,
    local: 2 * sign,
    institution: tradition === "Armée" ? 6 * sign : sign,
  });
}

function nextHolder(w: World, s: State, t: Trail) {
  const a = t.last.echo,
    first = t.root.echo,
    visited = new Set(t.steps.map((e) => e.echo.holder));
  const accessible = (id: string) =>
    !visited.has(id) &&
    free(w, s, id) &&
    !w.plots.protected.includes(id) &&
    !ledger(s).sealed.has(id);
  if (!a.generation && first.clause?.recipient)
    return accessible(first.clause.recipient)
      ? first.clause.recipient
      : undefined;
  const active = ledgerOfLife(w).active;
  const heirs = childrenOf(s, a.holder).filter((p) => accessible(p.who));
  const priority = (id: string) => (id === active ? 1000 : 0);
  heirs.sort(
    (x, y) => priority(y.who) - priority(x.who) + age(w, y) - age(w, x),
  );
  if (heirs.length) return heirs[0].who;
  // A grandchild can represent a deceased parent. A mentor never conveys a title.
  for (const child of childrenOf(s, a.holder)) {
    if (living(child)) continue;
    const grand = childrenOf(s, child.who).find((p) => accessible(p.who));
    if (grand) return grand.who;
  }
  if (first.clause || a.medium === "Secret") return;
  return [...(memory(w).mentored.get(a.holder) ?? [])].find(accessible);
}
function signal(w: World, s: State, t: Trail) {
  const a = t.last.echo,
    p = citizen(s, a.holder);
  if (
    !p ||
    a.generation < a.depth ||
    w.tick - t.root.tick < a.years * yearLength(w)
  )
    return;
  const h = kinHouse(s, p.who);
  switch (a.condition) {
    case "Délai":
      return true;
    case "Couronne":
      return h?.leader === p.who;
    case "Majorité":
      return age(w, p) >= rule(w, p).adult;
    case "Mariage":
      return !!p.partner;
    case "Ruine":
      return p.wealth < 2;
    default: {
      const id = ["Naissance", "Rencontre", "Enquête"].includes(a.condition)
        ? p.who
        : a.condition === "Extinction"
          ? t.root.echo.home
          : h?.id;
      const e = memory(w).signals.get(id + "/" + a.condition);
      if (e && e.tick >= t.last.tick) return e;
    }
  }
}
const answers = [
  "Honorer l’héritage",
  "Rompre la tradition",
  "Rendre les faits publics",
];
export function answersFor(w: World) {
  if (w.pending?.echo?.stage === "Réponse") return answers;
  const i = w.heritage?.story;
  return i !== undefined && w.pending?.act === openings[i].title
    ? openings[i].options.map((x) => x.label)
    : [];
}
const gifts: Record<Tradition, string> = {
  Honneur: "La maison vous reconnaît pour garant de sa parole.",
  Médecine: "Les soignants vous ouvrent leur école.",
  Solidarité: "Les familles du port vous viennent en aide.",
  Études: "Une place vous attend dans les écoles de la ville.",
  Commerce: "La guilde vous avance de quoi rouvrir l’atelier.",
  Armée: "Les officiers vous recommandent au conseil.",
  Clandestinité: "Un contact vous remet une bourse discrète.",
  Méfiance: "Vous apprenez à vérifier les témoignages.",
};
function settle(t: Trail, e: Incident, i: number) {
  const r = t.root.echo,
    c = r.clause,
    a = e.echo!,
    taking = i === 0,
    reveal = i === 2;
  const debt = r.sign < 0;
  const legacy = c?.kind === "Legs conditionnel" && taking ? 5 : 0;
  const account = c
    ? c.text
    : r.medium === "Secret"
      ? r.account
      : t.last.echo.account;
  e.private = !reveal;
  const story = openings.findIndex((x) => x.title === r.title);
  const offer =
    story === 0
      ? [
          "Un capitaine vous remet le registre de garde. « Soren a fait promettre aux siens de vous ouvrir nos portes. Votre escorte vous attend. »",
          "Le conseil lit le serment de Soren. On vous retire le commandement de la garde.",
          "La guilde des passeurs a conservé le sceau. Elle exige le libre passage en échange de son silence.",
        ]
      : story === 1
        ? [
            "La copie de Lyra a fait jurisprudence. Les greffiers vous offrent un siège au tribunal.",
            "L’apprentie avait recopié le document avant le feu. Ses héritiers réclament justice.",
            "La famille du greffier produit le reçu. On vous chasse de la chancellerie.",
            "Les deux familles renouvellent le pacte. Vous retrouvez une place au conseil.",
          ]
        : story === 2
          ? [
              "Trois encoches brillent sur la plaque. « Sila avait dit de ne jamais laisser l’un des vôtres dehors. » Les quais paient votre passage.",
              "Les ouvriers reconnaissent votre nom dans le registre du contremaître et refusent de décharger vos bateaux.",
              "Les enfants du port ont fondé une école de soins. Une place y attend les vôtres.",
              "Une chanson des quais vous précède. À chaque porte, on vous répond par le dernier couplet.",
            ]
          : undefined;
  const pact = offer?.[r.choice ?? 0];
  const outcome = taking
    ? (pact ??
      (debt
        ? "Vous assumez la faute et perdez des appuis."
        : gifts[r.tradition]))
    : reveal
      ? "Les archives sont ouvertes. Le quartier vous soutient, la famille se divise."
      : "Vous renoncez à la tradition. La maison retire son soutien.";
  const publicTruth = reveal && (r.evidence || r.medium === "Archives");
  e.what =
    answers[i] + " · " + (publicTruth ? r.account : account) + " " + outcome;
  if (c) e.what = answers[i] + " · « " + c.text + " » " + outcome;
  e.act = r.title + " · " + answers[i];
  e.echo = echo.parse({
    ...a,
    choice: i,
    other: r.other,
    account: e.what.slice(0, 1800),
    money:
      legacy +
      (taking && !c && !debt ? (r.tradition === "Commerce" ? 10 : 6) : 0),
    family: taking ? 7 : -7,
    local: reveal ? 10 : taking ? 3 * r.sign : -1,
    institution: taking ? 8 * r.sign : reveal ? 2 : -2,
    esteem: taking ? 6 * r.sign : reveal ? 5 : -2,
    influence: taking ? 7 * r.sign : reveal ? 3 : -3,
    skill: taking ? 4 : 0,
  });
  return e;
}
export function selectAnswer(w: World, i: number) {
  const e = w.pending;
  if (!e?.echo || !answersFor(w)[i]) return false;
  if (e.echo.stage === "Réponse") {
    const t = memory(w).roots.get(e.echo.origin);
    if (!t || t.closed) return false;
    settle(t, e, i);
  } else w.pending = opening(w, i);
  return true;
}
function retell(r: Echo, a: Echo, n: number) {
  if (r.clause) return "Un pli scellé attend son destinataire.";
  if (a.medium === "Secret")
    return "Un secret de la famille reste sous scellés.";
  if (a.medium === "Légende" || (a.medium === "Tradition orale" && n >= 2)) {
    if (r.title === openings[2].title && r.sign > 0)
      return n < 3
        ? "Alix aurait sauvé tous les enfants du port."
        : "On raconte que la mer elle-même a reculé devant Alix.";
    if (r.title === openings[0].title)
      return r.sign > 0
        ? "Iris aurait tenu seule les portes de Dûr contre une armée."
        : "Iris aurait condamné les soldats des deux rives.";
    return "On dit que le destin de la ville a basculé ce jour-là. " + r.title;
  }
  return r.account;
}
export function familyTurn(w: World, s: State) {
  const setup = w.heritage;
  if (!w.play || !setup || w.pending || w.tick >= slots(w)) return;
  if (setup.story !== undefined && w.tick === 0) return opening(w, 0);
  const index = memory(w);
  for (const t of index.open) {
    const { root, last } = t,
      a = last.echo,
      r = root.echo,
      holder = citizen(s, a.holder);
    if (!holder) continue;
    const gone = !living(holder);
    if (
      !gone &&
      (!a.generation ||
        !free(w, s, holder.who) ||
        w.plots.protected.includes(holder.who))
    )
      continue;
    const trigger = gone ? undefined : signal(w, s, t);
    if (!gone && !trigger) continue;
    const next = gone ? nextHolder(w, s, t) : a.holder;
    const generation = a.generation + Number(gone);
    const worn =
      gone &&
      generation >= 3 &&
      (generation * 31 + root.tick + w.seed) % 100 <
        (a.medium === "Objet"
          ? 12
          : a.medium === "Archives"
            ? 5
            : a.medium === "Tradition orale"
              ? 25
              : 9);
    const lost = gone && (!next || worn);
    const id = lost ? a.holder : next!;
    const home = kinHouse(s, id)?.id ?? a.home;
    const stage = lost ? "Perte" : gone ? "Transmission" : "Réponse";
    const why = lost
      ? worn
        ? "La dernière trace a disparu."
        : "Aucun dépositaire admissible."
      : gone
        ? childrenOf(s, a.holder).some((p) => p.who === id)
          ? "Succession familiale"
          : r.clause?.recipient === id
            ? "Destinataire désigné"
            : ancestors(s, id).has(a.holder)
              ? "Représentation familiale"
              : "Transmission par le mentor"
        : a.condition;
    const account = lost ? why : retell(r, a, generation);
    const source = typeof trigger === "object" ? trigger.id : undefined;
    const inheritedName =
      gone &&
      !lost &&
      r.name &&
      r.title !== "Renier mon nom" &&
      !recordOf(w, id).name
        ? r.name
        : undefined;
    const title = a.medium === "Secret" && gone ? "Secret de famille" : r.title;
    const eventRow = event.parse({
      id: crypto.randomUUID(),
      tick: w.tick,
      at: dayAt(w),
      actor: id,
      target: "",
      place: "",
      kind: "Transmission",
      act: stage + " · " + title,
      what: account,
      why,
      score: 0,
      major: !gone,
      result: "Réussite",
      private: true,
      parent: last.id,
      causes: [last.id, ...(source ? [source] : [])],
      echo: {
        origin: root.id,
        stage,
        generation: lost ? a.generation : generation,
        holder: id,
        home,
        title,
        condition: r.condition,
        depth: r.depth,
        years: r.years,
        source,
        tradition: r.tradition,
        sign: r.sign,
        medium:
          a.medium === "Tradition orale" && generation >= 3
            ? "Légende"
            : a.medium,
        account,
        name: inheritedName,
        family: gone && !lost && !r.clause ? 3 * r.sign : 0,
      },
    });
    if (gone) return eventRow;
    const choice =
      r.sign < 0 && holder.honor >= 4
        ? 2
        : holder.ambition >= 5 && holder.honor <= 2
          ? 1
          : 0;
    return settle(t, eventRow, choice);
  }
}
export function viewpoint(w: World, id: string, author: boolean) {
  const m = memory(w);
  return [...m.roots.values()].flatMap((t) => {
    const own = t.steps.filter(
      (e) =>
        (e.echo.holder === id || (!e.private && e.echo.stage === "Réponse")) &&
        valid(e) &&
        e.echo.stage !== "Perte",
    );
    const steps = author ? t.steps : own;
    if (!steps.length) return [];
    const root = t.root.echo;
    const final = steps.at(-1)!;
    const rows = steps.map((e) => ({
      tick: e.tick,
      holder: e.echo.holder,
      generation: e.echo.generation,
      stage: valid(e) ? e.echo.stage : "Veto",
      account: !valid(e)
        ? "Décision refusée"
        : (e.echo.clause?.text ?? e.echo.account),
      medium: e.echo.medium,
      why: e.why,
      title: e.echo.title,
      effects: valid(e) ? impact(e.echo) : "",
      condition: e.echo.condition,
      opening: e.echo.clause
        ? e.echo.condition +
          " · dès G" +
          e.echo.depth +
          " · après " +
          e.echo.years +
          " an(s)"
        : undefined,
      recipient: e.echo.clause?.recipient,
    }));
    const links = author
      ? (m.links.get(root.origin) || []).map((e) => ({
          tick: e.tick,
          text: e.what,
          act: e.act,
        }))
      : [];
    return [
      {
        id: root.origin,
        title: author ? root.title : final.echo.title,
        steps: rows,
        links,
        closed: author ? t.closed : final.echo.stage === "Réponse",
        facts: author
          ? {
              witnesses: root.witnesses,
              benefit: root.benefit,
              victims: root.victims,
              evidence: root.evidence,
              truth: root.clause?.text ?? root.account,
            }
          : undefined,
      },
    ];
  });
}
export function impact(a: Echo) {
  return Object.entries({
    Famille: a.family,
    Quartier: a.local,
    Institutions: a.institution,
    Fortune: a.money,
    Influence: a.influence,
    Compétence: a.skill,
    Réputation: a.esteem,
  })
    .filter(([, v]) => v)
    .map(([k, v]) => k + " " + (v > 0 ? "+" : "") + v)
    .join(" · ");
}
