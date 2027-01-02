import type { World, Incident } from "./worldModel";
import type { Life, House, Member } from "./societyModel";
import {
  age,
  rule,
  citizen,
  roster,
  living,
  valid,
  elapsedYears,
  trait,
  type State,
} from "./society";
import { imprints, received, activeAt, type Mark } from "./scarMemory";
import { type Scar, legacyKinds } from "./scarModel";
import { peaceMovements, politicalReview } from "./movements";
import { tuning } from "./horizonModel";

import { lot, available } from "./scarRules";
function role(w: World, h: House, m: Member, p: Life) {
  if (age(w, p) < rule(w, p).adult) return "Enfant";
  const job = (m.role + " " + h.name).toLowerCase();
  if (/dispensaire|infirm|soign|médec/.test(job)) return "Soignant";
  if (h.leader === p.who) return "Dirigeant";
  if (
    /espion|informateur|agent secret/.test(job) ||
    h.type === "Organisation criminelle"
  )
    return "Agent";
  if (/marchand|négociant|commerce/.test(job) || h.type === "Entreprise")
    return "Marchand";
  if (
    /garde|soldat|douan|offici/.test(job) ||
    h.system === "Direction militaire"
  )
    return "Combattant";
  return "Civil";
}
const testimony = {
  Blessure: ["Blessure durable", "Je garde la marque des combats."],
  Disparition: ["Disparition", "J’ai dû effacer mes traces."],
  Captivité: ["Captivité", "J’ai perdu ma liberté pendant les combats."],
  Exil: ["Exil", "J’ai laissé ma maison derrière moi."],
  Promotion: ["Promotion", "On m’a confié la garde des entrepôts."],
  Ruine: ["Ruine", "Nos créanciers ont repris jusqu’à nos outils."],
  Fortune: ["Fortune de guerre", "Les pénuries m’ont rapporté une fortune."],
  Secours: ["Sauvetage", "J’ai soigné des gens des deux camps."],
  Engagement: ["Engagement", "J’ai dû choisir mon camp."],
  Séparation: ["Séparation familiale", "Les miens ont été dispersés."],
  Retour: ["Retour", "Je suis de retour parmi les miens."],
};
function witness(
  w: World,
  s: State,
  e: Incident,
  h: House,
  other: string,
  i: number,
  seen: Set<string>,
): Scar | undefined {
  const r = w.era!,
    opt = r.scars!,
    x = e.history!,
    year = x.year;
  const all = roster(s, h).filter(
    (m) => !seen.has(m.who) && available(w, s, citizen(s, m.who)!),
  );
  if (!all.length) return;
  const m = all[lot(w, 7 + i) % all.length],
    p = citizen(s, m.who)!;
  seen.add(p.who);
  const job = role(w, h, m, p),
    roll = lot(w, i + 51),
    armed = x.front === "Militaire",
    damage = tuning(r).damage;
  let status: keyof typeof testimony = "Engagement";
  if (job === "Soignant") status = "Secours";
  else if (job === "Enfant")
    status = opt.upheavals ? "Séparation" : "Engagement";
  else if (x.stage === "Campagne") {
    if (armed && opt.injuries && roll < damage * 0.56) status = "Blessure";
    else if (
      opt.disappearances &&
      w.society.generations &&
      roll > 100 - damage * 0.36 &&
      (armed || x.front === "Clandestine")
    )
      status = job === "Agent" ? "Disparition" : "Captivité";
    else if (opt.upheavals && (x.front === "Économique" || job === "Marchand"))
      status = roll < 45 ? "Fortune" : "Ruine";
    else if (opt.upheavals && x.front === "Familiale") status = "Séparation";
    else if (job === "Combattant" && armed) status = "Promotion";
    else if (opt.upheavals && x.displaced) status = "Exil";
  }
  const compassionate =
    job === "Soignant" ||
    p.honor + trait(h, "Solidarité") + m.loyalty >
      p.ambition + (lot(w, 25 + i) % 8) + 2;
  const [title, voice] = testimony[status];
  const conviction =
    job === "Soignant"
      ? "Je ne laisserai personne sans soins, même chez l’ennemi."
      : job === "Enfant"
        ? "Je veux garder les miens ensemble."
        : compassionate
          ? "Je défendrai les pourparlers, même face à mon conseil."
          : status === "Fortune"
            ? "Je protégerai nos intérêts avant tout."
            : "Je n’oublierai pas ce qu’ils ont fait aux nôtres.";
  const heritage =
    job === "Soignant"
      ? "Culturel"
      : status === "Ruine" || status === "Fortune"
        ? "Matériel"
        : job === "Agent"
          ? "Secret"
          : status === "Séparation"
            ? "Affectif"
            : !compassionate
              ? "Conflictuel"
              : legacyKinds[lot(w, i + 13) % legacyKinds.length];
  const kin =
    s.houses.find((g) => g.family && roster(s, g).some((k) => k.who === p.who))
      ?.id || p.who;
  return {
    kind: "Destin",
    year,
    root: x.war || e.id,
    source: e.id,
    house: h.id,
    other,
    role: job,
    who: p.who,
    kin,
    status,
    title,
    account:
      p.name +
      " · " +
      title.toLowerCase() +
      " pendant le conflit de " +
      h.name +
      ".",
    voice,
    conviction: opt.upheavals ? conviction : undefined,
    heritage: opt.upheavals ? heritage : undefined,
    family: opt.upheavals
      ? "Chez nous, on se souvient de " +
        p.name +
        " et de son choix. " +
        conviction
      : undefined,
    generation: 0,
    pressure: opt.upheavals ? (compassionate ? -2 : 2) : 0,
    honor: opt.upheavals ? (compassionate ? 1 : -1) : 0,
    ambition: opt.upheavals ? (compassionate ? -1 : 1) : 0,
    loyalty: opt.upheavals
      ? status === "Promotion" || status === "Fortune"
        ? 1
        : -1
      : 0,
    wealth:
      status === "Ruine"
        ? -p.wealth
        : status === "Fortune"
          ? 20
          : status === "Promotion"
            ? 3
            : 0,
  };
}
function bequest(
  w: World,
  s: State,
  h: House,
  p: Life,
  source: Mark,
  year: number,
): Scar | undefined {
  const m = source.t;
  if (
    !m.who ||
    !m.heritage ||
    !available(w, s, p) ||
    received(w, p.who, m.root) ||
    s.absent?.has(p.who)
  )
    return;
  const parent = citizen(s, m.who);
  if (!parent || !rule(w, p).inherit || age(w, p) < rule(w, p).adult) return;
  const loyalty = h.members.find((k) => k.who === p.who)?.loyalty ?? 3;
  const doubt = p.education.includes("rejet") ? 25 : 0;
  const score =
    lot(w, 24 + p.honor * 7 + p.ambition) +
    (3 - loyalty) * 5 +
    doubt +
    (3 - trait(h, "Cohésion")) * 4;
  const choice =
    score >= 95
      ? "Ignorer"
      : score >= 74
        ? "Contester"
        : score >= 55 && p.ambition >= p.honor
          ? "Détourner"
          : score >= 42 && m.pressure > 0 && p.honor >= 3
            ? "Réconcilier"
            : "Assumer";
  const generation = (m.generation ?? 0) + 1;
  const voice = {
    Ignorer: "Cette vieille histoire ne me concerne plus.",
    Contester: "Je refuse de reprendre aveuglément la cause des miens.",
    Détourner: "Je me servirai de cet héritage pour prendre ma place.",
    Réconcilier: "Je préfère renouer le dialogue avec les anciens ennemis.",
    Assumer: "Je reprends la cause des miens.",
  }[choice];
  const pressure =
    choice === "Ignorer"
      ? 0
      : choice === "Détourner"
        ? 3
        : choice === "Réconcilier"
          ? -4
          : choice === "Contester"
            ? -m.pressure
            : m.pressure;
  return {
    kind: "Transmission",
    source: source.e.id,
    root: m.root,
    year,
    house: h.id,
    other: m.other,
    who: p.who,
    kin: m.kin,
    from: m.who,
    title: m.heritage + " · " + choice,
    heritage: m.heritage,
    choice,
    pressure,
    generation,
    voice,
    family:
      choice === "Ignorer"
        ? undefined
        : choice === "Détourner"
          ? "D’après moi, " +
            parent.name +
            " voulait que je prenne la tête de la famille."
          : m.family,
    conviction:
      choice === "Assumer" ? m.conviction : pressure ? voice : undefined,
    account:
      p.name +
      {
        Assumer: " assume l’héritage de ",
        Ignorer: " se détourne du passé de ",
        Contester: " conteste la tradition de ",
        Détourner: " instrumentalise le nom de ",
        Réconcilier: " renonce à la vengeance de ",
      }[choice] +
      parent.name +
      ".",
    honor: choice === "Réconcilier" ? 1 : choice === "Détourner" ? -1 : 0,
    ambition: choice === "Détourner" ? 1 : 0,
    loyalty: choice === "Contester" ? -1 : 0,
  };
}
function successions(w: World, s: State, h: House, e: Incident, year: number) {
  if (!w.society.generations || !w.era!.scars!.upheavals) return [];
  const v = imprints(w),
    rows: Scar[] = [];
  const a = e.affair!,
    loss = e.act === "Décès";
  const candidates = loss ? [a.partner] : roster(s, h).map((m) => m.who);
  for (const id of candidates) {
    const p = citizen(s, id);
    if (
      !p ||
      !living(p) ||
      (p.who === a.subject && loss) ||
      (!loss && !p.parents.length)
    )
      continue;
    for (const from of loss ? [a.subject] : p.parents) {
      const m = v.people
        .get(from)
        ?.slice()
        .reverse()
        .find(
          ({ t, e }) =>
            !e.private &&
            t.heritage &&
            t.choice !== "Ignorer" &&
            t.choice !== "Réconcilier" &&
            t.choice !== "Contester" &&
            activeAt(t, year) &&
            !received(w, id, t.root),
        );
      if (!m) continue;
      const t = bequest(w, s, h, p, m, year);
      if (t) {
        rows.push(t);
        if (t.choice === "Réconcilier")
          rows.push({
            ...t,
            kind: "Réconciliation",
            title: w.era?.feuds
              ? "Demande de médiation"
              : "Pacte de réconciliation",
            account:
              p.name + " engage une médiation avec les anciens adversaires.",
            who: undefined,
            until: year + 55,
            pressure: -7,
          });
        break;
      }
    }
    if (rows.length >= 4) break;
  }
  return rows;
}
export function wartimeLoss(w: World, p: Life, year: number) {
  if (w.era?.version !== 2 || !w.era.scars?.fatalities || !w.era.scars.injuries)
    return;
  const injury = imprints(w).wounds.get(p.who);
  if (
    injury &&
    year - injury.t.year === 1 &&
    lot(w, 113) < tuning(w.era).damage * 0.3
  )
    return injury;
}
// Attach proposals before arbitration. No durable changes until the parent event succeeds.
export function prepareScars(w: World, s: State, e: Incident) {
  const r = w.era,
    a = e.affair,
    x = e.history;
  if (
    r?.version !== 2 ||
    !r.scars ||
    !a ||
    !valid(e) ||
    e.private ||
    e.tick < r.since
  )
    return;
  const campaign = x && ["Guerre", "Campagne"].includes(x.stage);
  if (
    !campaign &&
    x?.stage !== "Paix" &&
    e.act !== "Bilan" &&
    e.act !== "Décès"
  )
    return;
  s.at = e.at;
  s.tick = e.tick;
  const v = imprints(w),
    year = elapsedYears(w),
    marks: Scar[] = [];
  const home = s.houses.find((h) => h.id === a.house);
  if (!home || home.shield) return;
  if (campaign && x) {
    const seen = new Set<string>();
    for (const [i, id] of [...x.pair, x.ally].entries()) {
      const h = s.houses.find((k) => k.id === id && k.enabled && !k.shield);
      if (!h) continue;
      const m = witness(w, s, e, h, i ? x.pair[0] : x.pair[1], i, seen);
      if (m) marks.push(m);
    }
  } else if (x?.stage === "Paix") marks.push(...peaceMovements(w, s, e));
  else {
    if (e.act === "Bilan") {
      for (const { t, e: source } of v.missing.values()) {
        if (t.house !== home.id || year < t.year + 3 || !t.who) continue;
        const p = citizen(s, t.who);
        if (p && available(w, s, p))
          marks.push({
            kind: "Retour",
            source: source.id,
            root: t.root,
            house: t.house,
            other: t.other,
            year,
            who: p.who,
            title: "Retour",
            status: "Retour",
            voice: testimony.Retour[1],
            account: p.name + " retrouve les siens.",
            pressure: 0,
          });
      }
      marks.push(...politicalReview(w, s, e, home, year));
    }
    marks.push(...successions(w, s, home, e, year));
    if (e.act === "Décès") {
      const wound = v.wounds.get(a.subject);
      if (wound && e.why.startsWith("Blessure de guerre"))
        marks.push({
          kind: "Deuil",
          source: wound.e.id,
          root: wound.t.root,
          year,
          house: home.id,
          other: wound.t.other,
          who: a.subject,
          title: "Mort des suites de ses blessures",
          account: e.what + " après la guerre.",
          pressure: 0,
        });
    }
  }
  if (!marks.length) return;
  e.scars = marks;
  e.causes = [
    ...new Set([
      ...(e.causes ?? []),
      ...marks.flatMap((t) => [t.source, t.root]).filter((k) => k !== e.id),
    ]),
  ];
  e.major ||= marks.some(
    (t) =>
      t.kind === "Réconciliation" ||
      t.kind === "Archives" ||
      (t.policy && t.policy !== "Maintien") ||
      (t.status &&
        [
          "Blessure",
          "Disparition",
          "Captivité",
          "Ruine",
          "Exil",
          "Séparation",
        ].includes(t.status)),
  );
}
