import { secondEdition } from "./durEdition";
import { freeze } from "./printBook";
import { newFact, uid } from "./continuity";
import { applyText, sequence } from "./manuscript";
import { sourceStamp } from "./narrativeMemory";
import type { Fact } from "./pressModel";

// Les deux copies utilisent le même manuscrit. Les erreurs sont de vrais ajouts
// à la prose et au registre de continuité. Aucun résultat n’est fourni au moteur.
export function pressDemo(final: boolean) {
  const b = secondEdition(),
    m = b.manuscript,
    x = m.press,
    seq = sequence(m);
  b.title =
    "Les mémoires de Dûr · " +
    (final ? "Édition définitive" : "Édition imparfaite");
  for (const d of m.edition.drafts) {
    if (d.page === seq[2].id && d.style !== "Conservatrice") continue;
    const p = seq.find((q) => q.id === d.page)!;
    const tag = p.text.match(/^\*An .+?\*\n\n/)?.[0] || "";
    applyText(p, tag + d.text, "Deuxième édition");
  }
  m.edition.drafts = [];
  m.edition.cards = [];
  m.edition.readings = [];
  m.edition.goals = [];
  x.meta = {
    title: "Les mémoires de Dûr",
    subtitle: "Trois siècles sur le quai",
    author: "Atelier Sillage",
    series: "Chroniques de Dûr",
    edition: final
      ? "Édition définitive de démonstration"
      : "Épreuve de travail",
    audience: "Tout public",
    genre: "Roman de science-fiction",
    lang: "fr",
    volume: "",
    isbn: "",
    rights: "Édition de démonstration · Sillage",
  };
  x.dictionary = "Dûr\nMaëra\nLoïs\nDagna\nNélo";
  const ded = x.layout.find((i) => i.name === "Dédicace")!;
  ded.enabled = true;
  ded.text = "À celles et ceux qui ont laissé une ligne pour le prochain.";
  x.promo = [
    {
      name: "Accroche",
      text: "Sept caisses sur le quai. Huit sur le papier. Trois siècles pour apprendre à compter.",
    },
    {
      name: "Quatrième de couverture",
      text: "Dans la doublure de la blouse de Dagna, Éline trouve un reçu plié en huit. Une ligne attend encore une signature. Du dispensaire aux archives du port, des générations de témoins vont se disputer le droit d’y écrire leur nom.",
    },
    {
      name: "Présentation de la saga",
      text: "La place du huit · Éline découvre le prix de l’anonymat.\nLa maison des copies · Un port entier réclame le droit de témoigner.\nLes deux Loïs · Deux enfants héritent du même prénom et d’une question vieille de deux siècles.",
    },
  ];
  const mystery = m.studio.entries.find(
    (e) => e.title === "La huitième caisse",
  )!;
  x.plots.push(
    {
      id: mystery.id,
      title: mystery.title,
      start: mystery.source,
      end: "",
      category: "Mystère",
      status: "Fin ouverte",
    },
    {
      id: uid(),
      title: "Le bouchon du dispensaire",
      start: seq[93].id,
      end: seq[95].id,
      category: "Fausse piste",
      status: "Fausse piste",
    },
  );
  const fact = (
    i: number,
    family: Fact["family"],
    subject: string,
    attribute: string,
    value: string,
    quote: string,
    kind: Fact["kind"] = "Repère",
  ) => {
    const p = seq[i];
    x.facts.push({
      ...newFact(p),
      family,
      subject,
      attribute,
      value,
      quote,
      kind,
    });
  };
  for (const name of ["Loïs Sorin", "Loïs Lande"])
    fact(
      84,
      "Personnages",
      name,
      "Naissance",
      "Au dispensaire",
      "la même nuit",
    );
  fact(2, "Objets", "La poche", "Détenteur", "Éline", "poche entière");
  fact(
    96,
    "Objets",
    "La poche",
    "Détenteur",
    "Loïs Lande",
    "la poche de Dagna",
    "Évolution",
  );
  fact(
    98,
    "Objets",
    "La poche",
    "Lieu",
    "Chez la voilière",
    "doublure",
    "Évolution",
  );
  fact(
    3,
    "Connaissances",
    "Dagna",
    "Manifeste",
    "En attente de lecture",
    "les caisses",
    "Croyance",
  );
  fact(3, "Objets", "Le reçu", "Déchargement", "Sept caisses", "À sept");
  fact(
    12,
    "Objets",
    "Le reçu",
    "Détenteur",
    "Éline",
    "le reçu de Dagna",
    "Évolution",
  );
  fact(66, "Objets", "Le reçu", "Lecture", "Sana", "Sana lut", "Évolution");
  const pairs: [
    Fact["family"],
    string,
    string,
    number,
    string,
    string,
    number,
    string,
    string,
  ][] = [
    [
      "Objets",
      "La poche",
      "Origine",
      2,
      "Décousue",
      "poche entière",
      96,
      "Jamais détachée",
      "La poche n’avait jamais quitté la blouse de Dagna.",
    ],
    [
      "Personnages",
      "Dagna",
      "Vie",
      0,
      "Décès",
      "Dagna mourut",
      12,
      "Vivante",
      "Dagna les rejoignit sur le quai et demanda sa blouse.",
    ],
    [
      "Chronologie",
      "Le déchargement",
      "Année",
      3,
      "1",
      "An 1",
      15,
      "11",
      "Le débarquement avait eu lieu en l’an onze.",
    ],
    [
      "Connaissances",
      "Éline",
      "Lecture du reçu",
      12,
      "A vu la signature",
      "où elle a signé",
      18,
      "Jamais lu",
      "Éline n’avait encore jamais vu la signature de Dagna.",
    ],
    [
      "Apparence",
      "Nélo",
      "Son huit",
      5,
      "Ronds distincts",
      "ne se touchaient jamais",
      11,
      "Un seul trait",
      "Nélo avait toujours lié les deux boucles de son huit.",
    ],
    [
      "Relations",
      "Célian",
      "Lignée",
      42,
      "Quatrième",
      "quatrième",
      48,
      "Fils unique du premier",
      "Son père avait été le tout premier Célian.",
    ],
    [
      "Objets",
      "La chaise",
      "Prix",
      6,
      "Un sou",
      "un sou",
      36,
      "Gratuite",
      "La chaise avait été donnée au garçon sans qu’il en coûte un sou.",
    ],
    [
      "Intrigues",
      "La douane",
      "Enveloppes",
      12,
      "Deux",
      "deux enveloppes",
      32,
      "Une seule",
      "Maëra était arrivée avec une seule enveloppe le jour du rendez-vous.",
    ],
    [
      "Géographie",
      "La consultation",
      "Lieu du rendez-vous",
      12,
      "Quai",
      "Quai de Dûr",
      27,
      "Tribunal",
      "La consultation des deux enveloppes s’était tenue au tribunal.",
    ],
    [
      "Connaissances",
      "Le mousse",
      "Lettres retirées",
      14,
      "Connaît le E",
      "premier E",
      29,
      "N’a vu aucune lettre",
      "Le mousse jura n’avoir jamais vu de lettre sur la barque.",
    ],
    [
      "Objets",
      "Le tiroir",
      "Destination",
      41,
      "Opinions",
      "tiroir des opinions",
      50,
      "Actes de naissance",
      "Le tiroir avait toujours été réservé aux actes de naissance.",
    ],
    [
      "Personnages",
      "Célian",
      "Vie",
      51,
      "Mort",
      "la mort de Célian",
      63,
      "Vivant",
      "Le quatrième Célian entra demander sa clef.",
    ],
    [
      "Apparence",
      "La clef",
      "Perforation",
      63,
      "Trouée",
      "le trou",
      68,
      "Pleine",
      "Cette même clef, en métal plein, n’avait jamais été percée.",
    ],
    [
      "Intrigues",
      "La fête",
      "Pétitions",
      71,
      "Sept",
      "sept pétitions",
      74,
      "Deux",
      "On n’avait trouvé que deux pétitions dans la caisse de la fête.",
    ],
    [
      "Chronologie",
      "Les deux Loïs",
      "Naissance",
      84,
      "Même nuit",
      "la même nuit",
      92,
      "Deux ans d’écart",
      "Lande avait exactement deux ans de plus que Sorin.",
    ],
    [
      "Relations",
      "Les deux Loïs",
      "Première rencontre",
      89,
      "Enfants",
      "l’autre Loïs",
      97,
      "Adultes",
      "Elles ne s’étaient rencontrées qu’à vingt ans.",
    ],
    [
      "Géographie",
      "Le premier départ",
      "Lieu",
      90,
      "Le port",
      "Le port",
      94,
      "Le lac",
      "Le premier embarquement de Lande avait eu lieu sur un lac de montagne.",
    ],
    [
      "Objets",
      "Le tube",
      "Matière",
      90,
      "Cuivre",
      "tube de cuivre",
      95,
      "Verre",
      "Le tube de la première traversée avait été soufflé dans du verre bleu.",
    ],
    [
      "Personnages",
      "Loïs Sorin",
      "Vie",
      96,
      "Décédée",
      "enterrement",
      101,
      "Vivante",
      "Loïs Sorin, bien vivante, leva la main pour commander une fenêtre.",
    ],
    [
      "Intrigues",
      "Le reçu",
      "Nombre de plis",
      2,
      "En huit",
      "plié en huit",
      103,
      "En quatre",
      "Dagna avait laissé son reçu plié en quatre et personne ne l’avait déplié.",
    ],
  ];
  for (const [family, name, field, i, base, needle, j, value, quote] of pairs) {
    fact(i, family, name, field, base, needle);
    if (!final) {
      applyText(
        seq[j],
        seq[j].text + "\n\n" + quote,
        "Avant le défaut d’épreuve",
      );
      fact(j, family, name, field, value, quote, "Témoignage");
    }
  }
  for (const e of m.studio.entries)
    e.stamp = sourceStamp(
      e,
      seq.find((q) => q.id === e.source)!,
      seq,
    );
  if (final) {
    for (const p of seq) p.status = "Validée";
    x.editions.push(freeze(m));
  }
  return b;
}
