import { addWitness } from "./witness";
import catalogue from "../examples/galaxtrein/intrigues.json";
import { blank, sceneSchema, newCard, type Book, id } from "./model";
import cargo from "../examples/galaxtrein/human-large-cargo-v1.png?inline";
export const picture = (src: string) => (src === "cargo" ? cargo : src);
export function sample(): Book {
  const b = blank("Galaxtrein");
  function add(
    key: string,
    name: string,
    kind: string,
    x: number,
    y: number,
    color: string,
    note: string,
    role: string,
  ) {
    const c = newCard(name, kind, x, y, color);
    c.id = key;
    c.note = note;
    c.fields[1].value = name;
    c.fields[4].value = role;
    c.fields.forEach((f) => (f.hidden = kind !== "Personnage" || !f.value));
    b.cards.push(c);
    return c;
  }
  const desk = add(
    "desk",
    "Le secrétaire",
    "Personnage",
    380,
    245,
    "#eab779",
    "Il conserve deux bordereaux discordants.",
    "Conseiller",
  );
  desk.traits.Honneur = 5;
  desk.voice = "Patron, on commence par les faits.";
  const dagna = add(
    "dagna",
    "Dagna",
    "Personnage",
    70,
    70,
    "#80c9be",
    "Elle a signé le reçu au dispensaire de Dûr.",
    "Responsable du dispensaire",
  );
  dagna.traits.Sensibilité = 5;
  dagna.voice = "Faites vite, les blessés attendent.";
  const nelo = add(
    "nelo",
    "Nélo",
    "Personnage",
    700,
    70,
    "#a4a1ef",
    "Il affirme avoir expédié huit caisses.",
    "Expéditeur",
  );
  nelo.rank = "Secondaire";
  dagna.identity.background = {
    Priorité: "Soigner les blessés du dispensaire.",
    "Sources habituelles": "Les reçus du dispensaire",
    "Exemples de dialogue": "Faites vite, les blessés attendent.",
  };
  dagna.identity.publicNotes = ["Priorité", "Exemples de dialogue"];
  nelo.voice = "Tout est sur le manifeste.";
  const broker = add(
    "broker",
    "Le receleur",
    "Personnage",
    380,
    22,
    "#e99791",
    "Il connaît les fréquences privées du secteur.",
    "Intermédiaire",
  );
  broker.rank = "Secondaire";
  broker.traits.Pragmatisme = 5;
  broker.traits.Méfiance = 5;
  broker.voice = "J’espère que la ligne est sûre.";
  add(
    "dur",
    "Dûr",
    "Faction",
    70,
    440,
    "#7ab7e8",
    "Une conduite rompue a inondé le dispensaire.",
    "",
  );
  add(
    "ilyr",
    "Archipel d’Ilyr",
    "Faction",
    700,
    440,
    "#d4a2d0",
    "Point de départ du convoi médical.",
    "",
  );
  b.links = [
    ["dagna", "dur", "Au service de", "Gère le dispensaire."],
    ["desk", "dagna", "Enquête", "Le reçu porte sa signature."],
    ["nelo", "desk", "Témoignage", "Huit caisses déclarées."],
    ["desk", "broker", "Contact discret", "Une autre piste."],
    ["nelo", "ilyr", "Mandataire", "Expédition depuis l’archipel."],
    [
      "dur",
      "ilyr",
      "Alliance fragile",
      "Le manque de matériel fragilise leur accord.",
    ],
  ].map(([from, to, label, note]) => ({ id: id(), from, to, label, note }));
  b.parts = [
    {
      id: id(),
      title: "Les routes de secours",
      chapters: [
        {
          id: id(),
          title: "Le convoi d’Ilyr",
          paragraphs: [
            {
              id: "receipts",
              title: "Les bordereaux",
              keywords:
                "colis, livraison, expédition, dispensaire, écart, huitième caisse",
              text: "Le manifeste de Nélo indique huit caisses. Dagna en a signé sept au dispensaire.",
              known: [
                {
                  who: "desk",
                  level: "Totalement",
                  version: "",
                  source: "le manifeste d’Ilyr et le reçu du dispensaire",
                },
                {
                  who: "dagna",
                  level: "En partie",
                  version: "J’ai signé pour sept caisses au dispensaire.",
                },
                {
                  who: "nelo",
                  level: "En partie",
                  version: "J’ai expédié huit caisses, toutes scellées.",
                },
              ],
            },
            {
              id: "tug",
              title: "Le remorqueur",
              secret: true,
              keywords: "indicatif, navire, fréquence",
              text: "Le remorqueur a détourné la huitième caisse pour soigner ses blessés.",
              known: [
                {
                  who: "desk",
                  level: "Soupçonne",
                  source: "une différence entre les deux reçus",
                  version: "La caisse a pu changer de bord en chemin.",
                },
                { who: "dagna", level: "Ignore", version: "" },
                {
                  who: "broker",
                  share: "Libre",
                  source: "le canal privé",
                  level: "En partie",
                  version:
                    "Je connais l’indicatif du remorqueur. J’ignore pourquoi il a changé de cap.",
                },
              ],
            },
          ],
        },
      ],
    },
  ];
  desk.answers = [
    {
      id: id(),
      keys: "bordereau,manifeste,reçu",
      line: "Les deux bordereaux sont authentiques. Il y a bien une caisse d’écart.",
      fact: "receipts",
    },
  ];
  const draft = sceneSchema.parse({
    id: "eighth_crate_draft",
    draft: true,
    title: "La huitième caisse",
    category: "Entraide",
    image: "cargo",
    duration: 600,
    priority: 1,
    participants: ["desk", "dagna", "nelo", "broker"],
    body: "Huit caisses au départ. Sept à l’arrivée. Le dispensaire demande une réponse.",
    notes:
      "Un remorqueur a détourné la caisse pour soigner ses blessés. Dagna l’ignore. Une expédition ne prouve pas une livraison.",
    timeout: "Le dispensaire cherche un autre fournisseur.",
    lines: [
      {
        id: id(),
        speaker: "dagna",
        line: "J’ai signé pour sept caisses. On a refait le compte deux fois.",
      },
      {
        id: id(),
        speaker: "desk",
        fact: "receipts",
        line: "Les deux bordereaux sont sur votre bureau. Lequel voulez-vous publier ?",
      },
    ],
    choices: [
      {
        id: "compare",
        label: "Comparer les bordereaux",
        result: "L’écart est confirmé. Les responsables restent inconnus.",
        intent: "study",
        later: "Un témoin peut contester la version publique.",
      },
      {
        id: "replace",
        label: "Prélever 20 biens de nécessité au siège",
        cost: 20,
        need: [["stable"]],
        result: "Le lot de remplacement quitte le siège.",
        intent: "care",
        later: "Dûr se souviendra du geste à la réception.",
        lines: [
          {
            id: id(),
            speaker: "desk",
            line: "Le colis est parti. On attend leur réponse.",
          },
        ],
      },
      {
        id: "tip",
        label: "Demander un indicatif au receleur",
        hidden: true,
        need: [["pirate"], ["tip", "sent"]],
        result: "Un indicatif arrive sur une fréquence privée.",
        intent: "broker",
        later: "Un signal permet de contacter le remorqueur.",
        lines: [
          {
            id: id(),
            speaker: "broker",
            line: "Une seule transmission. Après ça, oubliez cette fréquence.",
          },
        ],
      },
    ],
  });
  b.scenes = [draft, ...catalogue.map((s) => sceneSchema.parse(s))];
  addWitness(b);
  return b;
}
