import { dates, portraits, sources } from "./grandSiecleData";
import { compileExchange, norm, type Exchange } from "./cortex";
import { type Book, type Frame, type Card } from "./model";
import { invitation, baseline } from "./round";

const rows = portraits.split("\n").map((row) => row.split("|"));
const groups: Record<string, string> = {
  royaume: "Royaume de France",
  cour: "Cour de France",
  bourbon: "Maison de Bourbon",
  conseil: "Conseil du roi",
  armee: "Armée de terre",
  orleans: "Maison d’Orléans",
  finance: "Finances royales",
  marine: "Marine française",
  espagne: "Monarchie espagnole",
  cyr: "Maison royale de Saint-Louis",
  lettres: "République des lettres",
  troupe: "Spectacles de cour",
  vaux: "Vaux-le-Vicomte",
  batiments: "Arts et bâtiments",
  londres: "Couronne d’Angleterre",
  provinces: "Provinces-Unies",
  empire: "Saint-Empire",
  atelier: "Gens de métier",
};
// Une entrée par changement de situation. Les répliques sont des créations.
type Stage = [number, string, string, string?];
const roles: Record<string, Stage[]> = {
  louis: [
    [16380905, "Dauphin", "Je suis l’aîné des fils de Louis XIII."],
    [
      16430514,
      "Roi mineur",
      "Ma mère dirige le royaume avec le cardinal Mazarin.",
      "Pourquoi les grands parlent-ils si bas quand j’entre ?",
    ],
    [
      16510907,
      "Roi majeur",
      "La Fronde m’a appris la fragilité de l’autorité. Je m’appuie sur Mazarin.",
    ],
    [
      16610310,
      "Roi gouvernant personnellement",
      "Je veux que les ministres me rendent compte de leurs affaires.",
      "À quel prix, Monsieur, et sur quels fonds ?",
    ],
    [
      16820506,
      "Roi à Versailles",
      "La Cour se rassemble à Versailles. Le service du roi règle les préséances.",
    ],
    [
      17001116,
      "Roi de France et grand-père de Philippe V",
      "J’ai accepté le testament d’Espagne pour mon petit-fils.",
    ],
    [
      17140802,
      "Roi préparant la minorité de son successeur",
      "La survie de la dynastie repose sur mon arrière-petit-fils.",
    ],
  ],
  anne: [
    [
      16430518,
      "Régente",
      "Je défends l’autorité de mon fils et m’appuie sur Mazarin.",
    ],
    [16510907, "Reine mère", "Mon fils est majeur."],
  ],
  fouquet: [
    [
      1653,
      "Surintendant des finances",
      "Je dois obtenir du crédit pour l’État.",
    ],
    [
      16610905,
      "Prisonnier",
      "On vient de m’arrêter à Nantes.",
      "Permettez que l’on examine aussi mes pièces.",
    ],
    [16641220, "Détenu", "Je suis condamné à la détention perpétuelle."],
  ],
  colbert: [
    [
      1661,
      "Au service du roi",
      "Je veux comparer les comptes et les engagements pris.",
    ],
    [
      1665,
      "Contrôleur général des finances",
      "Je surveille les recettes et les dépenses de la monarchie.",
    ],
    [
      1669,
      "Contrôleur général et secrétaire d’État à la Marine",
      "J’ai aussi la charge des ports et des arsenaux.",
    ],
  ],
  marie: [
    [
      16600609,
      "Reine de France",
      "Mon mariage scelle le rapprochement des deux couronnes.",
    ],
  ],
  regent: [
    [1701, "Duc d’Orléans", "Je suis le neveu de Louis XIV."],
    [
      17150902,
      "Régent",
      "Je préside au gouvernement pendant la minorité du roi.",
    ],
    [17230222, "Ancien régent", "Le roi est majeur."],
  ],
  quinze: [
    [17120308, "Dauphin", "Je suis l’héritier de mon arrière-grand-père."],
    [
      17150901,
      "Roi mineur",
      "Mon cousin exerce la régence.",
      "Puis-je garder mon précepteur près de moi ?",
    ],
    [17230222, "Roi majeur", "À treize ans, j’assume la majorité royale."],
  ],
  anjou: [
    [17001116, "Philippe V, roi d’Espagne", "J’accepte la couronne espagnole."],
  ],
  maintenon: [
    [
      1686,
      "Fondatrice de Saint-Cyr",
      "Je travaille à l’éducation des jeunes filles de noblesse pauvre.",
    ],
  ],
  fleury: [
    [1715, "Précepteur de Louis XV", "J’accompagne le roi dans ses études."],
  ],
};
const pairs = `treize|anne|Époux|1615
treize|louis|Père|16380905
anne|louis|Mère|16380905
anne|philippe|Mère|1640
treize|philippe|Père|1640
philippe|louis|Frère|1640
philippe|palatine|Époux|1671
philippe|regent|Père|1674
palatine|regent|Mère|1674
anne|mazarin|Soutien politique|1643
mazarin|louis|Éducation politique|1643
mazarin|colbert|Protecteur|1651
mazarin|fouquet|Collaborateur|1653
conde|mazarin|Rivalité|1650
conde|turenne|Adversaires à la bataille des Dunes|16580614
louis|marie|Époux|16600609
marie|dauphin|Mère|16611101
louis|dauphin|Père|16611101
dauphin|bourgogne|Père|16820806
dauphin|anjou|Père|1683
bourgogne|quinze|Père|17100215
louis|quinze|Arrière-grand-père|17100215
marie|carlos|Demi-sœur|1661
leopold|carlos|Oncle maternel|1661
bossuet|dauphin|Précepteur|1670
fleury|quinze|Précepteur|1715
regent|quinze|Régence|17150902
simon|regent|Proche conseiller|17150902
louis|anjou|Accepte la succession espagnole|17001116
louis|louise|Liaison|1661
louis|athenais|Liaison|1667
maintenon|athenais|Gouvernante de ses enfants|1669
louis|colbert|Ministre|1665
louis|louvois|Ministre|1662
louvois|vauban|Fortifications|1678
louis|vauban|Maréchalat|1703
louis|rigaud|Commande du portrait|1701
fouquet|fontaine|Mécène|1658
fouquet|lenotre|Jardins de Vaux|1656
fouquet|levau|Architecture de Vaux|1656
fouquet|lebrun|Décors de Vaux|1658
dart|fouquet|Arrestation|16610905
colbert|fouquet|Concurrence aux finances|1661
moliere|lully|Comédies-ballets|1661
moliere|fouquet|Les Fâcheux à Vaux|16610817
racine|boileau|Historiographes du roi|1677
perrault|colbert|Bâtiments du roi|1663
lenotre|louis|Jardins de Versailles|1662
mansart|louis|Chantiers royaux|1675
luc|madeleine|Frère|1678`;
const tables: [number, string, string, string, string, string][] = [
  [
    16480826,
    "La ville barricadée",
    "Palais-Royal",
    "anne mazarin louis",
    "Paris réclame la libération de Broussel. Que peut céder la régente devant son fils ?",
    "paris",
  ],
  [
    16610310,
    "Le fauteuil vide",
    "Vincennes",
    "louis anne fouquet colbert",
    "Mazarin est mort. Qui va désormais arbitrer les dépenses du royaume ?",
    "p10",
  ],
  [
    16610817,
    "La nuit de Vaux",
    "Vaux-le-Vicomte",
    "fouquet louis moliere lenotre",
    "Que donnera-t-on à voir au roi ce soir, et qui paie cette fête ?",
    "fouquet",
  ],
  [
    16820506,
    "Une chambre à Versailles",
    "Versailles",
    "louis mansart colbert claire",
    "La Cour s’installe. Qui logera près du roi et qui paiera les ouvriers ?",
    "timeline",
  ],
  [
    16851018,
    "La frontière fermée",
    "Un relais en Île-de-France",
    "elie claire",
    "L’édit vient d’être révoqué. Faut-il confier un ballot et une adresse à une amie ?",
    "protest",
  ],
  [
    17001116,
    "Une couronne de trop",
    "Versailles",
    "louis dauphin anjou",
    "Le testament espagnol engage les Bourbons. Quels périls une seconde couronne fait-elle courir ?",
    "wars",
  ],
  [
    17150902,
    "Le pli du roi défunt",
    "Paris",
    "regent simon palatine",
    "Le Parlement recompose la Régence. Quelle place pour la famille dans le gouvernement ?",
    "regence",
  ],
  [
    17230222,
    "Treize ans et le gouvernement",
    "Paris",
    "quinze regent fleury",
    "La majorité du roi met fin à la Régence. Quel rôle reste-t-il à chacun ?",
    "regence",
  ],
];
const fiction = {
  source: "Atelier du Grand Siècle · fiction originale",
  confiance: "Inventé" as const,
};
const quetes: Exchange["quetes"] = [
  {
    id: "fil",
    titre: "Le fil d’or",
    importance: 3,
    participants: ["claire", "elie"],
    texte:
      "Versailles, 1682. Claire attend trois mois de salaire. Élie lui propose un marché. Coudre une poche invisible dans son manteau réglerait toute la dette.",
    choix: [
      {
        texte: "Coudre la poche en secret",
        consequence: "Élie garde le patron. Il reviendra vers vous.",
        donne: ["poche"],
        suite: "ballot",
      },
      {
        texte: "Réclamer un reçu signé",
        consequence: "Un nom et une adresse restent sur le reçu.",
        donne: ["recu"],
        suite: "ballot",
      },
      {
        texte: "Refuser ce travail",
        consequence:
          "Claire défait les broderies et revend le fil. Élie cherche une autre maison.",
      },
    ],
    ...fiction,
  },
  {
    id: "ballot",
    titre: "Le ballot de Sedan",
    importance: 2,
    participants: ["elie", "claire"],
    texte:
      "Octobre 1685. Après la révocation, une famille veut faire parvenir des lettres au Refuge. La route est surveillée.",
    choix: [
      {
        texte: "Dissimuler les lettres dans la doublure",
        requis: ["poche"],
        cache: true,
        donne: ["lettres"],
        consequence:
          "Les lettres passent la frontière. Leurs destinataires garderont le silence.",
        suite: "hiver",
      },
      {
        texte: "Remettre le reçu à Élie",
        requis: ["recu"],
        consequence: "Il en brûle le coin où figure l’adresse.",
        suite: "hiver",
      },
      {
        texte: "Défaire le ballot",
        consequence: "Claire rend les lettres. La piste se perd.",
      },
    ],
    ...fiction,
  },
  {
    id: "hiver",
    titre: "Le dernier sac",
    participants: ["madeleine", "luc"],
    texte:
      "Hiver 1709. Luc écrit du front. Au village, Madeleine doit choisir entre nourrir les voisins et garder de quoi semer.",
    choix: [
      {
        texte: "Faire appel aux correspondants d’Élie",
        requis: ["lettres"],
        cache: true,
        consequence: "Un secours arrive par le réseau des familles exilées.",
      },
      {
        texte: "Partager les dernières mesures",
        consequence: "Au printemps, le village doit emprunter sa semence.",
      },
      {
        texte: "Sceller le grenier",
        consequence: "Les champs seront semés. Des voisins ont pris la route.",
      },
    ],
    ...fiction,
  },
];

// Les dates incomplètes sont des bornes de classement, jamais des jours reconstitués.
function indexDate(raw: string) {
  return Number(
    raw.length === 4 ? raw + "1231" : raw.length === 6 ? raw + "31" : raw,
  );
}
function origin(key: string) {
  if (key === "fiction") return fiction;
  if (!Object.hasOwn(sources, key)) throw Error("Référence manquante · " + key);
  return { confiance: "Confirmé" as const, source: sources[key] };
}
export function historique(): Exchange {
  const personnages = rows.map(([id, nom, y, end, ref, role, bio, voice]) => ({
    id,
    nom,
    naissance: Number(y),
    mort: Number(end),
    ...origin(ref),
    portrait: bio,
    role,
    voix: voice,
    etapes: roles[id]?.map(([date, role, texte, voix]) => ({
      date,
      role,
      texte,
      voix,
      source: origin(ref).source,
    })),
  }));
  const organisations = Object.entries(groups).map(([id, nom]) => ({
    id,
    nom,
    type: ["bourbon", "orleans"].includes(id)
      ? "Famille"
      : ["atelier", "lettres", "troupe", "batiments", "cour", "vaux"].includes(
            id,
          )
        ? "Milieu"
        : "Institution",
    source: "Regroupement thématique de l’atelier",
    confiance: "Déduit" as const,
    membres: rows.filter((r) => r[8].split(" ").includes(id)).map((r) => r[0]),
  }));
  const relations: Exchange["relations"] = pairs.split("\n").map((line) => {
    const [de, vers, nature, year] = line.split("|");
    const a = personnages.find((c) => c.id === de)!,
      b = personnages.find((c) => c.id === vers)!;
    return {
      de,
      vers,
      nature,
      date: Number(year),
      source: a.source + " · " + b.source,
      confiance: a.confiance === "Inventé" ? "Inventé" : "Déduit",
    };
  });
  for (const g of organisations)
    for (const id of g.membres) {
      const p = personnages.find((c) => c.id === id)!;
      relations.push({
        de: id,
        vers: g.id,
        nature: g.type === "Famille" ? "Parenté" : "Milieu",
        source: p.source,
        confiance: p.confiance === "Inventé" ? "Inventé" : "Déduit",
        date: p.naissance,
        fin: p.mort,
      });
    }
  const evenements = dates
    .split("\n")
    .map((row) => {
      const [stamp, ref, lieu, titre, texte] = row.split("|");
      const date = indexDate(stamp),
        isPrivate =
          titre === "Une union discrète" || titre === "Préparer la minorité";
      const bornage =
        stamp.length === 4
          ? "Année " + stamp + " · index de fin d’année"
          : stamp.length === 6
            ? "Mars 1685 · index de fin de mois"
            : undefined;
      return {
        titre,
        texte,
        date,
        lieu,
        ...origin(ref),
        passage: bornage,
        publication: isPrivate
          ? undefined
          : date === 16610905
            ? 16610906
            : date,
        temoins: date === 16610905 ? ["dart", "fouquet"] : undefined,
      };
    })
    .sort((a, b) => a.date - b.date);
  return {
    version: 1,
    titre: "Le Grand Siècle — Dans l’ombre du Roi-Soleil",
    calendrier: "Date",
    personnages,
    organisations,
    relations,
    evenements,
    quetes,
    rencontres: tables.map(([date, titre, lieu, ids, sujet, ref]) => ({
      titre,
      date,
      lieu,
      participants: ids.split(" "),
      sujet,
      confiance: "Inventé" as const,
      source: "Mise en situation · " + sources[ref],
    })),
    savoirs: [
      {
        titre: "Les comptes de Vaux",
        texte:
          "La magnificence de la fête ne suffit pas à établir le motif de la disgrâce.",
        date: 16610817,
        source: sources.fouquet,
        confiance: "Déduit",
        lecteurs: [
          {
            qui: "fouquet",
            appris: 16610817,
            niveau: "En partie",
            version:
              "J’ai fait préparer la fête. J’ignore ce qui se dit au Conseil.",
            via: "Scène imaginée à Vaux",
          },
          {
            qui: "colbert",
            appris: 16610817,
            niveau: "Soupçonne",
            version: "Les comptes de la surintendance méritent examen.",
            via: "Interprétation d’atelier",
          },
        ],
      },
      {
        titre: "L’arrestation à Nantes",
        texte: "D’Artagnan arrête Fouquet à Nantes.",
        date: 16610905,
        ...origin("fouquet"),
        lecteurs: [
          {
            qui: "dart",
            appris: 16610905,
            niveau: "Totalement",
            via: "Exécute l’ordre",
          },
          {
            qui: "fouquet",
            appris: 16610905,
            niveau: "Totalement",
            via: "Subit l’arrestation",
          },
          {
            qui: "claire",
            appris: 16610906,
            niveau: "Rumeur",
            version: "On dit que le surintendant a été arrêté.",
            via: "Rumeur fictive de marché",
          },
        ],
      },
      {
        titre: "Le revers du manteau",
        texte: "Élie cache sous la doublure le nom du passeur.",
        date: 16851018,
        secret: true,
        ...fiction,
        lecteurs: [
          {
            qui: "elie",
            appris: 16851018,
            niveau: "Totalement",
            via: "Geste imaginé",
            parole: "Garder le silence",
          },
        ],
      },
      {
        titre: "Le prix d’une miche",
        texte: "Madeleine a mis de côté le grain des semailles.",
        date: 17090210,
        ...fiction,
        lecteurs: [
          {
            qui: "madeleine",
            appris: 17090210,
            niveau: "Totalement",
            via: "Réserve de la ferme",
          },
          {
            qui: "luc",
            appris: 17090220,
            niveau: "En partie",
            version: "Ma sœur dit pouvoir encore semer.",
            via: "Lettre fictive",
          },
        ],
      },
    ],
  };
}
// Directions de jeu. Aucun de ces profils ne prétend décrire une psychologie attestée.
const directions: Record<string, [string, Partial<Card["traits"]>]> = {
  louis: [
    "Faire préciser qui décidera et qui rendra des comptes.",
    { Ambition: 5, Méfiance: 4, Honneur: 4 },
  ],
  anne: [
    "Défendre les droits de mon fils, même face à mes alliés.",
    { Sensibilité: 5, Loyauté: 5 },
  ],
  mazarin: [
    "Gagner du temps et trouver ce qui peut se négocier.",
    { Pragmatisme: 5, Ambition: 5 },
  ],
  fouquet: [
    "Préserver le crédit que mes prêteurs accordent à ma parole.",
    { Sociabilité: 5, Ambition: 5 },
  ],
  colbert: [
    "Exiger les pièces avant d’accepter un chiffre.",
    { Honneur: 5, Pragmatisme: 5, Méfiance: 4 },
  ],
  moliere: [
    "Observer qui rit et qui attend la réaction du roi.",
    { Humour: 5, Curiosité: 5 },
  ],
  lenotre: [
    "Ramener les promesses du maître aux pentes et aux eaux du terrain.",
    { Honneur: 5, Pragmatisme: 5 },
  ],
  mansart: [
    "Faire préciser les délais et le prix des matériaux.",
    { Ambition: 5, Pragmatisme: 5 },
  ],
  claire: [
    "Obtenir le paiement du travail de mon atelier.",
    { Honneur: 5, Pragmatisme: 4 },
  ],
  elie: [
    "Protéger mes proches en taisant les noms et les adresses.",
    { Sensibilité: 5, Méfiance: 4 },
  ],
  dauphin: [
    "Obtenir des garanties pour l’avenir de mes enfants.",
    { Sensibilité: 5, Loyauté: 4 },
  ],
  anjou: [
    "Trouver une place qui me soit propre parmi les princes.",
    { Ambition: 5, Courage: 4 },
  ],
  regent: [
    "Réunir assez d’appuis pour gouverner sans humilier les princes.",
    { Ambition: 5, Pragmatisme: 5 },
  ],
  simon: [
    "Vérifier le rang de chacun et retenir les écarts de préséance.",
    { Honneur: 5, Méfiance: 4 },
  ],
  palatine: [
    "Dire sans détours ce que la prudence fait taire à la Cour.",
    { Sensibilité: 5, Humour: 5 },
  ],
  quinze: [
    "Distinguer ce que je peux décider seul de ce qu’on me conseille.",
    { Curiosité: 5, Méfiance: 4 },
  ],
  fleury: [
    "Aider mon élève à se faire une opinion sans précipitation.",
    { Sensibilité: 5, Loyauté: 4 },
  ],
  luc: [
    "Savoir si ma famille a encore de quoi semer.",
    { Sensibilité: 5, Courage: 4 },
  ],
  madeleine: [
    "Garder les semences nécessaires au printemps.",
    { Pragmatisme: 5, Honneur: 5 },
  ],
};
export function grandSiecle(mode: Frame["freedom"] = "Interprétation"): Book {
  const data = historique();
  const { book, errors } = compileExchange(data);
  if (!book) throw Error(errors.join("\n"));
  if (mode === "Uchronie") book.title += " · Uchronie";
  for (const c of book.cards) {
    if (c.agent) {
      c.note += "\nVoix et intentions imaginées pour le jeu de rôle.";
      const i = book.cards.indexOf(c);
      const direction = directions[rows[i][0]];
      if (direction) {
        const [goal, profile] = direction;
        c.identity.background.Priorité = goal;
        c.identity.publicNotes.push("Priorité");
        Object.assign(c.traits, profile);
      }
      c.color =
        rows[i][4] === "fiction"
          ? "#83cbb9"
          : rows[i][8].includes("bourbon")
            ? "#e9b86f"
            : "#97b6e4";
      c.story.life = c.story.appearance;
      c.story.appearance = "";
    }
    for (const m of c.story.members) {
      const p = book.cards.find((v) => v.id === m.who)!;
      m.start = p.since;
      m.end = p.until;
    }
  }
  for (const m of book.meetings) {
    m.frame!.freedom = mode;
    m.seats = m.seats.map((s) =>
      invitation(book.cards.find((c) => c.id === s.who)!),
    );
    m.bonds = baseline(book, m);
    m.moment = "Reconstitution fictive";
    m.tone =
      mode === "Documentaire"
        ? "Notes de synthèse sourcées de Sillage"
        : "Dialogue inventé. Respecter les connaissances à cette date.";
  }
  book.sources.forEach((s) => (s.author = "Synthèse de Sillage"));
  return book;
}
export function compareHistory(data: Exchange) {
  const ref = historique();
  const names = new Set(
    (data.personnages || [])
      .flatMap((p) => [p.nom, ...(p.alias || [])])
      .map(norm),
  );
  const found = ref.personnages!.filter((p) => names.has(norm(p.nom))).length;
  const years = new Set(ref.evenements!.map((e) => e.date));
  const matching = (data.evenements || []).filter(
    (e) => data.calendrier === "Date" && years.has(e.date),
  ).length;
  return { found, matching, total: ref.personnages!.length };
}
export function corpus() {
  const ref = historique();
  return (
    "# Repères du Grand Siècle · notes de Sillage\n" +
    ref
      .evenements!.map(
        (e) =>
          "• " +
          (e.passage || e.date) +
          " · " +
          e.titre +
          "\n" +
          e.lieu +
          ". " +
          e.texte,
      )
      .join("\n\n")
  );
}
