import {
  id,
  nextScene,
  allowed,
  usable,
  type Book,
  type Choice,
  type Scene,
} from "./model";

export type Campaign = NonNullable<Book["campaigns"]>[number];
export type Quest = Campaign["quests"][number];

// Les opérations de Scènes écrivent dans les scènes, les groupes et, en cas
// de suppression, les références des rencontres et les vues de la carte.
// Les gros journaux restent partagés en lecture avec la version annulable.
export function sceneDraft(b: Book): Book {
  return {
    ...b,
    scenes: structuredClone(b.scenes),
    ...(b.campaigns ? { campaigns: structuredClone(b.campaigns) } : {}),
    meetings: b.meetings.map((m) => ({ ...m })),
    views: b.views.slice(),
  };
}

// Le premier élément est l’entrée. L’ordre ne crée jamais de transition implicite.
export function first<T>(list: T[], item: T) {
  const i = list.indexOf(item);
  if (i > 0) list.unshift(...list.splice(i, 1));
}
export function assign(b: Book, scene: string, quest: string) {
  let target: Quest | undefined;
  for (const g of b.campaigns ?? [])
    for (const q of g.quests) {
      if (q.id === quest) target = q;
      else q.scenes = q.scenes.filter((s) => s !== scene);
    }
  if (target && !target.scenes.includes(scene)) target.scenes.push(scene);
}
export function addQuest(g: Campaign, s?: Scene) {
  const q: Quest = {
    id: id(),
    title: s?.title || "Nouvelle quête",
    scenes: s ? [s.id] : [],
  };
  g.quests.push(q);
  return q;
}
export function createCampaign(b: Book, s: Scene, title = b.title) {
  if (b.format < 21) b.format = 21;
  assign(b, s.id, "");
  const g: Campaign = { id: id(), title, quests: [] };
  addQuest(g, s);
  (b.campaigns ??= []).push(g);
  return g;
}
export function ending(b: Book, c: Choice, route: string) {
  if (route === "@end") {
    if (b.format < 21) b.format = 21;
    c.end = true;
    c.next = "";
  } else {
    delete c.end;
    c.next = route;
  }
}
export const campaignOf = (b: Book, scene: string) =>
  b.campaigns?.find((g) => g.quests.some((q) => q.scenes.includes(scene)));
export const questOf = (g: Campaign | undefined, scene: string) =>
  g?.quests.find((q) => q.scenes.includes(scene));
export const opening = (g: Campaign) => g.quests[0]?.scenes[0];
export const initialGoods = 20;

type Issue = {
  kind:
    | "empty"
    | "entry"
    | "ambiguous"
    | "outside"
    | "condition"
    | "unreachable"
    | "loop"
    | "blocked"
    | "limit"
    | "text";
  scene: string;
  message: string;
};
type State = {
  scene: Scene;
  flags: string[];
  done: string[];
  stock: number;
  prev: number[];
  out: number[];
  end: boolean;
};

// Explore des états de lecture et non l’union des indices des branches.
// Seuls les prérequis effectivement lus peuvent distinguer deux historiques.
export function audit(b: Book, g: Campaign, limit = 4096): Issue[] {
  const issues: Issue[] = [],
    seen = new Set<string>();
  function warn(kind: Issue["kind"], scene: string, message: string) {
    const key = JSON.stringify([scene, kind, message]);
    if (seen.has(key)) return;
    seen.add(key);
    issues.push({ kind, scene, message });
  }
  const byId = new Map(b.scenes.map((s) => [s.id, s])),
    members = new Set(g.quests.flatMap((q) => q.scenes));
  const scenes = [...members].map((k) => byId.get(k)!).filter(Boolean);
  const needed = new Set(
    scenes.flatMap((s) => [
      ...s.when,
      ...s.choices.flatMap((c) => c.need.flat()),
    ]),
  );
  const prior = new Set(scenes.map((s) => s.after).filter(Boolean));
  const routes = new Map<Choice, Scene | undefined>();
  const root = opening(g);
  for (const q of g.quests)
    if (!q.scenes.length) warn("empty", root || "", "Quête vide · " + q.title);
  for (const s of scenes) {
    if (!s.title.trim() || !s.body.trim())
      warn("text", s.id, "Titre ou récit manquant.");
    if (!s.choices.length)
      warn("empty", s.id, "Aucun choix pour sortir de cette scène.");
    if (
      s.choices.some((c) => !c.next && !c.end) &&
      b.scenes.filter((t) => t.after === s.id && t.chapter > 0).length > 1
    )
      warn(
        "ambiguous",
        s.id,
        "Plusieurs suites communes. Désignez la scène de chaque choix.",
      );
    for (const c of s.choices) {
      if (!c.label.trim() || !c.result.trim())
        warn("text", s.id, "Choix ou conséquence à compléter.");
      const n = nextScene(b, s, c);
      routes.set(c, n);
      if (n && !members.has(n.id))
        warn(
          "outside",
          s.id,
          "Hors campagne · " + n.title + " (« " + c.label + " »).",
        );
    }
  }
  if (!root || !byId.has(root)) return issues;
  const states: State[] = [],
    index = new Map<string, number>(),
    visited = new Set<string>(),
    taken = new Set<Choice>();
  let cutoff = false;
  function enter(
    scene: Scene,
    flags: string[],
    done: string[],
    stock: number,
    from?: number,
  ) {
    if (
      (scene.after && !done.includes(scene.after)) ||
      !allowed([scene.when], flags)
    )
      return false;
    const key = JSON.stringify([scene.id, flags, done, stock]);
    let i = index.get(key);
    if (i === undefined) {
      if (states.length >= limit) {
        cutoff = true;
        return;
      }
      i = states.length;
      index.set(key, i);
      visited.add(scene.id);
      states.push({ scene, flags, done, stock, prev: [], out: [], end: false });
    }
    if (from !== undefined) {
      states[from].out.push(i);
      states[i].prev.push(from);
    }
    return true;
  }
  enter(byId.get(root)!, [], [], initialGoods);
  for (let i = 0; i < states.length && !cutoff; i++) {
    const st = states[i],
      s = st.scene;
    const done =
      prior.has(s.id) && !st.done.includes(s.id)
        ? [...st.done, s.id].sort()
        : st.done;
    for (const c of s.choices) {
      if (!usable(c, st.flags, st.stock)) continue;
      taken.add(c);
      const n = routes.get(c);
      if (!n || !members.has(n.id)) {
        st.end = true;
        continue;
      }
      const flags = [
        ...new Set([...st.flags, ...c.set.filter((k) => needed.has(k))]),
      ].sort();
      if (enter(n, flags, done, st.stock - c.cost, i) === false)
        warn(
          "entry",
          s.id,
          "« " +
            c.label +
            " » mène à « " +
            n.title +
            " » sans ses prérequis dans au moins un parcours.",
        );
    }
  }
  if (cutoff) {
    warn(
      "limit",
      root,
      "Analyse partielle · " +
        limit +
        " états explorés. Réduisez le nombre de combinaisons pour conclure.",
    );
    return issues;
  }
  const attempted = new Set([root]);
  for (const c of taken) {
    const n = routes.get(c);
    if (n) attempted.add(n.id);
  }
  for (const s of scenes) {
    if (!visited.has(s.id)) {
      if (attempted.has(s.id))
        warn(
          "entry",
          s.id,
          "Prérequis d’entrée absents sur tous les chemins. Vérifiez la scène précédente et les conditions.",
        );
      else warn("unreachable", s.id, "Scène inaccessible depuis le départ.");
    } else
      for (const c of s.choices)
        if (!taken.has(c))
          warn(
            "condition",
            s.id,
            "« " +
              c.label +
              " » inaccessible. Vérifiez les conditions et le coût.",
          );
  }
  // Marquage inverse des états depuis lesquels une fin reste possible.
  const exits = new Set<number>();
  states.forEach((s, i) => {
    if (s.end) exits.add(i);
  });
  for (const i of exits) for (const p of states[i].prev) exits.add(p);
  // Détecter les impasses et les retours sur le chemin courant sans récursion.
  const color = new Uint8Array(states.length);
  for (let i = 0; i < states.length; i++) {
    if (exits.has(i) || color[i]) continue;
    const stack = [{ i, edge: 0 }];
    color[i] = 1;
    while (stack.length) {
      const top = stack[stack.length - 1],
        s = states[top.i];
      if (!s.out.length)
        warn(
          "blocked",
          s.scene.id,
          "Parcours bloqué dans au moins un contexte atteignable.",
        );
      if (top.edge === s.out.length) {
        color[top.i] = 2;
        stack.pop();
        continue;
      }
      const j = s.out[top.edge++];
      if (color[j] === 1)
        warn(
          "loop",
          states[j].scene.id,
          "Boucle sans issue. Ajoutez une sortie accessible.",
        );
      else if (!color[j]) {
        color[j] = 1;
        stack.push({ i: j, edge: 0 });
      }
    }
  }
  return issues;
}
