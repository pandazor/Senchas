import { citizen, childrenOf } from "./society";
import { historyOf, projection } from "./indexes";
import { objectsAt } from "./relics";
import { personalPressures, leak, investigation, naming } from "./plotHooks";
import { type Book } from "./model";
import { type Incident, type World, units, dayAt, event } from "./worldModel";
import {
  type State,
  living,
  age,
  rule,
  roster,
  heirs,
  personName,
  norm,
  elapsedYears,
  valid,
} from "./society";
import { life, affair, type House } from "./societyModel";
import { type Drive, type Plan, type Step, drive, plotStep } from "./plotModel";
import { createChange, trackOf } from "./evolution";
import { draftMeeting, invitation, record, baseline } from "./round";

type Turn = Incident & { plot: Step };
export type Dossier = { id: string; plan: Plan; events: Turn[]; last: Turn };
export const ongoing = (d: Dossier) =>
  ["Active", "Dormante"].includes(d.last.plot.status);
// The journal is the only persistent plot state. A fork has no knowledge of future events.
const plans = projection(
  () => new Map<string, Dossier>(),
  (all, e) => {
    if (!e.plot || e.kind === "Auteur") return;
    const p = e.plot;
    if (p.start)
      all.set(p.id, { id: p.id, plan: p.start, events: [], last: e as Turn });
    const d = all.get(p.id);
    if (d) {
      d.events.push(e as Turn);
      d.last = e as Turn;
    }
  },
);
export function dossiers(w: World, through = w.tick) {
  return [...plans(w, through).values()];
}
export function plotView(d: Dossier, observer: string) {
  return d.events.flatMap((e) => {
    if (!e.private || e.plot.knows.includes(observer))
      return [{ at: e.at, act: e.act, what: e.what, private: e.private }];
    if (!observer) return [];
    if (e.plot.notice === observer && e.plot.clue)
      return [{ at: e.at, act: "Indice", what: e.plot.clue, private: true }];
    if (e.target === observer && e.lines.length)
      return [
        {
          at: e.at,
          act: "Service rendu",
          what: e.lines[0].text,
          private: true,
        },
      ];
    return [];
  });
}
export function period(w: World) {
  return w.clock === "Année"
    ? units(w)
    : (w.clock === "Date" ? 365 : w.society.yearDays) * units(w);
}
export function cadence(w: World) {
  if (w.clock === "Chapitre" && w.plots.density !== "Personnalisé") return 2;
  const days = {
    Paisible: 145,
    Réaliste: 60,
    Mouvementé: 32,
    Impitoyable: 18,
    Personnalisé: w.plots.interval,
  }[w.plots.density];
  return Math.max(1, Math.round((period(w) * days) / 365));
}
const patterns: Record<
  Drive["kind"],
  [string, string, string, string, string, string]
> = {
  Personnelle: [
    "Obtenir réparation",
    "médiateur",
    "Recueillir un témoignage",
    "Chercher un garant",
    "Confronter les récits",
    "Obtenir des excuses",
  ],
  Familiale: [
    "Préserver un héritage",
    "notaire",
    "Retrouver les titres",
    "Rallier la parenté",
    "Contester une créance",
    "Régler la succession",
  ],
  Politique: [
    "Prendre la tête du conseil",
    "émissaire",
    "Identifier les indécis",
    "Approcher un délégué",
    "Négocier des voix",
    "Réunir le conseil",
  ],
  Économique: [
    "S’assurer le contrôle du marché",
    "courtier",
    "Comparer les prix",
    "Obtenir un intermédiaire",
    "Faire une offre exclusive",
    "Conclure le marché",
  ],
  Enquête: [
    "Éclaircir une disparition",
    "archiviste",
    "Repérer les lacunes du registre",
    "Trouver un témoin",
    "Recouper les dépositions",
    "Établir les faits",
  ],
  Solidarité: [
    "Organiser une entraide",
    "intendant",
    "Recenser les besoins",
    "Convaincre un donateur",
    "Rassembler des provisions",
    "Distribuer les secours",
  ],
};
function latest(w: World, accept: (e: Incident) => boolean, max = Infinity) {
  for (let i = w.log.length - 1; i >= 0 && w.tick - w.log[i].tick <= max; i--)
    if (accept(w.log[i])) return w.log[i];
}
const uuid = () => crypto.randomUUID();
const pick = (w: World, n: number) => {
  let r = Math.imul(w.tick + 1, 0x9e3779b1) ^ Math.imul(w.seed + n, 0x45d9f3b);
  r = Math.imul(r ^ (r >>> 16), 0x45d9f3b);
  return ((r ^ (r >>> 16)) >>> 0) % 100;
};
function available(w: World, s: State, k: string) {
  if (
    !k ||
    w.plots.protected.includes(k) ||
    w.people.some((p) => p.who === k && (!p.enabled || p.protected))
  )
    return false;
  const h = s.houses.find((h) => h.id === k);
  if (h) return h.enabled && !h.shield && h.since <= w.tick;
  const l = citizen(s, k);
  if (l && (!living(l) || l.protected || age(w, l) < rule(w, l).adult))
    return false;
  if (!w.people.some((p) => p.who === k)) return !!l;
  if (historyOf(w).missing.has(k)) return false;
  if (l) return living(l) && !l.protected && age(w, l) >= rule(w, l).adult;
  return w.people.some((p) => p.who === k);
}
function contact(w: World, s: State, h: House) {
  return [h.leader, ...heirs(w, s, h).map((p) => p.who)].find((k) =>
    available(w, s, k),
  );
}
const grievances = projection(
  () => ({
    deaths: new Map<string, Incident>(),
    conflicts: new Map<string, Incident>(),
  }),
  ({ deaths, conflicts }, e) => {
    if (valid(e) && e.act === "Décès" && e.affair?.partner)
      deaths.set(e.affair.partner, e);
    if (
      !e.plot &&
      e.kind !== "Auteur" &&
      (e.result === "Refus" || e.result === "Échec")
    )
      for (const k of [e.actor, e.target])
        if (k && witness(e, k)) conflicts.set(k, e);
  },
);
function witness(e: Incident, id: string) {
  if (!e.private) return true;
  if (e.plot) return e.plot.knows.includes(id);
  if (e.court) return !!e.affair?.witnesses.includes(id);
  return e.affair
    ? e.affair.house === id || e.affair.witnesses.includes(id)
    : e.actor === id || e.target === id;
}
function trigger(w: World, s: State, d: Drive, holder: string) {
  if (w.saga.enabled) {
    const inherited = historyOf(w).transmitted.get(holder);
    const l = inherited?.legacies?.find(
      (l) => l.to === holder && l.choice !== "Refuser",
    );
    if (inherited && l && d.motive === "Héritage")
      return { cause: l.choice + " · " + l.version, origin: inherited.id };
  }
  const past = latest(
    w,
    (e) =>
      e.kind !== "Auteur" &&
      !e.plot &&
      !["Bilan", "Rencontre"].includes(e.act) &&
      w.tick - e.tick <= period(w) * 2 &&
      [
        e.actor,
        e.target,
        e.affair?.subject,
        e.affair?.house,
        e.affair?.other,
      ].some((k) => k === holder || k === d.owner) &&
      (witness(e, holder) || witness(e, d.owner)),
    period(w) * 2,
  );
  if (past) return { cause: past.act + " · " + past.what, origin: past.id };
  const h = s.houses.find((x) => x.id === d.owner);
  if (h && (h.stock.Richesse ?? 50) < 22)
    return { cause: "Trésorerie en danger · " + h.stock.Richesse + "/100" };
  if (h?.records.some((r) => r.lost))
    return { cause: "Une pièce des archives manque." };
  if (
    s.houses.filter((h) => roster(s, h).some((m) => m.who === holder)).length >
    1
  )
    return { cause: "Une double appartenance ouvre des portes." };
  const g = w.people
    .find((p) => p.who === holder)
    ?.goals.find(
      (g) => (g.since ?? -Infinity) <= s.at && !historyOf(w).goals.has(g.id),
    );
  return g ? { cause: "Objectif en suspens · " + g.title } : undefined;
}
function impulses(w: World, s: State, ds: Dossier[]) {
  const options: Drive[] = [];
  for (const h of s.houses) {
    if (!available(w, s, h.id)) continue;
    const poor = (h.stock.Richesse ?? 50) < 23;
    const lost = h.records.some((r) => r.lost);
    const tension = latest(
      w,
      (e) =>
        valid(e) &&
        !e.plot &&
        e.affair?.other === h.id &&
        w.tick - e.tick < period(w) * 2 &&
        witness(e, h.id) &&
        ["Embargo", "Guerre", "Espionnage"].includes(e.act),
      period(w) * 2,
    );
    const charity = (h.character.Solidarité ?? 0) >= 4;
    const d = tension
      ? drive(h.id, "Vengeance", "Politique")
      : lost
        ? drive(h.id, "Obsession", "Enquête")
        : poor
          ? drive(h.id, "Survie", "Économique")
          : h.family
            ? drive(h.id, "Héritage", "Familiale")
            : charity
              ? drive(h.id, "Protection", "Solidarité")
              : drive(h.id, "Ambition", "Politique");
    d.priority = poor || tension ? 4 : 2;
    d.secret = !charity || !!lost || !!tension;
    if (tension) {
      d.title =
        "Répondre à " + tension.act.toLowerCase() + " · " + tension.what;
      d.target = tension.affair!.house;
    }
    if (poor && !tension && !lost) d.title = "Renflouer la caisse commune";
    options.push(d);
  }
  const agents = [
    ...new Set([
      ...w.people.map((p) => p.who),
      ...s.lives
        .filter((p) => p.born !== undefined && living(p))
        .map((p) => p.who),
    ]),
  ];
  const { deaths, conflicts } = grievances(w);
  for (const k of agents) {
    if (!available(w, s, k)) continue;
    const death = deaths.get(k),
      conflict = conflicts.get(k);
    const d = death
      ? drive(k, "Héritage", "Familiale")
      : conflict
        ? drive(k, "Vengeance", "Personnelle")
        : drive(k, "Reconnaissance", "Personnelle");
    d.priority = death || conflict ? 3 : 2;
    if (conflict && !death)
      d.target = conflict.actor === k ? conflict.target : conflict.actor;
    if (death)
      d.title =
        "Défendre une mémoire · " + personName(s, death.affair!.subject);
    if (!ds.some((x) => x.plan.owner === k && x.plan.motive === d.motive))
      options.push(d);
  }
  return options;
}
function launch(b: Book, w: World, s: State, ds: Dossier[], counter?: Dossier) {
  const opts = w.plots,
    choices: Drive[] = [];
  const personal =
    !counter && opts.spontaneous
      ? personalPressures(b, w).filter(
          ({ idea }) =>
            !ds.some(
              (x) => x.plan.owner === idea.owner && x.plan.title === idea.title,
            ),
        )
      : [];
  if (counter) {
    const rival = counter.plan.target;
    const d = drive(rival, "Protection", "Enquête");
    d.title = investigation(counter.last.plot.clue).title;
    d.target = counter.plan.owner;
    choices.push(d);
  } else {
    choices.push(
      ...opts.drives.filter(
        (d) => d.since <= w.tick && !ds.some((x) => x.plan.id === d.id),
      ),
    );
    if (opts.spontaneous)
      choices.push(...personal.map((x) => x.idea), ...impulses(w, s, ds));
  }
  // Once a document has changed hands, a reader can act on its apparent contents.
  const leads = new Map<Drive, Incident>();
  if (!counter && opts.spontaneous && w.saga.enabled && w.tick > period(w)) {
    for (const r of objectsAt(w)) {
      if (
        r.destroyed ||
        r.lost ||
        !r.known.includes(r.holder) ||
        !available(w, s, r.holder)
      )
        continue;
      const cause = latest(
        w,
        (e) =>
          valid(e) &&
          !!e.moves?.some((m) => m.object === r.id && m.to === r.holder),
      );
      if (
        !cause ||
        ds.some((d) => d.plan.origin === cause.id && d.plan.owner === r.holder)
      )
        continue;
      const house = s.houses.find(
        (h) =>
          r.subjects.includes(h.id) &&
          available(w, s, h.id) &&
          !roster(s, h).some((m) => m.who === r.holder),
      );
      if (!house) continue;
      const l = citizen(s, r.holder);
      const purpose =
        l && l.honor >= 4
          ? "Protection"
          : r.sentimental > r.political
            ? "Héritage"
            : r.material > r.political
              ? "Enrichissement"
              : "Obsession";
      const idea = drive(
        r.holder,
        purpose,
        purpose === "Enrichissement"
          ? "Économique"
          : purpose === "Héritage"
            ? "Familiale"
            : "Enquête",
      );
      idea.target = house.id;
      idea.title =
        {
          Protection: "Mettre à l’abri",
          Héritage: "Faire reconnaître",
          Enrichissement: "Tirer profit de",
          Obsession: "Vérifier",
        }[purpose] +
        " · " +
        r.title;
      idea.priority = 5;
      idea.secret = true;
      leads.set(idea, cause);
      choices.push(idea);
    }
  }
  const blocked = new Set(ds.filter(ongoing).map((d) => d.plan.owner));
  for (const d of choices.sort(
    (a, b) => (b.priority - a.priority) * 6 + b.intensity - a.intensity,
  )) {
    if (
      opts.forbidden.includes(d.kind) ||
      !d.intensity ||
      !available(w, s, d.owner) ||
      (!counter && blocked.has(d.owner))
    )
      continue;
    const house = s.houses.find((h) => h.id === d.owner);
    const holder = house ? contact(w, s, house) : d.owner;
    if (!holder) continue;
    if (
      !counter &&
      ds.some(
        (x) =>
          x.plan.owner === d.owner &&
          x.plan.kind === d.kind &&
          w.tick - x.last.tick < period(w) * 6,
      )
    )
      continue;
    const lead = leads.get(d);
    const seed = lead
      ? { cause: lead.act + " · " + lead.what, origin: lead.id }
      : counter
        ? { cause: counter.last.plot.clue, origin: counter.last.id }
        : personal.find((x) => x.idea === d)
          ? { cause: personal.find((x) => x.idea === d)!.cause, origin: "" }
          : trigger(w, s, d, holder);
    if (!seed && !opts.drives.includes(d)) continue;
    if (
      !counter &&
      historyOf(w).vetoes.some(
        (e) =>
          e.kind === "Auteur" &&
          e.plot?.start?.owner === d.owner &&
          w.tick - e.tick < period(w),
      )
    )
      continue;
    const pool = [
      ...s.houses.map((h) => h.id),
      ...w.people.map((p) => p.who),
    ].filter((k) => k !== d.owner && k !== holder && available(w, s, k));
    const target = d.target || pool[pick(w, 15) % pool.length];
    if (
      !target ||
      target === d.owner ||
      target === holder ||
      !available(w, s, target)
    )
      continue;
    const other = s.houses.find((h) => h.id === target);
    if (other && !contact(w, s, other)) continue;
    const [title, skill, ...steps] = patterns[d.kind];
    const p: Plan = {
      ...d,
      target,
      title: d.title.trim() || naming(s, d.owner, target, d.kind, title),
      skill,
      steps: counter ? investigation(counter.last.plot.clue).steps : steps,
      agent: holder,
      house: house?.id || "",
      other: other?.id || "",
      cause: seed?.cause || "Engagement initial · " + d.motive,
      origin: seed?.origin || "",
      counter: counter?.id || "",
    };
    const risk = 10 + (pick(w, 17) % 21);
    const step = plotStep.parse({
      id: uuid(),
      start: p,
      holder,
      risk,
      knows: [p.owner, holder],
      due: w.tick + cadence(w),
    });
    return make(
      w,
      p,
      step,
      counter ? "Riposte" : "Initiative",
      p.title,
      p.cause,
      p.origin,
    );
  }
}
function make(
  w: World,
  p: Plan,
  t: Step,
  act: string,
  what: string,
  why: string,
  parent: string,
  major = false,
) {
  const privateAct =
    p.secret || !!p.counter || !["Initiative", "Dénouement"].includes(act);
  const a = p.house
    ? affair.parse({
        house: p.house,
        other: p.other,
        witnesses: t.knows,
        automatic: true,
      })
    : undefined;
  return event.parse({
    id: uuid(),
    at: dayAt(w),
    tick: w.tick,
    kind: "Intrigue",
    plot: t,
    actor: t.holder,
    target: "",
    place: "",
    act,
    what,
    why,
    parent,
    private: privateAct,
    major,
    score: p.intensity * 6 + p.priority,
    result: "Réussite",
    affair: a,
  });
}
export function stepCost(p: Plan, t: Step) {
  return p.counter || !p.house || t.stage >= 3
    ? 0
    : t.stage === 1
      ? t.helper
        ? 0
        : 4
      : 2;
}
const decisions = projection(
  () => new Map<string, Incident[]>(),
  (map, e) => {
    if (e.saga?.stage === "Décision" && e.kind !== "Auteur")
      for (const id of new Set(e.saga.plots)) {
        if (!map.has(id)) map.set(id, []);
        map.get(id)!.push(e);
      }
  },
);
function nextStep(w: World, s: State, ds: Dossier[], d: Dossier) {
  const p = d.plan,
    prev = d.last.plot;
  const house = s.houses.find((h) => h.id === p.house),
    target = s.houses.find((h) => h.id === p.other);
  const delay = cadence(w);
  const t: Step = {
    ...prev,
    start: undefined,
    hire: undefined,
    defector: "",
    agreement: undefined,
    tactic: undefined,
    notice: "",
    clue: "",
    fallback: "",
    due: w.tick + delay,
    knows: [prev.holder, ...(house ? [house.id] : [])],
  };
  const effects: Incident[] = [];
  if (w.saga.enabled) {
    const recent = decisions(w).get(d.id) ?? [];
    for (
      let i = recent.length - 1;
      i >= 0 && recent[i].tick > d.last.tick;
      i--
    ) {
      const e = recent[i];
      if (
        e.saga?.stage !== "Décision" ||
        e.kind === "Auteur" ||
        !e.saga.plots.includes(d.id)
      )
        continue;
      effects.push(e);
      t.risk = norm(t.risk + (e.saga.risk[e.saga.plots.indexOf(d.id)] || 0));
    }
  }
  const next = (act: string, what: string, why: string, major = false) => {
    const e = make(w, p, t, act, what, why, d.last.id, major);
    if (effects.length) e.causes = effects.map((k) => k.id);
    return e;
  };
  const end = (reason: string, status: Step["status"] = "Abandonnée") => {
    t.status = status;
    const e = next(
      status === "Déjouée" ? "Échec du plan" : "Renoncement",
      p.abandon || reason,
      reason,
      true,
    );
    e.result = "Abandon";
    return e;
  };
  if (
    w.plots.forbidden.includes(p.kind) ||
    w.plots.protected.includes(p.owner) ||
    house?.shield ||
    !available(w, s, p.target)
  )
    return end("Cible indisponible ou limite fixée par l’auteur.");
  const response = ds.find((x) => x.plan.counter === d.id);
  if (response?.last.plot.status === "Terminée")
    return end("La riposte a abouti avant le plan.", "Déjouée");
  if (p.counter && !ds.some((x) => x.id === p.counter && ongoing(x)))
    return end("L’affaire n’est plus en cours.");
  const dormant = (reason: string) => {
    t.status = "Dormante";
    t.due = w.tick + Math.max(1, Math.floor(period(w) / 2));
    return next(
      "Mise en sommeil",
      reason,
      "Un changement de situation pourra rouvrir le dossier.",
    );
  };
  if (prev.due === Number.MAX_SAFE_INTEGER) return;
  if (p.house && !house?.enabled) return end("Le groupe porteur a disparu.");
  const missing = !available(w, s, t.holder);
  const replacement =
    house?.leader && house.leader !== t.holder && available(w, s, house.leader)
      ? house.leader
      : "";
  if (missing || replacement) {
    if (!p.inherit) return end("Le projet ne se transmet pas.");
    const death = historyOf(w).obituaries.get(t.holder);
    const successor = [
      replacement,
      death?.affair?.partner,
      ...(house ? heirs(w, s, house, t.holder).map((l) => l.who) : []),
      ...childrenOf(s, t.holder).map((l) => l.who),
    ].find((k) => k && k !== p.target && k !== t.holder && available(w, s, k));
    if (!successor) {
      if (prev.status !== "Dormante")
        return dormant("Aucun dépositaire en âge de reprendre le dossier.");
      if (w.tick - d.last.tick >= period(w) * 50)
        return end("Après cinquante ans, il ne reste aucun héritier.");
      return;
    }
    t.holder = successor;
    t.knows = [successor, ...(house ? [house.id] : [])];
    const heir = citizen(s, successor);
    if (heir && !rule(w, heir).inherit)
      return end("Cette lignée ne transmet pas ses obligations.");
    const inheritance =
      w.saga.enabled &&
      death?.legacies?.find((l) => l.to === successor && l.plot === d.id);
    if (inheritance) {
      if (inheritance.choice === "Refuser")
        return end("Le successeur refuse cette charge.");
      t.risk = norm(
        t.risk + Math.min(15, inheritance.debts) - inheritance.reputation,
      );
      if (inheritance.choice === "Enquêter") {
        t.due += delay;
        t.fallback = "Vérifier la tradition familiale";
      }
    }
    if (
      !inheritance &&
      heir &&
      pick(w, 148) < (heir.honor > 3 && p.secret ? 34 : 9)
    )
      return end("La nouvelle génération refuse l’engagement.");
    t.status = "Active";
    return next(
      "Héritage",
      "Reprendre le dossier et ses engagements · " + p.title,
      p.title + " · passif de " + t.spent + " · risque " + t.risk + " %",
      true,
    );
  }
  if (prev.status === "Dormante") {
    const discovery =
      effects.find((e) => valid(e) && e.saga?.witnesses.includes(t.holder)) ||
      latest(
        w,
        (e) =>
          valid(e) &&
          e.tick > d.last.tick &&
          !e.plot &&
          witness(e, t.holder) &&
          [
            "Redécouverte",
            "Succession",
            "Transmission",
            "Alliance",
            "Vol",
            "Falsification",
          ].includes(e.act) &&
          [e.affair?.house, e.affair?.other].some(
            (k) => k && [p.owner, p.target].includes(k),
          ),
        w.tick - d.last.tick,
      );
    if (!discovery) {
      if (w.tick - d.last.tick >= period(w) * 50)
        return end("La piste s’est éteinte au bout de cinquante ans.");
      return;
    }
    t.status = "Active";
    t.attempts = 0;
    t.risk = Math.max(5, t.risk - 30);
    return next(
      "Réveil",
      "Rouvrir le dossier",
      discovery.act + " · " + discovery.what,
      true,
    );
  }
  const hostile =
    !["Protection", "Amour", "Rédemption", "Foi"].includes(p.motive) &&
    p.kind !== "Solidarité";
  const risky = w.plots.density === "Impitoyable";
  const draw = pick(w, 31);
  const funds = house?.stock.Richesse ?? 100;
  const cost = stepCost(p, t);
  const within = cost <= funds && t.spent + cost <= p.budget;
  const pay = (e: Incident, n: number) => {
    e.plot!.spent += n;
    if (e.affair) {
      e.affair.cost = n;
      if (n) e.affair.changes.Richesse = -n;
    }
    return e;
  };
  if (!within && t.stage === 1 && t.attempts === 0) {
    t.attempts++;
    t.fallback = "Solliciter une faveur au lieu de payer";
    return next(
      "Repli",
      "Changer de méthode",
      "Ressources insuffisantes ou plafond de sacrifice atteint.",
    );
  }
  if (t.stage === 1 && !t.helper) {
    const pool = house
      ? roster(s, house).map((m) => m.who)
      : w.saga.enabled
        ? [
            ...new Set(
              s.houses
                .filter(
                  (h) =>
                    h.enabled &&
                    !h.shield &&
                    roster(s, h).some((m) => m.who === t.holder),
                )
                .flatMap((h) => roster(s, h).map((m) => m.who)),
            ),
          ]
        : w.people.map((p) => p.who);
    const friends = pool.filter(
      (k) => k !== t.holder && k !== p.target && available(w, s, k),
    );
    const expert = friends.find(
      (k) =>
        citizen(s, k)?.education.includes(p.skill) ||
        house?.members
          .find((m) => m.who === k)
          ?.role.toLocaleLowerCase()
          .includes(p.skill),
    );
    const refused = historyOf(w).vetoes.some(
      (e) => e.plot?.id === t.id && e.kind === "Auteur" && e.plot.hire,
    );
    if (
      !expert &&
      house &&
      !house.blocked.includes("Recrutement") &&
      within &&
      !p.counter &&
      !refused &&
      w.plots.creation !== "A" &&
      historyOf(w).hires < w.plots.maxHires
    ) {
      const first = [
        "Lys",
        "Orel",
        "Adèle",
        "Joris",
        "Sana",
        "Alix",
        "Loïs",
        "Iris",
      ][draw % 8];
      const base =
        first +
        " " +
        ["Sorin", "du Pont", "Lande", "Varen", "Mérel"][pick(w, 61) % 5];
      const l = life(
        uuid(),
        s.lives.some((l) => l.name === base)
          ? base + " · " + (1 + s.lives.length)
          : base,
        23 + (draw % 22),
      );
      l.born = w.tick;
      l.honor = 1 + (draw % 5);
      l.ambition = 1 + (pick(w, 21) % 5);
      t.hire = {
        skill: p.skill,
        history:
          "Une carrière au service de plusieurs maisons. Spécialité recherchée pour " +
          p.steps[1].toLowerCase() +
          ".",
        goal: "Obtenir une place durable auprès de " + house.name,
      };
      t.helper = l.who;
      t.loyalty = 2 + (pick(w, 170) % 3);
      t.informed = false;
      const e = next(
        "Recrutement",
        "Rechercher un spécialiste · " + p.skill,
        "Aucun membre disponible ne dispose de cette compétence.",
      );
      e.affair!.child = l;
      return pay(e, cost);
    }
    t.helper = expert || friends[draw % friends.length] || "";
    if (t.helper) {
      t.loyalty = house?.members.find((m) => m.who === t.helper)?.loyalty ?? 3;
      t.informed = t.loyalty >= 4;
    } else t.fallback = "Poursuivre sans intermédiaire";
  }
  if (t.helper && !available(w, s, t.helper)) {
    t.helper = "";
    t.informed = false;
    t.loyalty = 0;
    t.risk = norm(t.risk + 12);
    t.fallback = "Continuer seul après la perte du contact";
  }
  const double =
    t.helper && target && roster(s, target).some((m) => m.who === t.helper);
  const betrayal =
    t.stage === 2 &&
    !!t.helper &&
    hostile &&
    !p.limits.includes("Trahison") &&
    draw < (double ? 66 : (5 - t.loyalty) * 9);
  if (t.informed && t.helper) t.knows.push(t.helper);
  const tactic: Step["tactic"] = betrayal
    ? "Trahison"
    : t.stage === 0
      ? "Persuasion"
      : t.stage === 1
        ? "Promesse"
        : t.stage === 2
          ? hostile
            ? draw < 40
              ? "Pression"
              : "Infiltration"
            : "Persuasion"
          : "Dissimulation";
  t.tactic = [tactic, "Persuasion", "Promesse"].find(
    (a) => !p.limits.includes(a as typeof tactic),
  ) as Step["tactic"];
  if (!t.tactic) return end("Toutes les méthodes restantes sont interdites.");
  t.risk = norm(
    t.risk +
      (betrayal ? 40 : !within ? 14 : risky ? 15 : 7) +
      (t.helper ? 2 - t.loyalty : 3),
  );
  if (
    t.stage === 2 &&
    !p.counter &&
    !response &&
    (!w.saga.enabled || !d.events.some((e) => !!e.plot.clue)) &&
    hostile &&
    (betrayal || pick(w, 35) < t.risk)
  ) {
    t.clue = leak(p.kind, betrayal);
    if (betrayal) t.defector = t.helper;
    t.notice = p.target;
    t.due = w.tick + delay * 6;
    t.risk = norm(t.risk + 20);
    t.helper = "";
    t.informed = false;
    return next(
      betrayal ? "Trahison" : "Fuite",
      t.clue,
      "Un indice a atteint la cible. Le mobile reste inconnu.",
      true,
    );
  }
  if (
    t.stage >= 2 &&
    draw < Math.max(5, t.risk / 2 - p.intensity * 3 - (t.helper ? 6 : 0))
  ) {
    if (t.attempts >= 2)
      return end("La dernière tentative a épuisé les soutiens.");
    if (t.attempts++ === 1 && p.inherit)
      return dormant("Les témoins ne veulent plus parler.");
    t.fallback = "Passer par une autre voie";
    t.risk = Math.floor(t.risk / 2);
    t.helper = "";
    t.informed = false;
    t.stage = 1;
    const e = next(
      "Repli",
      "La démarche a échoué",
      "Risque trop élevé. Un nouveau contact est nécessaire.",
    );
    e.result = "Échec";
    return e;
  }
  t.stage++;
  if (t.stage < 4) {
    const e = next(
      t.tactic,
      p.steps[t.stage - 1],
      t.fallback || p.sacrifice || p.motive + " · " + p.intensity + "/5",
    );
    if (t.stage === 2 && t.helper && t.helper !== t.holder) {
      e.target = t.helper;
      e.lines = [
        {
          speaker: t.holder,
          text: "J’ai besoin de vous pour " + p.steps[2].toLowerCase() + ".",
        },
        {
          speaker: t.helper,
          text: t.informed
            ? "D’accord. Je connais l’enjeu."
            : "Pour cette tâche seulement. Le reste ne me regarde pas.",
        },
      ];
    }
    return pay(e, within ? cost : 0);
  }
  t.status = "Terminée";
  const e = next(
    "Dénouement",
    p.fulfilled || p.steps[3] + " · " + p.title,
    "La dernière étape a abouti.",
    true,
  );
  if (e.affair) {
    if (house && target && !p.counter) {
      const pact =
        p.kind === "Solidarité"
          ? "Alliance"
          : p.kind === "Économique"
            ? "Contrat"
            : undefined;
      if (
        pact &&
        !house.blocked.includes(pact) &&
        !target.blocked.includes(pact) &&
        !s.links.some(
          (l) =>
            [l.from, l.to].includes(house.id) &&
            [l.from, l.to].includes(target.id) &&
            ["Guerre", "Embargo"].includes(l.kind),
        )
      ) {
        e.plot!.agreement = pact;
        e.affair.outcome = pact + " · " + house.name + " et " + target.name;
      }
    }
    const archive = house?.records.find((r) => r.lost && r.since <= w.tick);
    if (archive && p.kind === "Enquête" && !p.counter) {
      e.affair.record = archive.id;
      e.affair.outcome = "Archive retrouvée · " + archive.title;
    }
    const gain =
      p.kind === "Économique"
        ? { Richesse: 15 }
        : p.kind === "Politique"
          ? { Influence: 9 }
          : { Réputation: 8, Stabilité: 5 };
    e.affair.changes = { ...gain };
    if (target)
      e.affair.impact = hostile
        ? { Influence: -5, Stabilité: -3 }
        : { Stabilité: 7, Richesse: 3 };
  }
  return e;
}
export function plotAgenda(b: Book, w: World, s: State) {
  if (!w.plots.enabled || w.tick % cadence(w) !== Math.min(2, cadence(w) - 1))
    return;
  s.at = dayAt(w);
  s.tick = w.tick;
  const ds = dossiers(w),
    active = ds.filter(ongoing);
  const blocked = historyOf(w).vetoes;
  const limit = w.plots.cap;
  const due = active
    .filter((d) => d.last.plot.due <= w.tick)
    .sort((a, b) => a.last.plot.due - b.last.plot.due);
  const canStart = active.length < limit;
  if (canStart) {
    const exposed = active.find(
      (d) =>
        d.last.plot.clue &&
        !ds.some((x) => x.plan.counter === d.id) &&
        !blocked.some((e) => e.plot?.start?.counter === d.id),
    );
    if (exposed) {
      const counter = launch(b, w, s, ds, exposed);
      if (counter) return counter;
    }
  }
  if (canStart && (!due.length || pick(w, 44) < 24)) {
    const e = launch(b, w, s, ds);
    if (
      e &&
      !blocked.some(
        (v) =>
          v.plot?.start?.owner === e.plot?.start?.owner &&
          w.tick - v.tick < period(w),
      )
    )
      return e;
  }
  for (const d of due) {
    const e = nextStep(w, s, ds, d);
    if (e) return e;
  }
}
export function concludePlot(b: Book, w: World, e: Incident) {
  const t = e.plot!;
  if (t.hire && e.affair?.child) {
    const l = e.affair.child;
    l.education = [t.hire.skill, t.hire.history, t.hire.goal].join(" · ");
    e.what = l.name + " rejoint le groupe comme " + t.hire.skill + ".";
  }
  const rows = trackOf(b, { path: w.path }).rows;
  const agents = b.cards.filter((c) => c.agent);
  recordAside(b, w, e, "Une demande de service");
  const plan = t.start || plans(w).get(t.id)?.plan;
  const other =
    t.defector || e.target || (plan?.counter ? undefined : plan?.target);
  if (e.target && agents.some((c) => c.id === e.target) && e.lines.length)
    rows.push(
      createChange(e.target, e.at, "Souvenir", {
        tick: e.tick,
        status: "Retenu",
        turn: e.id,
        source: "Demande de service",
        share: "Privé",
        text: e.lines[0].text,
        other:
          e.actor && agents.some((c) => c.id === e.actor) ? e.actor : undefined,
      }),
    );

  if (t.clue && t.notice && agents.some((c) => c.id === t.notice))
    rows.push(
      createChange(t.notice, e.at, "Souvenir", {
        tick: e.tick,
        status: "Retenu",
        turn: e.id,
        source: "Signalement",
        share: "Privé",
        text: t.clue,
      }),
    );
  const data = {
    tick: e.tick,
    status: "Retenu" as const,
    turn: e.id,
    source: "Vie du monde · " + e.act,
    share: "Privé" as const,
  };
  if (agents.some((c) => c.id === e.actor)) {
    rows.push(
      createChange(e.actor, e.at, "Souvenir", {
        ...data,
        text: e.what,
        importance: e.major ? 5 : 3,
      }),
    );
    if (
      other &&
      other !== e.actor &&
      agents.some((c) => c.id === other) &&
      (e.major || e.target)
    )
      rows.push(
        createChange(e.actor, e.at, "Sentiment", {
          ...data,
          text: e.act,
          axis: "Confiance",
          delta:
            e.act === "Trahison" ||
            e.result === "Abandon" ||
            (plan?.motive === "Vengeance" && !e.target)
              ? -90
              : 35,
          other,
        }),
      );
  }
}
// Keep author-only names, motives, testimony and the underlying audit fields out of the model payload.
export function chronicle(w: World) {
  const years = Math.max(1, Math.ceil(w.tick / period(w)));
  const decades = Math.min(1000, Math.ceil(years / 10));
  const buckets = Array.from({ length: decades }, () => [] as Incident[]);
  for (const e of w.log) {
    if (e.tick >= w.tick || e.private || !valid(e) || e.act === "Bilan")
      continue;
    const i = Math.floor(elapsedYears(w, e.tick) / 10);
    if (i < decades) buckets[i].push(e);
  }
  const rank = (e: Incident) =>
    e.plot
      ? 5
      : e.major
        ? 4
        : e.kind === "Génération"
          ? 3
          : e.kind === "Diplomatie"
            ? 2
            : 1;
  return buckets.map((facts, i) => {
    const title =
      "Années " + (10 * i + 1) + " à " + Math.min(years, 10 * (i + 1));
    const subjects = new Set<string>();
    const chosen = facts
      .slice()
      .sort((a, b) => rank(b) - rank(a))
      .filter((e) => {
        if (subjects.has(e.what)) return false;
        subjects.add(e.what);
        return true;
      })
      .slice(0, 6)
      .sort((a, b) => a.tick - b.tick);
    const lines = chosen.map((e) => {
      const house = w.society.houses.find((h) => h.id === e.affair?.house);
      const who = house ? " · " + house.name : "";
      return (
        "An " +
        (elapsedYears(w, e.tick) + 1) +
        who +
        " — " +
        e.what.replace(/[.]+$/, "") +
        "."
      );
    });
    return {
      title,
      count: facts.length,
      text: lines.join(" ") || "Aucun fait public consigné.",
    };
  });
}

export function intervention(
  w: World,
  id: string,
  act: string,
  reason: string,
) {
  const d = dossiers(w).find((d) => d.id === id);
  if (
    !d ||
    !ongoing(d) ||
    !["Suspendre", "Reprendre", "Abandonner", "Divulguer"].includes(act)
  )
    return;
  const last = d.last.plot;
  const t: Step = {
    ...last,
    start: undefined,
    hire: undefined,
    defector: "",
    agreement: undefined,
    tactic: undefined,
    clue: "",
    notice: "",
    fallback: "",
    due: w.tick + 1,
  };
  if (act === "Suspendre") {
    t.status = "Dormante";
    t.due = Number.MAX_SAFE_INTEGER;
  }
  if (act === "Reprendre") t.status = "Active";
  if (act === "Abandonner") t.status = "Abandonnée";
  if (act === "Divulguer") {
    t.risk = 100;
    t.notice = d.plan.target;
    t.clue =
      reason.trim() || "Une dénonciation fait état de manœuvres clandestines.";
  }
  return make(
    w,
    d.plan,
    t,
    act,
    reason.trim() || act + " le plan",
    "Intervention de l’auteur",
    d.last.id,
  );
}

export function recordAside(b: Book, w: World, e: Incident, topic: string) {
  const agents = b.cards.filter((c) => c.agent);
  const pair = e.lines.flatMap((l) => {
    const c = agents.find((c) => c.id === l.speaker);
    if (c) return [invitation(c)];
    if (!e.saga) return [];
    const life =
      w.society.lives.find((p) => p.who === l.speaker) ||
      w.log.find((v) => valid(v) && v.affair?.child?.who === l.speaker)?.affair
        ?.child;
    return life
      ? [
          {
            who: life.who,
            name: life.name,
            goal: "Examiner le dossier",
            aim: "Négocier" as const,
            present: true,
          },
        ]
      : [];
  });
  if (pair.length === 2) {
    const m = draftMeeting(b);
    m.seats = pair;
    m.frame = { path: w.path, at: e.at, tick: e.tick };
    m.title = "Entretien privé · " + e.at;
    m.topic = topic;
    m.bonds = baseline(b, m);
    const archived = pair.some(
      (seat) => !agents.some((c) => c.id === seat.who),
    );
    for (const l of e.lines) {
      const aside = {
        kind: "Aparté" as const,
        audience: pair.map((c) => c.who),
        speaker: l.speaker,
        text: l.text,
        cause: topic,
      };
      // A simulated life has a name and a seat, but no author-created character sheet yet.
      m.events.push(
        archived
          ? {
              ...aside,
              id: uuid(),
              target: "",
              emotion: "Calme",
              action: "Aparté",
              fact: "",
              reactions: [],
            }
          : record(b, m, aside),
      );
    }
    e.meeting = m.id;
    b.meetings.push(m);
    if (e.affair) e.affair.deliberation = m.events.length;
  }
}
