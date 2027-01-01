import { blank, newCard, freshScene, freshChoice, type Book } from "./model";
import { pressDemo } from "./durPress";
export function passage() {
  const b = blank("Le passage du Nord"),
    s = freshScene();
  s.title = "Le dernier bac";
  s.body =
    "À l’aube, la débâcle emportera les deux ponts. Le passeur refuse d’embarquer plus de six personnes. Sur la berge, on est sept.";
  s.choices = [
    [
      "Céder ma place",
      "Le bac s’éloigne. Le septième passager vous lance la clef du phare.",
    ],
    [
      "Décharger la malle du gouverneur",
      "Tout le monde passe. Une fortune en traites disparaît sous la glace.",
    ],
    [
      "Remonter vers les rapides",
      "Une lanterne s’allume sur l’autre rive. Quelqu’un attendait votre signal.",
    ],
  ].map(([label, result]) => ({ ...freshChoice(), label, result }));
  b.scenes.push(s);
  return b;
}
function cast(
  title: string,
  people: [string, string, string][],
  institution: string,
  history: string,
): Book {
  const b = blank(title);
  const group = newCard(institution, "Institution", 230, 315);
  group.story.public = history;
  people.forEach(([name, role, line], i) => {
    const c = newCard(
      name,
      "Personnage",
      40 + i * 286,
      54,
      ["#efca92", "#91d8cd", "#abacf5"][i],
    );
    c.fields[4].value = role;
    c.voice = line;
    c.story.life = role;
    c.story.shared = ["life"];
    b.cards.push(c);
    group.story.members.push({ who: c.id, privileged: i === 0 });
  });
  b.cards.push(group);
  return b;
}
export const examples = [
  {
    title: "Les mémoires de Dûr",
    detail: "Roman · 3 tomes à publier",
    open: () => pressDemo(true),
    tab: 8,
  },
  {
    title: "Dûr · édition imparfaite",
    detail: "Révision · 20 écarts à retrouver",
    open: () => pressDemo(false),
    tab: 8,
  },
  {
    title: "Le trône de cendre",
    detail: "Univers · une succession disputée",
    open: () =>
      cast(
        "Le trône de cendre",
        [
          ["Isaure", "Régente", "Ne signez rien avant les funérailles."],
          ["Adan", "Héritier déchu", "Mon sceau est intact."],
          ["Sol", "Archiviste", "Il manque la dernière page du registre."],
        ],
        "Conseil des braises",
        "La reine a disparu sans testament. Le Conseil doit choisir entre son frère et sa fille avant le dégel.",
      ),
    tab: 2,
  },
  {
    title: "La dernière auberge",
    detail: "Table ronde · trois voix à réunir",
    open: () =>
      cast(
        "La dernière auberge",
        [
          ["Mire", "Aubergiste", "Il ne me reste qu’une chambre."],
          ["Tess", "Courrière", "Le pont est coupé."],
          ["Darel", "Pèlerin", "Pourtant, je viens de le traverser."],
        ],
        "Relais des vents",
        "Un soir de tempête, trois voyageurs racontent des versions opposées du même naufrage.",
      ),
    tab: 5,
  },
  {
    title: "Le passage du Nord",
    detail: "Quête · un dilemme en trois choix",
    open: passage,
    tab: 0,
  },
];
