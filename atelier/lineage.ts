import { memory as ancestralMemory } from "./familyMemory";
import type { World, Incident } from "./worldModel";
import { member, type House, type Life } from "./societyModel";
import { law, type Law, type Deed, type Claim } from "./dynastyModel";
import {
  type State,
  age,
  rule,
  citizen,
  norm,
  roster,
  living,
  childrenOf,
  trait,
} from "./society";

function blank() {
  return {
    laws: new Map<string, Law>(),
    blood: new Map<string, string[]>(),
    adoptions: new Map<string, Deed[]>(),
    sealed: new Set<string>(),
    renounced: new Set<string>(),
    unions: new Map<string, Deed>(),
    formerOfficers: new Map<
      string,
      { id: string; role: string; influence: number }
    >(),
    regents: new Map<string, Deed>(),
    disputes: new Map<string, Incident>(),
    vacancies: new Map<string, string>(),
    pretenders: new Map<string, Incident>(),
    offices: new Map<string, Deed>(),
    relations: new Map<string, Incident>(),
    widow: new Map<string, string>(),
    wards: new Map<string, string>(),
    joined: new Map<string, Set<string>>(),
  };
}
type Ledger = ReturnType<typeof blank>;
const registries = new WeakMap<State, Ledger>();
export function ledger(s: State) {
  let r = registries.get(s);
  if (!r) {
    r = blank();
    registries.set(s, r);
  }
  return r;
}
export const pair = (a: string, b: string) => JSON.stringify([a, b].sort());
const ordinary = law.parse({});
export function policy(s: State, h: House): Law {
  return (
    ledger(s).laws.get(h.id) ??
    (h.system === "Patriarcat" || h.system === "Matriarcat"
      ? { ...ordinary, system: h.system }
      : h.system === "Direction élue"
        ? { ...ordinary, system: "Élection familiale" }
        : ordinary)
  );
}
export const dynastic = (s: State, h: House) =>
  h.family ||
  ledger(s).laws.has(h.id) ||
  ["Héréditaire", "Patriarcat", "Matriarcat"].includes(h.system);
export function origin(s: State, id: string) {
  const p = citizen(s, id);
  return ledger(s).blood.get(id) ?? (!p || p.adopted ? [] : p.parents);
}
export function ancestors(s: State, id: string) {
  const result = new Set([id]);
  for (const key of result)
    for (const par of citizen(s, key)?.parents ?? []) result.add(par);
  return result;
}
export function kin(s: State, a: Life, b: Life) {
  const f = ancestors(s, a.who);
  return [...ancestors(s, b.who)].some((k) => f.has(k));
}
export function free(w: World, s: State, id: string, adult = false) {
  const l = citizen(s, id);
  return (
    !!l &&
    living(l) &&
    !s.absent?.has(id) &&
    !l.protected &&
    !w.people.some((a) => a.who === id && a.protected) &&
    (!adult || age(w, l, s.tick) >= rule(w, l).adult) &&
    !s.houses.some((h) => h.shield && h.members.some((m) => m.who === id))
  );
}
export function entitled(s: State, h: House, id: string) {
  const v = ledger(s);
  if (v.renounced.has(pair(h.id, id))) return false;
  for (const a of v.adoptions.get(id) ?? []) {
    if (a.excluded?.includes(h.id)) return false;
    if (v.sealed.has(id) && a.form === "Secrète" && a.home !== h.id)
      return false;
    if (
      a.home === h.id &&
      a.kind === "Adoption" &&
      a.form !== "Tutelle" &&
      (!policy(s, h).adopt || a.form === "Honorifique")
    )
      return false;
  }
  return true;
}
function join(s: State, h: House, id: string, role: string) {
  if (!h.members.some((m) => m.who === id))
    h.members.push({ ...member(id), role, influence: 15 });
  const v = ledger(s);
  if (!v.joined.has(id)) v.joined.set(id, new Set());
  v.joined.get(id)!.add(h.id);
}
// Only recorded outcomes change reconstructed kinship. Historical cursors use a new registry.
export function applyDeed(
  s: State,
  e: Incident,
  h: House,
  remember: (p: Life) => void,
) {
  const d = e.dyn!,
    v = ledger(s),
    who = d.who || "",
    to = d.to || "";
  const child = citizen(s, to),
    actor = citizen(s, who);
  if (d.kind === "Loi" && d.law) v.laws.set(h.id, d.law);
  if (d.kind === "Renonciation") v.renounced.add(pair(h.id, who));
  if (d.kind === "Révélation") v.sealed.delete(who);
  if (d.kind === "Union" && child && actor) {
    actor.partner = to;
    child.partner = who;
    v.unions.set(who, d);
    v.unions.set(to, d);
  }
  if (d.kind === "Séparation") {
    v.unions.delete(who);
    v.unions.delete(to);
  }
  if ((d.kind === "Adoption" || d.kind === "Naissance") && child) {
    if (d.form === "Tutelle") {
      v.wards.set(to, who);
      return;
    }
    if (d.kind === "Adoption") {
      if (!v.blood.has(to)) v.blood.set(to, origin(s, to).slice());
      if (d.form === "Secrète") v.sealed.add(to);
      if (d.form !== "Honorifique") {
        child.adopted = true;
        if (!child.parents.includes(who)) {
          child.parents.push(who);
          remember(child);
        }
      }
    }
    const list = v.adoptions.get(to) ?? [];
    list.push(d);
    v.adoptions.set(to, list);
    for (const house of s.houses) {
      if (d.affiliations?.includes(house.id))
        join(s, house, to, d.form ?? "Descendance");
    }
  }
  if (d.kind === "Patrimoine" && actor) {
    if (actor.partner) v.widow.set(who, actor.partner);
    v.unions.delete(actor.partner);
    v.unions.delete(who);
    for (const g of s.houses) if (g.leader === who) v.vacancies.set(g.id, who);
    if (d.shares?.length) {
      for (const x of d.shares) {
        const p = citizen(s, x.id);
        if (p && x.id !== who) {
          const n = Math.min(actor.wealth, x.amount);
          p.wealth += n;
          actor.wealth -= n;
        }
      }
    }
    for (const [house, old] of v.pretenders)
      if (old.dyn?.rival === who) {
        const next = d.rival;
        if (next)
          v.pretenders.set(house, { ...old, dyn: { ...old.dyn, rival: next } });
        else v.pretenders.delete(house);
      }
  }
  if (d.kind === "Contestation" || d.kind === "Revendication")
    v.disputes.set(h.id, e);
  if (["Succession", "Verdict", "Majorité", "Régence"].includes(d.kind)) {
    v.disputes.delete(h.id);
    v.vacancies.delete(h.id);
    if (d.kind === "Régence") v.regents.set(h.id, d);
    else v.regents.delete(h.id);
    const last = v.offices.get(h.id),
      previous = v.formerOfficers.get(h.id);
    if (previous) {
      const old = h.members.find((m) => m.who === previous.id);
      if (old && ["Codirection", "Commandement"].includes(old.role)) {
        old.role = previous.role;
        old.influence = previous.influence;
      }
      v.formerOfficers.delete(h.id);
    }
    v.offices.set(h.id, d);
    if (who) join(s, h, who, "Direction");
    if (
      d.rival &&
      d.kind === "Verdict" &&
      !["Accord", "Partage", "Codirection", "Réunification"].includes(d.choice!)
    )
      v.pretenders.set(h.id, e);
    else if (d.kind === "Verdict") v.pretenders.delete(h.id);
    if (d.choice === "Exil" && d.rival) v.renounced.add(pair(h.id, d.rival!));
    if (d.office) {
      if (d.choice === "Codirection") join(s, h, d.office, "Membre");
      const officer = h.members.find((m) => m.who === d.office);
      if (officer) {
        v.formerOfficers.set(h.id, {
          id: d.office,
          role: officer.role,
          influence: officer.influence,
        });
        officer.role =
          d.choice === "Codirection" ? "Codirection" : "Commandement";
        officer.influence = Math.max(80, officer.influence);
      }
    }
    if (d.keeper)
      for (const r of h.records)
        if (
          !r.lost &&
          (!r.keeper || r.keeper === d.former || r.keeper === last?.keeper)
        )
          r.keeper = d.keeper;
    if (d.choice === "Partage" && d.rival && actor) {
      const p = citizen(s, d.rival);
      if (p) {
        const n = Math.floor(actor.wealth / 2);
        actor.wealth -= n;
        p.wealth += n;
      }
    }
  }
  if (
    d.other &&
    d.other !== h.id &&
    ["Verdict", "Union", "Ralliement", "Séparation"].includes(d.kind)
  )
    v.relations.set(pair(h.id, d.other), e);
}
export function rank(
  w: World,
  s: State,
  h: House,
  former: string,
  nominees: Iterable<string> = [],
): Claim[] {
  h = s.houses.find((g) => g.id === h.id) ?? h;
  const v = ledger(s),
    l = policy(s, h),
    prev = citizen(s, former);
  const spouse = prev?.partner || v.widow.get(former);
  const members = roster(s, h),
    seats = new Map(members.map((m) => [m.who, m]));
  const people = new Set(seats.keys());
  if (l.spouse && spouse) people.add(spouse);
  const branch = new Set<string>();
  if (l.branch)
    for (const rel of s.links) {
      if (rel.kind === "Branche" && rel.from === h.id) {
        const g = s.houses.find((x) => x.id === rel.to && x.enabled);
        if (g)
          for (const m of roster(s, g)) {
            branch.add(m.who);
            people.add(m.who);
          }
      }
    }
  const heir = v.pretenders.get(h.id)?.dyn?.rival;
  if (heir) people.add(heir);
  const strangers = new Set<string>();
  for (const id of nominees)
    if (!people.has(id)) {
      people.add(id);
      strangers.add(id);
    }
  const publicNames = w.heritage
    ? ancestralMemory(w, s.tick).people
    : undefined;
  const out: Claim[] = [];
  for (const id of people) {
    const p = citizen(s, id);
    if (
      !p ||
      id === former ||
      !free(w, s, id) ||
      !entitled(s, h, id) ||
      !rule(w, p).inherit ||
      (!l.multiple &&
        s.houses.some((g) => g.id !== h.id && g.leader === id && g.enabled))
    )
      continue;
    if (spouse === id && !l.spouse) continue;
    if (
      p.adopted &&
      !l.adopt &&
      p.parents.includes(former) &&
      !origin(s, id).includes(former)
    )
      continue;
    const m = seats.get(id),
      years = age(w, p, s.tick),
      direct = p.parents.includes(former);
    const title = !!l.testament && l.will === id,
      designated = h.heir === id;
    const back = s.houses.filter(
      (g) =>
        g.id !== h.id &&
        g.enabled &&
        !g.shield &&
        g.members.some((x) => x.who === id),
    );
    const backer = back.find((x) => x.family) ?? back[0];
    const legitimacy = strangers.has(id)
      ? 15
      : title
        ? 100
        : direct
          ? 95
          : designated
            ? 85
            : branch.has(id)
              ? 78
              : spouse === id
                ? 72
                : id === heir
                  ? 65
                  : 45;
    const name = publicNames?.get(id);
    const support = norm(
      Math.round(
        ((name?.family ?? 50) - 50) * 0.35 +
          (m?.loyalty ?? 2) * 11 +
          (m?.influence ?? 15) * 0.4 +
          back.length * 4,
      ),
    );
    const army = norm(
      Math.round(
        (backer?.stock.Armée ?? 0) * 0.5 +
          (m?.influence ?? 20) * 0.4 +
          p.ambition * 5,
      ),
    );
    const money = norm(p.wealth),
      ambition = p.ambition * 20,
      popularity = norm(
        12 * p.honor +
          Math.floor(support * 0.4) +
          Math.trunc(((name?.local ?? 50) - 50) / 3),
      );
    const merit = popularity + army + money;
    const family = direct
      ? 4000000
      : branch.has(id)
        ? 3000000
        : spouse === id
          ? 2500000
          : id === heir
            ? 2000000
            : 0;
    let score = family + Math.min(999999, years);
    switch (l.system) {
      case "Ultimogéniture":
        score = family + 1000000 - Math.min(999999, years);
        break;
      case "Matriarcat":
      case "Patriarcat":
        if (p.sex === (l.system === "Matriarcat" ? "Femme" : "Homme"))
          score += 6000000;
        break;
      case "Méritocratie":
        score = merit;
        break;
      case "Élection familiale":
        score = 2 * support + popularity;
        break;
      case "Désignation":
        if (designated) score += 6000000;
        break;
      case "Personnalisé":
        score =
          l.blood * legitimacy + (l.merit * merit) / 3 + l.support * support;
        break;
    }
    if (title) score += 20000000;
    const reason = [
      title ? "Testament" : "",
      designated ? "Désignation" : "",
      direct
        ? origin(s, id).includes(former)
          ? "Filiation d’origine"
          : "Adoption"
        : branch.has(id)
          ? "Branche cadette"
          : spouse === id
            ? "Conjoint"
            : id === heir
              ? "Droit transmis"
              : strangers.has(id)
                ? "Candidature extérieure"
                : "Conseil",
      l.system,
    ]
      .filter(Boolean)
      .join(" · ");
    out.push({
      id,
      reason,
      minor: years < rule(w, p).adult,
      legitimacy,
      support,
      army,
      money,
      ambition,
      popularity,
      score: Math.round(score),
      backer: backer?.id ?? "",
    });
  }
  return out.sort(
    (a, b) =>
      b.score - a.score || b.legitimacy - a.legitimacy || b.support - a.support,
  );
}
export function estate(w: World, s: State, h: House, p: Life) {
  const l = policy(s, h);
  const direct = childrenOf(s, p.who).filter(
    (x) =>
      free(w, s, x.who) &&
      entitled(s, h, x.who) &&
      rule(w, x).inherit &&
      (l.adopt || origin(s, x.who).includes(p.who)),
  );
  const pool = rank(w, s, h, p.who);
  const recipients = pool
    .filter((x) => direct.some((c) => c.who === x.id))
    .map((c) => c.id);
  for (const c of direct)
    if (!recipients.includes(c.who)) recipients.push(c.who);
  if (!recipients.length) recipients.push(...pool.map((c) => c.id));
  const specified =
    l.testament && pool.some((c) => c.id === l.property) ? l.property : "";
  const selected = specified
    ? [specified]
    : l.system === "Partage"
      ? recipients
      : recipients.slice(0, 1);
  return selected.map((id, i) => ({
    id,
    amount:
      Math.floor(p.wealth / selected.length) +
      Number(i < p.wealth % selected.length),
  }));
}
export function consent(w: World, s: State, p: Life) {
  return (
    p.honor +
    3 +
    (s.houses.flatMap((h) => h.members).find((m) => m.who === p.who)?.loyalty ??
      3) -
    p.ambition -
    (w.people.find((a) => a.who === p.who)?.protected ? 20 : 0)
  );
}
export const hostility = (h: House) =>
  trait(h, "Agressivité") + trait(h, "Ambition");
