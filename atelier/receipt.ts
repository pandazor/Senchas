import { type Book, type Change, id } from "./model";
import { createChange } from "./evolution";
export function extendable(b: Book) {
  return (
    b.clock === "Jour" &&
    b.cards.some((c) => c.name === "Dagna") &&
    b.cards.some((c) => c.name === "Nélo") &&
    b.timeline.some((e) => e.at === 9 && e.title === "La confrontation") &&
    !b.timeline.some((e) => e.title === "Une seconde livraison") &&
    !b.tracks.some((t) => t.id === "dur-1")
  );
}
export function extendReceipt(b: Book) {
  if (!extendable(b)) return;
  const a = b.cards.find((c) => c.name === "Dagna")!,
    n = b.cards.find((c) => c.name === "Nélo")!;
  for (const [at, title, text] of [
    [
      10,
      "La promesse",
      "Nélo s’engage à retrouver la caisse avant la fin du jour 14.",
    ],
    [12, "Les voix du quai", "Une rumeur de contrebande circule au port."],
    [
      14,
      "Le quai vide",
      "Nélo n’est pas rentré à la fermeture du dispensaire.",
    ],
    [17, "Le mandat", "Dagna apprend que les douaniers ont arrêté Nélo."],
    [
      20,
      "Le retour",
      "Nélo revient et explique ce qui est arrivé. La version dépend du parcours choisi.",
    ],
    [
      30,
      "Une seconde livraison",
      "Nélo propose un nouveau transport clandestin à Dagna.",
    ],
  ] as const) {
    b.timeline.push({
      id: id(),
      period: 0,
      at,
      title,
      text,
      place: "Dûr",
      moment: "",
      reveal: at,
    });
  }
  const common: Change[] = [];
  function event(
    at: number,
    kind: Change["kind"],
    text: string,
    extra: Partial<Change> = {},
  ) {
    return createChange(a.id, at, kind, {
      other: n.id,
      source: b.timeline.find((e) => e.at === at)?.title,
      reason: "Le reçu de Dûr",
      status: "Retenu",
      text,
      ...extra,
    });
  }
  const promise = event(10, "Engagement", "Retrouver la huitième caisse", {
    who: n.id,
    other: a.id,
    due: 14,
    importance: 5,
    share: "Duo",
  });
  common.push(
    promise,
    event(
      12,
      "Souvenir",
      "Sur le quai, on raconte que Nélo vend des médicaments en contrebande. Je ne sais pas qui a lancé cette histoire.",
      { confidence: 1, emotion: "Inquiétude", share: "Duo" },
    ),
    event(
      14,
      "Souvenir",
      "J’ai attendu sa barque jusqu’à ce que les lanternes s’éteignent.",
      { emotion: "Tristesse", share: "Duo", intensity: 4 },
    ),
    event(14, "Sentiment", "Il ne s’est pas présenté au rendez-vous.", {
      axis: "Confiance",
      delta: -80,
    }),
    event(
      14,
      "Souvenir",
      "Les douaniers m’ont retenu au quai. J’ai demandé qu’on prévienne le dispensaire.",
      {
        who: n.id,
        other: a.id,
        emotion: "Inquiétude",
        share: "Privé",
        intensity: 4,
      },
    ),
    event(
      17,
      "Souvenir",
      "Une douanière a reconnu devant moi que Nélo était en état d’arrestation.",
      { emotion: "Surprise", confidence: 5, share: "Duo" },
    ),
    event(17, "Sentiment", "Je l’ai jugé trop vite.", {
      axis: "Empathie",
      delta: 60,
    }),
  );
  const endings = [
    [
      "Le détour",
      "J’ai laissé la caisse à une infirmerie de mineurs, sans autorisation. La douane m’a arrêté au retour.",
      "Il a sauvé des enfants à la mine. Il aurait pu me prévenir.",
      "Pardonnée",
      210,
      100,
      "Je peux vous confier la livraison. Cette fois, laissez-moi le nom de la personne qui reçoit les caisses.",
    ],
    [
      "Le marché",
      "J’ai vendu la caisse pour payer les dettes de mon frère. Je vous ai menti.",
      "Il a vendu nos médicaments et m’a laissé compter les pansements.",
      "Rompue",
      -260,
      -350,
      "Une livraison clandestine avec vous ? Non. Posez les clés du dépôt sur la table.",
    ],
    [
      "Le double scellé",
      "La douane avait saisi la caisse avant mon départ. Voici la mainlevée. J’ai enfin retrouvé la caisse.",
      "J’ai reconnu le sceau de la douane sur la caisse rapportée par Nélo.",
      "Tenue",
      410,
      140,
      "J’accepte cette livraison si nous vérifions les deux scellés ensemble.",
    ],
  ] as const;
  const initial = structuredClone(b.tracks[0].rows);
  endings.forEach(
    ([name, confession, belief, issue, trust, respect, reply], index) => {
      const track =
        index === 0
          ? b.tracks[0]
          : { id: "dur-" + index, name, rows: structuredClone(initial) };
      if (index === 0) track.name = name;
      else b.tracks.push(track);
      track.rows.push(
        ...structuredClone(common),
        event(20, "Souvenir", confession, {
          who: n.id,
          other: a.id,
          share: "Duo",
          confidence: 5,
          fixed: true,
        }),
        event(20, "Souvenir", belief, {
          share: "Duo",
          quote: confession,
          emotion: trust < 0 ? "Colère" : "Surprise",
          confidence: 4,
          fixed: true,
          importance: 5,
          memory: "Relationnelle",
        }),
        event(20, "Issue", issue, { ref: promise.id, quote: confession }),
        event(
          20,
          "Sentiment",
          trust < 0
            ? "J’ai peur de la décevoir à nouveau."
            : "Elle a pris le temps de m’écouter avant de juger.",
          {
            who: n.id,
            other: a.id,
            axis: trust < 0 ? "Peur" : "Respect",
            delta: trust < 0 ? 150 : 60,
          },
        ),
        event(20, "Sentiment", belief, {
          axis: "Confiance",
          delta: trust,
          quote: confession,
        }),
        event(20, "Sentiment", belief, {
          axis: "Respect",
          delta: respect,
          quote: confession,
        }),
        event(
          30,
          "Souvenir",
          "Je vous propose une seconde livraison clandestine. Pouvez-vous encore me faire confiance ?",
          { who: n.id, other: a.id, share: "Duo", confidence: 5 },
        ),
        event(30, "Souvenir", reply, {
          memory: "Conviction",
          emotion: trust < 0 ? "Colère" : "Calme",
          share: "Duo",
          confidence: 5,
          importance: 5,
          reason: "Réaction d’exemple, modifiable dans le journal.",
        }),
      );
    },
  );
}
