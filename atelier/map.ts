import type { Book, MapView, Scene } from "./model";
function participants(s: Scene) {
  return [
    ...s.participants,
    ...s.lines.map((l) => l.speaker),
    ...s.choices.flatMap((c) => [
      ...c.lines.map((l) => l.speaker),
      ...c.learn.map((a) => a.who),
    ]),
  ];
}
export function network(book: Book, v: MapView) {
  const during = (x: { since?: number; until?: number }) =>
    !v.period ||
    ((!x.since || x.since <= v.period) && (!x.until || x.until >= v.period));
  const relations = book.links.filter(
    (l) =>
      during(l) &&
      (!v.relation || v.relation === l.label) &&
      (!v.pov || !l.secret || l.witnesses?.includes(v.pov)),
  );
  const scenes = new Set([v.scene]);
  if (v.preset === "Intrigue") {
    // Composante connexe des renvois narratifs explicites.
    let n = 0;
    while (n !== scenes.size) {
      n = scenes.size;
      for (const s of book.scenes) {
        const adjacent = [
          s.id,
          s.after,
          ...s.choices.map((c) => c.next),
        ].filter(Boolean);
        if (adjacent.some((k) => scenes.has(k)))
          adjacent.forEach((k) => scenes.add(k));
      }
    }
  }
  const involved = new Set(
    book.scenes.filter((s) => scenes.has(s.id)).flatMap(participants),
  );
  const neighbours = new Set([
    v.focus,
    ...relations
      .filter((l) => l.from === v.focus || l.to === v.focus)
      .flatMap((l) => [l.from, l.to]),
  ]);
  const cards = book.cards.filter((c) => {
    if (!during(c)) return false;
    if (c.kind === "Personnage" && !v.ranks.includes(c.rank || "Principal"))
      return false;
    switch (v.preset) {
      case "Géopolitique":
        return /^(pays|territoire|civilisation|faction|institution|famille|clan|guilde|empire|royaume|gouvernement|organisation|nation|fédération|consortium|alliance)s?$/i.test(
          c.kind.trim(),
        );
      case "Institutions":
        return /^(faction|institution|guilde|entreprise|gouvernement|organisation|consortium|banque)s?$/i.test(
          c.kind.trim(),
        );
      case "Dynasties":
        return /^(famille|clan|personnage|dynastie)s?$/i.test(c.kind.trim());
      case "Personnages":
        return c.kind === "Personnage";
      case "Quête":
      case "Intrigue":
        return involved.has(c.id);
      case "Proximité":
        return neighbours.has(c.id);
      case "Personnalisée":
        return v.types.includes(c.kind);
      default:
        return true;
    }
  });
  const ids = new Set(cards.map((n) => n.id));
  const links = relations.filter((l) => ids.has(l.from) && ids.has(l.to));
  return { cards, links };
}
