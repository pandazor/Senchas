import { shadowsDemo } from "./shadows";
import { newRelic } from "./sagaModel";
export function memoirsDemo() {
  const b = shadowsDemo(),
    w = b.worlds[0];
  b.title = "Les mémoires de Dûr";
  b.tracks.find((t) => t.id === w.path)!.name = b.title;
  w.end = w.start + 365 * 300 - 1;
  w.saga.enabled = true;
  w.plots.maxHires = 60;
  const people = w.people.map((p) => p.who),
    houses = w.society.houses.map((h) => h.id);
  const papers: [
    string,
    number,
    number[],
    string,
    string,
    number,
    number,
    number,
  ][] = [
    [
      "Le reçu original de Dagna",
      0,
      [0, 1, 3],
      "Sept caisses reçues. La huitième ligne est vide.",
      "Dagna a laissé de la place pour une livraison tardive. Le blanc ne prouve aucun vol.",
      1,
      5,
      4,
    ],
    [
      "Le manifeste de Nélo",
      1,
      [1, 2, 3],
      "Huit caisses chargées au départ de l’archipel.",
      "Le compte est juste au départ. Nélo ne garantit pas la livraison.",
      2,
      4,
      4,
    ],
    [
      "Le grand livre de Silas",
      4,
      [1, 4, 2],
      "Un second trajet figure entre deux livraisons de remèdes.",
      "Le même trajet a été facturé deux fois, sous deux noms.",
      5,
      5,
      0,
    ],
    [
      "La dette des quais",
      7,
      [3, 1, 4],
      "Un membre de la famille de Nélo garantit six années de fret.",
      "Une clause au dos éteint la dette si la compagnie refuse les soins.",
      5,
      3,
      5,
    ],
    [
      "Les lettres sous le plancher",
      5,
      [0, 5],
      "Une main inconnue promet une traversée sans contrôle.",
      "Éline ne possède que la réponse. La demande a été brûlée.",
      1,
      4,
      5,
    ],
    [
      "Le pacte du chenal",
      3,
      [5, 2, 4],
      "Une nuit de passage contre une saison de silence.",
      "Les signataires ne se sont jamais rencontrés.",
      4,
      5,
      2,
    ],
    [
      "Le testament de Toma",
      7,
      [3, 5],
      "À qui prendra ma suite, je lègue une clef sans serrure.",
      "La clef donne accès au double des comptes, jamais aux fonds.",
      2,
      3,
      5,
    ],
  ];
  w.saga.objects = papers.map(
    ([title, i, refs, content, truth, material, political, sentimental]) => ({
      ...newRelic(title),
      creator: people[i],
      holder: people[i],
      owner: people[i],
      known: [people[i]],
      subjects: refs.map((k) => houses[k]),
      content,
      truth,
      material,
      political,
      sentimental,
    }),
  );
  return b;
}
