import { age, snapshot, personName, childrenOf } from "./society";
import { newCard, type Book } from "./model";
import { profile, dayAt } from "./worldModel";
import { baseline, draftMeeting, invitation } from "./round";
import { type World, type Incident } from "./worldModel";
import { type State, living, valid, elapsedYears, citizen } from "./society";
import { type Mark, activeAt, imprints } from "./scarMemory";

export function traces(w: World, tick = w.tick): Mark[] {
  const result: Mark[] = [];
  for (const e of w.log) {
    if (e.tick >= tick) break;
    if (valid(e) && e.scars) for (const t of e.scars) result.push({ e, t });
  }
  return result;
}
export function surviving(w: World, s: State) {
  const year = elapsedYears(w, s.tick),
    v = imprints(w, s.tick);
  const current = new Set(
    [...v.parties.values(), ...v.policies.values()].map((m) => m.t),
  );
  return ({ t }: Mark) => {
    if (!activeAt(t, year)) return false;
    if (t.who) {
      const person = citizen(s, t.who);
      if (
        !person ||
        !living(person) ||
        t.choice === "Ignorer" ||
        t.kind === "Retour"
      )
        return false;
      if (t.status === "Captivité" || t.status === "Disparition")
        return v.missing.get(t.who)?.t === t;
      return true;
    }
    return current.has(t);
  };
}
export function statistics(w: World, s: State, marks = traces(w, s.tick)) {
  const transfers = marks.filter((m) => m.t.kind === "Transmission");
  return {
    destins: new Set(
      marks.filter((m) => m.t.kind === "Destin").map((m) => m.t.who),
    ).size,
    familles: new Set(
      marks.filter((m) => m.t.kin && m.t.generation).map((m) => m.t.kin),
    ).size,
    transmissions: transfers.length,
    générations: transfers.reduce(
      (n, m) => Math.max(n, m.t.generation ?? 0),
      0,
    ),
    convictions: marks.filter((m) => m.t.conviction && m.t.kind === "Destin")
      .length,
    réconciliations: marks.filter((m) => m.t.kind === "Réconciliation").length,
    branches: w.log.filter(
      (e) => e.tick < s.tick && valid(e) && e.affair?.split,
    ).length,
    extinctions: w.log.filter(
      (e) => e.tick < s.tick && valid(e) && e.act === "Extinction",
    ).length,
    archives: marks.filter((m) => m.t.kind === "Archives").length,
    actives: marks.filter(surviving(w, s)).length,
  };
}
// A single assessment can carry legacies from several unrelated people.
// Only follow the witness who actually handed this account down.
export function inheritanceChain(w: World, list: Mark[], tick: number) {
  const sources = new Map<string, Incident>();
  for (const e of w.log) {
    if (e.tick >= tick) break;
    if (valid(e) && !e.private && e.scars) sources.set(e.id, e);
  }
  const selection = new Set(
    list.filter(({ e }) => sources.has(e.id)).map((m) => m.t),
  );
  for (const t of selection) {
    if (!t.from) continue;
    const parent = sources
      .get(t.source)
      ?.scars?.find((x) => x.who === t.from && x.root === t.root);
    if (parent) selection.add(parent);
  }
  return [...selection];
}
export const relatedEvents = (
  w: World,
  list: Mark[],
  tick: number,
  chain = inheritanceChain(w, list, tick),
) => {
  const keep = new Set(
    list
      .filter(({ e }) => e.tick < tick && !e.private && valid(e))
      .map(({ e }) => e.id),
  );
  for (const t of chain) {
    keep.add(t.root);
    keep.add(t.source);
  }
  return w.log.filter(
    (e: Incident) => e.tick < tick && valid(e) && !e.private && keep.has(e.id),
  );
};

export function promote(b: Book, w: World, person: string, s = snapshot(w)) {
  const l = s.lives.find((p) => p.who === person);
  if (
    !l ||
    l.born === undefined ||
    !living(l) ||
    w.society.promotions.some((p) => p.person === person)
  )
    return;
  const c = b.cards.find((c) => c.id === person) || newCard(l.name);
  if (c.id !== person) {
    c.id = person;
    c.fields[1].value = l.name;
    c.fields[2].value = l.race;
    c.fields[3].value = String(age(w, l));
    c.story.since = dayAt(w, l.born);
    c.traits.Honneur = l.honor;
    c.traits.Ambition = l.ambition;
    c.identity.sex = l.sex;
    c.note = [l.education, ...l.parents.map((k) => personName(s, k))].join(
      " · ",
    );
    b.cards.push(c);
  }
  if (!w.people.some((a) => a.who === c.id)) w.people.push(profile(c.id));
  w.society.promotions.push({ person, card: c.id, tick: w.tick });
}
export function descendants(s: State, who: string) {
  const ids = new Set([who]);
  for (const key of ids)
    for (const child of childrenOf(s, key)) ids.add(child.who);
  return ids;
}
export function eligible(b: Book, s: State, id: string) {
  const c = b.cards.find((c) => c.id === id),
    p = citizen(s, id);
  return (
    p && living(p) && !s.absent?.has(id) && (c ? c.agent : p.born !== undefined)
  );
}
export function reunion(b: Book, w: World, ids: string[], title: string) {
  if (!w.tick || w.pending) return;
  const s = snapshot(w);
  const invited = [...new Set(ids)]
    .filter((id) => eligible(b, s, id))
    .slice(0, 6);
  if (invited.length < 2) return;
  const m = draftMeeting(b);
  m.seats = invited.map((id) => {
    promote(b, w, id, s);
    return invitation(b.cards.find((c) => c.id === id)!);
  });
  m.title = title;
  m.topic = "Que vous ont raconté vos proches sur les conflits du passé ?";
  m.frame = { path: w.path, at: dayAt(w, w.tick - 1), tick: w.tick - 1 };
  m.bonds = baseline(b, m);
  b.meetings.push(m);
  return m.id;
}
