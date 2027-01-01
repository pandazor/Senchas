import { type World, type Incident, dayAt, slots, event } from "./worldModel";
import { type Relic, type Move, type Legacy, move } from "./sagaModel";
import { valid, snapshot, living, personName } from "./society";

// Only the original sheet and dated movements are persisted. Possession is not knowledge.
export function objectsAt(w: World, until = w.tick) {
  const map = new Map(
    w.saga.objects
      .filter((r) => r.since <= until)
      .map((r) => [r.id, structuredClone(r)]),
  );
  for (const e of w.log) {
    if (e.tick >= until) break;
    if (!e.moves || !valid(e)) continue;
    for (const m of e.moves) {
      const r = map.get(m.object);
      if (!r || r.destroyed) continue;
      if (m.copy) {
        map.set(m.copy.id, structuredClone(m.copy));
        continue;
      }
      if (m.act === "Lecture") {
        if (!r.known.includes(m.to)) r.known.push(m.to);
        continue;
      }
      if (m.act === "Destruction") {
        r.destroyed = true;
        r.holder = "";
        continue;
      }
      if (m.act === "Héritage") {
        if (r.owner === m.from) r.owner = m.to;
        if (r.holder !== m.from) continue;
      } else if (["Don", "Vente"].includes(m.act)) r.owner = m.to;
      r.holder = m.to;
      r.lost = !m.to;
    }
  }
  return [...map.values()];
}
export function movement(
  w: World,
  r: Relic,
  act: Move["act"],
  to: string,
  content = "",
  from = r.holder,
) {
  const parent =
    w.log
      .slice()
      .reverse()
      .find(
        (e) =>
          valid(e) &&
          e.moves?.some((m) => m.object === r.id || m.copy?.id === r.id),
      )?.id || "";
  const m = move.parse({ object: r.id, act, to, from, parent });
  if (act === "Falsification" || act === "Copie") {
    m.copy = {
      ...r,
      id: crypto.randomUUID(),
      origin: r.id,
      creator: from,
      owner: to,
      holder: to,
      public: false,
      known: [from].filter(Boolean),
      title: (act === "Copie" ? "Copie de " : "Faux · ") + r.title,
      content: act === "Copie" ? r.content : content,
      authenticity: act === "Copie" ? "Copie" : "Faux",
      since: w.tick,
    };
  }
  return m;
}
export function transfer(
  w: World,
  id: string,
  act: Move["act"],
  who: string,
  content = "",
) {
  const r = objectsAt(w).find((o) => o.id === id);
  if (
    !w.saga.enabled ||
    w.pending ||
    w.tick >= slots(w) ||
    !r ||
    r.destroyed ||
    r.lost !== (act === "Redécouverte")
  )
    return;
  const to = ["Destruction", "Perte"].includes(act)
    ? ""
    : act === "Lecture"
      ? r.holder
      : who;
  const s = snapshot(w);
  if (
    !["Destruction", "Perte"].includes(act) &&
    (!to ||
      !(
        s.houses.some((h) => h.id === to && h.enabled) ||
        s.lives.some((l) => l.who === to && living(l)) ||
        (!s.lives.some((l) => l.who === to) &&
          w.people.some((p) => p.who === to && p.enabled))
      ))
  )
    return;
  if (
    (act === "Falsification" && !content.trim()) ||
    (act === "Lecture" && r.known.includes(to))
  )
    return;
  const m = movement(w, r, act, to, content);
  const actor = r.holder || to || r.owner;
  if (!actor) return;
  const witnesses = [actor, to].filter(Boolean);
  w.log.push(
    event.parse({
      id: crypto.randomUUID(),
      at: dayAt(w),
      tick: w.tick,
      kind: "Saga",
      actor,
      target: to === actor ? "" : to,
      act,
      place: "",
      what: r.title,
      why: "Mouvement décidé par l’auteur",
      score: 0,
      major: false,
      private: true,
      result: "Réussite",
      parent: m.parent,
      moves: [m],
      saga: { stage: "Objet", witnesses, object: id },
    }),
  );
  w.tick++;
}
export function inherit(w: World, e: Incident) {
  const from = e.affair?.subject || "";
  if (!from || e.act !== "Décès" || !valid(e) || !w.saga.enabled) return;
  const to = e.affair!.partner,
    objects = objectsAt(w).filter(
      (r) => !r.destroyed && (r.holder === from || r.owner === from),
    );
  if (objects.length)
    e.moves = objects.map((r) => movement(w, r, "Héritage", to, "", from));
  const s = snapshot(w),
    heir = s.lives.find((p) => p.who === to);
  const prior = w.log.flatMap(
    (x) =>
      x.legacies
        ?.filter((l) => l.to === from && l.choice !== "Refuser")
        .map((l) => ({ l, x })) || [],
  );
  const plan = w.log
    .slice()
    .reverse()
    .find(
      (x) =>
        x.kind !== "Auteur" &&
        x.plot?.holder === from &&
        x.plot.knows.includes(from),
    );
  const list: Legacy[] = [];
  function pass(
    subject: string,
    version: string,
    root: string,
    plot: string,
    debt: number,
    reputation: number,
    previous: string,
    generation: number,
    ids: string[],
  ) {
    const n =
      (w.seed +
        e.tick +
        list.length * 17 +
        (heir?.honor || 0) * 13 +
        (heir?.ambition || 0) * 7) %
      10;
    const choice = !heir
      ? "Oubli"
      : n === 0
        ? "Refuser"
        : n < 4
          ? "Enquêter"
          : n < 6 && heir.honor < 4
            ? "Déformer"
            : "Assumer";
    const account =
      choice === "Oubli"
        ? "La tradition orale s’éteint."
        : choice === "Refuser"
          ? "Je ne reprendrai pas cette charge."
          : choice === "Déformer"
            ? "Chez nous, on raconte que " +
              personName(s, from) +
              " a tout sacrifié pour cette cause."
            : choice === "Enquêter"
              ? "À vérifier — " + version.slice(-300)
              : version;
    list.push({
      from,
      to,
      choice,
      root,
      plot,
      subject,
      version: account,
      previous,
      generation,
      objects: ids,
      debts: choice === "Refuser" || !to ? 0 : debt,
      reputation: choice === "Refuser" || !to ? 0 : reputation,
    });
  }
  for (const { l, x } of prior)
    pass(
      l.subject,
      l.version,
      l.root,
      l.plot,
      l.debts,
      l.reputation,
      x.id,
      l.generation + 1,
      l.objects.filter((k) => objects.some((r) => r.id === k)),
    );
  if (objects.length || plan?.plot) {
    const subject =
      objects.map((r) => r.title).join(" · ") ||
      "L’engagement de " + personName(s, from);
    const trace = objects
      .filter((r) => r.known.includes(from))
      .map((r) => r.content)
      .join(" ");
    pass(
      subject,
      trace || plan?.what || "Une pièce sous pli fermé.",
      e.id,
      plan?.plot?.id || "",
      plan?.plot?.spent || 0,
      plan?.plot?.status === "Terminée" ? 2 : plan?.plot?.defector ? -2 : 0,
      plan?.id || "",
      1,
      objects.map((r) => r.id),
    );
  }
  if (list.length) e.legacies = list;
}
export function testimony(w: World, until: number, who: string) {
  const rows = objectsAt(w, until).flatMap((r) =>
    r.public || r.known.includes(who)
      ? [{ text: r.content, allowed: r.public, reason: r.title }]
      : [],
  );
  for (const e of w.log)
    if (e.tick < until)
      for (const l of e.legacies || [])
        if (l.to === who)
          rows.push({
            text: l.version,
            allowed: false,
            reason: "Tradition reçue · " + l.subject,
          });
  return rows;
}
