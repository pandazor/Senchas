import { newCard } from "./model";
import { receiptDemo } from "./Studio";
import { activate, enroll } from "./society";
import { archive, planOf, type Act } from "./societyModel";
import { member } from "./societyModel";

export function heirsDemo() {
  const b = receiptDemo();
  b.title = "Les héritiers de Dûr";
  const w = b.worlds[0];
  const track = b.tracks.find((t) => t.id === w.path)!;
  track.name = b.title;
  w.end = w.start + 365 * 30 - 1;
  w.seed = 487;
  w.pace = "Narratif";
  w.society.generations = true;
  // A single daily period uses the afternoon schedule. All three original paths remain separate.
  const demo: [string, string, string, number[], string, Act, number][] = [
    [
      "Dispensaire de Dûr",
      "Institution",
      "Assurer des remèdes à tous les blessés",
      [0, 5],
      "Former des soignants au dispensaire",
      "Mission",
      -1,
    ],
    [
      "Compagnie de Silas",
      "Entreprise",
      "Obtenir le monopole des médicaments",
      [4, 7],
      "Négocier le premier contrat exclusif",
      "Contrat",
      0,
    ],
    [
      "Douanes du port",
      "Institution",
      "Renforcer les contrôles du port",
      [6, 2],
      "Restreindre le passage des caisses sans scellé",
      "Embargo",
      1,
    ],
    [
      "Famille de Nélo",
      "Famille",
      "Sortir de l’endettement",
      [1, 7],
      "Obtenir la garantie des dockers",
      "Alliance",
      4,
    ],
    [
      "Confrérie des quais",
      "Guilde",
      "Protéger les travailleurs",
      [3, 5, 1],
      "Financer les soins des dockers",
      "Financement",
      0,
    ],
    [
      "Le Sillage gris",
      "Organisation criminelle",
      "Contrôler les routes illégales",
      [7, 3],
      "Infiltrer la douane",
      "Espionnage",
      2,
    ],
  ];
  const groups = demo.map(([name, type, aim, indices], i) => {
    const existing = b.cards.find((c) => c.name === name);
    const c =
      existing ||
      newCard(
        name,
        type,
        50 + (i % 3) * 330,
        840 + Math.floor(i / 3) * 205,
        ["#68cbbb", "#deb67a", "#82a9e5", "#cf91c4", "#82c78b", "#c98677"][i],
      );
    if (!existing) b.cards.push(c);
    c.note = aim;
    const h = activate(b, w, c);
    h.members = indices.map((idx, j) => ({
      ...member(w.people[idx].who),
      privileged: !j,
      role: [
        ["Directrice", "Infirmière"],
        ["Propriétaire", "Intermédiaire"],
        ["Directeur", "Inspectrice"],
        ["Aîné", "Cadet"],
        ["Porte-parole", "Déléguée", "Mandataire"],
        ["Organisateur", "Informateur"],
      ][i][j],
      influence: i === 2 ? (j ? 72 : 28) : j ? 34 : 66,
      loyalty: idx === 7 ? 2 : idx === 6 ? 2 : 5,
    }));
    h.leader = h.members[0].who;
    h.heir = h.members[1].who;
    h.population = [34, 70, 110, 2, 340, 65][i];
    if (i === 2) {
      h.system = "Direction militaire";
      h.stock.Armée = 65;
    }
    if (i === 3) {
      h.stock.Richesse = 15;
      h.character.Cohésion = 4;
    }
    if (i === 4) h.system = "Direction élue";
    return h;
  });
  for (const [i, [, , , indices, title, act, target]] of demo.entries()) {
    const h = groups[i];
    // Mandates in this variant do not grant any additional access to common card secrets.
    for (const idx of indices) {
      const c = b.cards.find((c) => c.id === w.people[idx].who)!;
      if (!w.society.lives.some((p) => p.who === c.id)) {
        const m = h.members.find((m) => m.who === c.id)!;
        enroll(w, h, c, m);
      }
      w.society.lives.find((p) => p.who === c.id)!.age = [
        55, 32, 31, 53, 61, 24, 68, 28,
      ][idx];
    }
    const g = planOf(title, act, groups[target]?.id);
    g.hidden = i === 5;
    g.since = w.start + i * 15;
    g.due = w.start + 300;
    g.budget = 70;
    h.plans.push(g);
  }
  const voice = (
    g: ReturnType<typeof planOf>,
    idx: number,
    yes: string,
    no: string,
  ) => g.speeches.push({ who: w.people[idx].who, yes, no });
  voice(
    groups[0].plans[0],
    0,
    "Hier soir, j’ai dû choisir entre refaire un pansement et ouvrir la porte. Je veux former deux personnes de plus.",
    "Si je prends une heure pour les former, qui s’occupe des blessés dans la cour ?",
  );
  voice(
    groups[0].plans[0],
    5,
    "Je peux prendre la première garde. Envoyez-moi les volontaires avant la relève.",
    "Je sais combien de mains nous manquent. Mais je refuse de laisser les novices seuls la nuit.",
  );
  voice(
    groups[1].plans[0],
    4,
    "Qu’on me garantisse les commandes du dispensaire et je garantis le prix jusqu’à l’hiver.",
    "Je ne signerai rien tant qu’il manquera une caisse à l’appel.",
  );
  voice(
    groups[1].plans[0],
    7,
    "Je peux faire partir le prochain chargement dès ce soir.",
    "Et si un autre quai nous offrait mieux demain ?",
  );
  voice(
    groups[2].plans[0],
    6,
    "Au premier scellé manquant, vous fermez la barrière. Je signerai l’ordre.",
    "Je n’immobilise pas un port entier pour une ligne dans un registre.",
  );
  voice(
    groups[2].plans[0],
    2,
    "Sans numéro de scellé, impossible de prouver où la caisse a changé de mains. Je vote pour le contrôle.",
    "Si vous bloquez les remèdes aussi, c’est le dispensaire qui paiera pour la faute du port.",
  );
  voice(
    groups[3].plans[0],
    1,
    "Les dockers étaient là au déchargement. Leur parole vaut autant que la mienne.",
    "Je refuse d’engager les salaires du quai pour couvrir nos dettes.",
  );
  voice(
    groups[4].plans[0],
    3,
    "Ceux qui arrivent chez moi après la garde ne peuvent même plus lever leur verre. Il faut payer les soins.",
    "Qu’on nous montre d’abord les comptes du dispensaire.",
  );
  voice(
    groups[5].plans[0],
    7,
    "Il me suffit de connaître l’heure de la relève. Laissez-moi m’occuper du reste.",
    "Maëra me reconnaîtrait. Trouvez quelqu’un d’autre.",
  );
  const r = archive("Le reçu de la huitième caisse");
  r.public = "Une livraison de médicaments a fait l’objet d’une contestation.";
  r.inside = "Le dispensaire a signé pour sept caisses.";
  r.secret = "Le manifeste original est gardé au dispensaire.";
  r.keeper = w.people[0].who;
  r.personal = "Je me souviens du poids de la dernière caisse.";
  groups[0].records.push(r);
  const transmission = planOf(
    "Confier le registre à la relève",
    "Transmission",
  );
  voice(
    transmission,
    0,
    "Éline connaît mon écriture. Si quelqu’un remplace une ligne sur ce reçu, elle le verra.",
    "Je garde l’original. Si on vient le réclamer, autant que ce soit à moi.",
  );
  transmission.since = w.start + 365 * 4;
  transmission.memo = r.id;
  transmission.other = w.people[5].who;
  transmission.hidden = true;
  groups[0].plans.push(transmission);
  const election = planOf(
    "Renouveler la représentation des quais",
    "Succession",
  );
  election.since = w.start + 365 * 3;
  groups[4].plans.push(election);
  // The thread of the receipt changes hands. A refused mandate can open another path.
  const later = (
    year: number,
    i: number,
    label: string,
    act: Act,
    target = -1,
    previous?: ReturnType<typeof planOf>,
    onFailure = false,
  ) => {
    const g = planOf(label, act, groups[target]?.id);
    g.since = w.start + 365 * year;
    g.due = g.since + 360;
    g.importance = 5;
    g.budget = 70;
    if (previous) {
      g.after = previous.id;
      g.onFailure = onFailure;
    }
    groups[i].plans.push(g);
    return g;
  };
  const audit = later(
    8,
    2,
    "Maëra réclame les doubles du reçu à la compagnie",
    "Espionnage",
    1,
    groups[2].plans[0],
  );
  audit.hidden = true;
  const forgery = later(
    12,
    0,
    "Remplacer le registre par une copie qui innocente le port",
    "Falsification",
    -1,
    transmission,
    true,
  );
  forgery.memo = r.id;
  forgery.version =
    "Les deux bordereaux concordaient. La huitième caisse n’a jamais quitté Ilyr.";
  const lost = later(
    12,
    0,
    "Soustraire le reçu à une perquisition sur les quais",
    "Perte",
    -1,
    transmission,
  );
  lost.memo = r.id;
  lost.hidden = true;
  const rediscover = later(
    18,
    0,
    "Une doublure de la sacoche de Dagna cache un reçu",
    "Redécouverte",
    -1,
    lost,
  );
  rediscover.memo = r.id;
  later(
    20,
    3,
    "Confier la maison de Nélo à la génération suivante",
    "Succession",
  );
  groups[3].heir = "";
  later(
    22,
    4,
    "Créer un fonds d’indemnisation des familles du quai",
    "Financement",
    3,
    rediscover,
  );
  later(
    22,
    4,
    "Réclamer un nouveau contrôle de la compagnie",
    "Embargo",
    1,
    forgery,
  );
  later(
    27,
    0,
    "Unir les quais et le dispensaire dans une caisse commune",
    "Fédération",
    4,
    rediscover,
  );
  later(
    29,
    3,
    "Faire rouvrir le dossier de la huitième caisse",
    "Mission",
    -1,
    groups[3].plans[1],
  );
  const saved = w.society.rules[0];
  saved.fertility = 26;
  return b;
}
