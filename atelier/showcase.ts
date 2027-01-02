import { blank, newCard, freshScene, freshChoice, type Book } from "./model";
import { createCampaign, addQuest } from "./quests";
import { id, freshLine, type Scene } from "./model";
import { pressDemo } from "./durPress";
export function passage() {
  const b = blank("Le passage du Nord"),
    s = freshScene();
  s.title = "Le dernier bac";
  s.body =
    "À l’aube, la glace emportera les ponts. Sept personnes attendent. Le dernier bac a six places.";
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
      "Sur l’autre rive, une lanterne répond à votre signal.",
    ],
  ].map(([label, result]) => ({ ...freshChoice(), label, result }));
  s.draft = false;
  s.category = "Traversée";
  s.choices.forEach((c) => (c.end = true));
  b.scenes.push(s);
  createCampaign(b, s);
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
  {
    title: "La clef du phare",
    detail: "Campagne · 5 quêtes et une piste cachée",
    open: beacon,
    tab: 0,
  },
];

export function beacon() {
  const b = cast(
    "La clef du phare",
    [
      [
        "Maëlle",
        "Passeuse du Nord",
        "J’ai promis de revenir pour vous. Le bac a tenu parole.",
      ],
      [
        "Silas",
        "Marchand aveugle",
        "Frappez le métal contre le bois. Chaque clef a sa note.",
      ],
      [
        "Ysée",
        "Fille du gardien",
        "Mon père laisse toujours une lampe à la fenêtre.",
      ],
    ],
    "Bureau du bac",
    "Le gouverneur verse une pension aux familles des noyés. Le bureau conserve les registres du phare.",
  );
  const [m, s, y] = b.cards;
  const fact = id();
  b.parts.push({
    id: id(),
    title: "Le passage du Nord",
    chapters: [
      {
        id: id(),
        title: "La débâcle",
        paragraphs: [
          {
            id: fact,
            title: "Les noms rayés",
            text: "Le gardien abrite dans la crique les passagers déclarés noyés. Le gouverneur prélève leurs pensions.",
            known: [
              {
                who: m.id,
                level: "En partie",
                version:
                  "J’ai ramené hier un homme que le registre disait mort.",
              },
              {
                who: s.id,
                level: "Soupçonne",
                version:
                  "Les pensions n’arrivent jamais aux familles. Je soupçonne un détournement.",
              },
              { who: y.id, level: "Ignore", version: "" },
            ],
          },
        ],
      },
    ],
  });
  function scene(title: string, body: string, speaker: typeof m, line: string) {
    const v = freshScene();
    Object.assign(v, {
      title,
      body,
      draft: false,
      category: "Le passage du Nord",
      choices: [],
      participants: [m.id, s.id, y.id],
      lines: [{ ...freshLine(), speaker: speaker.id, line }],
    });
    b.scenes.push(v);
    return v;
  }
  function choice(v: Scene, label: string, result: string, next?: Scene) {
    const c = freshChoice();
    c.label = label;
    c.result = result;
    if (next) c.next = next.id;
    else c.end = true;
    v.choices.push(c);
    return c;
  }
  const start = scene(
    "La clef du phare",
    "Le bac est revenu vous chercher. Au creux de votre paume, la clef lancée par le septième passager sent le suif. Sur l’autre rive, le phare reste noir.",
    m,
    "Le gardien ne manque jamais la première marée. Silas paierait cher pour cette clef. Moi, je la jetterais à l’eau.",
  );
  const keeper = scene(
    "Le gardien disparu",
    "La porte du phare cède. Une assiette encore tiède et une paire de bottes trop petites pour le gardien attendent près du poêle.",
    y,
    "Il y a quelque chose sous la semelle. Vous entendez le papier ?",
  );
  const ledger = scene(
    "Les registres interdits",
    "Le registre du bac porte des croix à côté des noms de six passagers. Dans la marge, six pensions ont été versées le même jour.",
    m,
    "Je reconnais ce nom. Hier encore, je l’ai fait passer avec sa chèvre.",
  );
  const light = scene(
    "La lumière des noyés",
    "Des silhouettes guettent votre signal dans la crique. La patrouille du gouverneur remonte le chenal.",
    y,
    "Si vous allumez la grande lampe, on les verra depuis les deux rives.",
  );
  const trader = scene(
    "Le marchand aveugle",
    "Silas fait tinter la clef contre le comptoir. Il pose une bourse sur la table, puis une seconde.",
    s,
    "La première est pour la clef. La seconde, pour le nom de celui qui vous l’a donnée.",
  );
  const g = createCampaign(b, start, "Les feux du Nord");
  for (const scene of b.scenes.slice(1)) addQuest(g, scene);
  keeper.chapter = 1;
  keeper.after = start.id;
  choice(start, "Enquêter", "Maëlle vous dépose au pied du phare.", keeper);
  choice(
    start,
    "Revendre",
    "Une clochette tinte dans la boutique de Silas.",
    trader,
  ).intent = "broker";
  choice(
    start,
    "Détruire",
    "La clef se brise dans la serrure. À l’aube, la débâcle emporte le phare et son secret.",
  ).intent = "private";
  choice(
    keeper,
    "Examiner les bottes",
    "Une liste de six noms, de la main du gardien. Vous la glissez dans votre poche.",
    ledger,
  ).set = ["liste"];
  choice(
    keeper,
    "Filer aux archives",
    "Vous laissez les bottes à Ysée et gagnez le bureau du bac.",
    ledger,
  );
  choice(
    ledger,
    "Suivre les traces sur la grève",
    "Les empreintes mènent à une crique derrière le phare.",
    light,
  );
  const proof = choice(
    ledger,
    "Comparer la liste au registre",
    "Les signatures du gardien et du gouverneur se superposent. Ysée retourne la feuille et lit le message de son père.",
    light,
  );
  proof.hidden = true;
  proof.need = [["liste"]];
  proof.set = ["preuve"];
  proof.learn = [
    {
      id: id(),
      fact,
      who: y.id,
      level: "Totalement",
      version: "",
      source: "Lettre du gardien",
    },
  ];
  proof.lines = [
    {
      ...freshLine(),
      speaker: y.id,
      fact,
      line: "Ils sont vivants. Mon père les cache dans la crique. C’est le gouverneur qui touche leurs pensions !",
    },
  ];
  Object.assign(
    choice(
      light,
      "Guider les barques à couvert",
      "Votre lanterne au ras de l’eau, vous ouvrez un passage vers le Nord. Au matin, six familles trouvent des bottes humides devant leur porte.",
    ),
    { access: "Ouvrir", route: "Crique du Nord", intent: "care" },
  );
  Object.assign(
    choice(
      light,
      "Montrer la lettre à la patrouille",
      "La patrouille arrête le gouverneur. Pour la première fois, le gardien allume la lampe en plein jour.",
    ),
    { need: [["preuve"]], reward: 80, trade: 2 },
  );
  Object.assign(
    choice(
      trader,
      "Garder le nom sous silence",
      "Silas vous tend la première bourse. Plus tard, une seule barque traverse, tous feux éteints.",
    ),
    { reward: 30, intent: "private" },
  );
  Object.assign(
    choice(
      trader,
      "Donner le nom du passager",
      "Silas pousse les deux bourses vers vous. Le lendemain, la maison du septième passager est vide.",
    ),
    { reward: 90, under: 2, intent: "broker" },
  );
  choice(
    trader,
    "Reprendre la clef",
    "Vous rendez la clef au septième passager. Il enfile son manteau et disparaît dans le brouillard.",
  );
  return b;
}
