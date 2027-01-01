import { heirsDemo } from "./heirs";
import { drive, type Drive } from "./plotModel";

export function shadowsDemo() {
  const b = heirsDemo(),
    w = b.worlds[0];
  b.title = "Les ombres de Dûr";
  b.tracks.find((t) => t.id === w.path)!.name = b.title;
  w.end = w.start + 36500 - 1;
  w.plots.enabled = true;
  const houses = w.society.houses;
  for (const h of houses) h.plans = h.plans.slice(0, 1);
  const aims: [number, number, Drive["motive"], Drive["kind"], string][] = [
    [
      1,
      0,
      "Enrichissement",
      "Économique",
      "Réserver à la compagnie le ravitaillement du dispensaire",
    ],
    [
      0,
      4,
      "Protection",
      "Solidarité",
      "Ouvrir une réserve de remèdes aux familles des quais",
    ],
    [
      2,
      5,
      "Obsession",
      "Enquête",
      "Retrouver le premier registre des scellés disparus",
    ],
    [
      3,
      1,
      "Héritage",
      "Familiale",
      "Libérer les descendants de Nélo de la dette des quais",
    ],
    [
      4,
      2,
      "Reconnaissance",
      "Politique",
      "Obtenir un siège pour les dockers aux douanes",
    ],
    [
      5,
      2,
      "Survie",
      "Politique",
      "Garder un passage discret entre les entrepôts",
    ],
    [
      -1,
      1,
      "Rédemption",
      "Personnelle",
      "Faire reconnaître le septième reçu de Dagna",
    ],
    [
      -8,
      3,
      "Protection",
      "Familiale",
      "Soustraire la famille de Nélo aux créanciers",
    ],
  ];
  for (const [a, t, m, k, title] of aims) {
    const d = drive(a < 0 ? w.people[-a - 1].who : houses[a].id, m, k);
    d.title = title;
    d.target = houses[t].id;
    d.priority = a === 1 ? 5 : 4;
    d.intensity = a === 1 ? 5 : 4;
    d.secret = a !== 4 && a !== 0;
    if (a === 0 || a === -1) d.limits = ["Trahison", "Pression"];
    w.plots.drives.push(d);
  }
  return b;
}
