import { type Book, newCard } from "./model";
import { goal, place, profile } from "./worldModel";
import { createWorld, addSignal } from "./world";
export function canAddDays(b: Book) {
  return (
    b.clock === "Jour" &&
    ["Dagna", "Nélo"].every((name) =>
      b.cards.some((c) => c.agent && c.name === name),
    ) &&
    b.timeline.some((e) => e.at === 9 && e.title === "La confrontation") &&
    !b.worlds.some((w) => w.source === "dur")
  );
}
export function installUncertain(b: Book) {
  if (!canAddDays(b)) return;
  const cast = [
    [
      "Dagna",
      "Responsable du dispensaire",
      "Obtenir des remèdes pour les blessés",
      "Négocier",
      4,
    ],
    ["Nélo", "Expéditeur", "Retrouver la huitième caisse", "Enquêter", -1],
    [
      "Maëra",
      "Douanière intègre",
      "Comparer les scellés avec le registre",
      "Vérifier",
      1,
    ],
    [
      "Orven",
      "Tavernier bavard",
      "Identifier le dernier client du quai",
      "Interroger",
      7,
    ],
    [
      "Silas",
      "Marchand en quête du contrat",
      "Obtenir l’exclusivité des livraisons",
      "Convaincre",
      0,
    ],
    [
      "Éline",
      "Infirmière qui admire Dagna",
      "Renforcer la garde de nuit",
      "Soutenir",
      0,
    ],
    [
      "Varek",
      "Supérieur ambitieux de Maëra",
      "S’attribuer l’enquête de Maëra",
      "Dénoncer",
      2,
    ],
    [
      "Toma",
      "Frère endetté de Nélo",
      "Demander un délai de paiement",
      "Négocier",
      4,
    ],
  ] as const;
  const exchanges = [
    [
      "Il me reste deux lits libres et presque plus de remèdes. Combien pouvez-vous livrer ce soir ?",
      "Deux paniers. Je vous les fais porter avant la relève.",
      "Je n’ai plus de stock disponible ce soir.",
    ],
    [],
    [
      "Nélo, montrez-moi le numéro du dernier scellé.",
      "Là, en marge du manifeste. Vous pouvez comparer.",
      "L’encre a coulé. Je n’arrive plus à le lire.",
    ],
    [
      "Vous étiez le dernier au comptoir, hier ?",
      "Oui, juste avant que vous fermiez.",
      "Je suis parti avant la fin du service.",
    ],
    [
      "Confiez-moi les prochaines livraisons. Un seul contrat, un seul responsable.",
      "Pour un mois, Silas. Ensuite on refait le point.",
      "Les malades ne peuvent pas dépendre d’un seul fournisseur.",
    ],
    [
      "Vous tenez à peine debout. Laissez-moi prendre la garde.",
      "D’accord, Éline. Réveillez-moi si la fièvre remonte.",
      "J’ai besoin de vous demain matin, rentrez.",
    ],
    [
      "Vous avez outrepassé vos fonctions, Maëra. Je reprends le dossier.",
      "Je vous le remets contre signature.",
      "Votre nom ne figure pas sur l’ordre de mission.",
    ],
    [
      "Silas, donnez-moi jusqu’à la prochaine paie.",
      "Une semaine, Toma. Après ça, je réclame tout.",
      "J’ai assez attendu.",
    ],
  ];
  const people = cast.map(([name, role], i) => {
    const existing = b.cards.find((c) => c.name === name && c.agent);
    if (existing) return existing;
    const c = newCard(
      name,
      "Personnage",
      400 + (i % 3) * 310,
      300 + Math.floor(i / 3) * 180,
    );
    c.fields[4].value = role;
    c.voice = ["Je vous écoute.", "Un mot, entre nous ?"][i % 2];
    c.traits.Honneur = i === 2 ? 5 : i === 6 ? 1 : 3;
    c.traits.Sensibilité = i === 5 ? 5 : 3;
    b.cards.push(c);
    return c;
  });
  const w = createWorld(b, "Les jours incertains", 10, 30);
  w.source = "dur";
  w.seed = 451;
  const [quai, care, office, bar] = [
    "Quai de Dûr",
    "Dispensaire",
    "Poste de douane",
    "Taverne des Lanternes",
  ].map((n) => place(n));
  care.allowed = [people[0].id, people[5].id];
  office.allowed = [people[2].id, people[6].id];
  bar.open = 16;
  bar.close = 24;
  w.places = [quai, care, office, bar];
  w.people = cast.map(([, role, title, action, to], i) => {
    const p = profile(people[i].id);
    p.schedule = [
      (care.allowed.includes(p.who)
        ? care
        : office.allowed.includes(p.who)
          ? office
          : quai
      ).id,
      quai.id,
      bar.id,
      quai.id,
    ];
    p.skills = {
      Initiative: i === 3 ? 5 : 3,
      Prudence: i === 2 ? 5 : 2,
      Opportunisme: i === 4 ? 5 : 3,
      Manipulation: i === 6 ? 5 : 2,
    };
    const g = goal(title, people[to]?.id);
    Object.assign(g, {
      action,
      why: i === 1 ? "Promesse faite à Dagna au jour 10" : role,
      importance: i === 1 ? 5 : 4,
      urgency: i === 1 ? 5 : 3,
      since: i === 6 ? 13 : 10,
      due: i === 1 ? 14 : 21,
      secret: [4, 6, 7].includes(i),
      major: i === 4 || i === 6,
    });
    if (i !== 1) [g.opening, g.positive, g.negative] = exchanges[i];
    if (i === 1) {
      g.success = "La caisse est retrouvée. Il reste à établir son trajet.";
      g.helpers = [people[2].id];
      g.rivals = [people[4].id];
      g.chance = 55;
    }
    if (i === 6) g.requires = "Vérifier";
    p.goals.push(g);
    return p;
  });
  const r = addSignal(
    w,
    people[3].id,
    "Un client prétend avoir vu une caisse près de la taverne.",
  );
  r.topic = "La huitième caisse";
  r.at = 11;
  r.source = "Une conversation au comptoir";
  r.certainty = 2;
  r.versions = [
    "Un client aurait vu une caisse sur le quai.",
    "La caisse serait passée par la taverne.",
  ];
  const s = addSignal(
    w,
    people[2].id,
    "Le numéro du scellé manque au registre de garde.",
  );
  s.topic = r.topic;
  s.source = "Registre de garde";
  s.at = 12;
  s.rule = "Confident";
  s.confidant = people[0].id;
  s.certainty = 5;
  const t = addSignal(w, people[7].id, "Toma doit de l’argent à Silas.");
  t.rule = "Jamais";
  t.source = "Reconnaissance de dette";
}
