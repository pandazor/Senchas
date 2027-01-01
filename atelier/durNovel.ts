import { blank, newCard, id } from "./model";
import { appendPage, role } from "./manuscript";

// Les positions sont celles du calendrier de Dûr. Le roman est une copie de travail
// indépendante, pas un ensemble d'événements à injecter dans une simulation.
const volumes = ["La place du huit", "La maison des copies", "Les deux Loïs"];
const chapters: [number, string, string, string, string, string][] = [
  [
    28,
    "Ce qui tient dans une poche",
    "Éline",
    "La chambre de garde",
    "Quand Dagna mourut, Éline hérita de ses poches. Il fallut deux heures pour les vider. Il y avait des épingles, trois dents de lait dans un petit pot et une liste des malades qui avaient rendu leurs béquilles. En bas de la liste, Dagna avait écrit son propre nom.",
    "Au moment de donner la blouse à laver, Éline sentit sous ses doigts une poche cousue dans la doublure. Un reçu y dormait, plié en huit. Sur l’enveloppe, une consigne.\nÀ vérifier.\nÉline remit le papier à sa place et décousit la poche entière.",
  ],
  [
    1,
    "Le bruit des caisses",
    "Dagna|Nélo",
    "Le débarcadère",
    "Vingt-sept ans plus tôt, Dagna comptait les caisses au bruit. Un choc sourd, deux petits coups secs. On les posait sur le quai, on les faisait basculer sur la charrette. À sept, les hommes avaient détaché les amarres.",
    "— Huit, répéta Nélo.\n— Tu as les oreilles pleines d’eau.\n— Et toi, tu dors debout. Regarde mon manifeste.\nDagna y posa le doigt. Pour lire, elle avait besoin de ses lunettes. Pour reconnaître un huit de Nélo, non. Il le dessinait en deux ronds qui ne se touchaient jamais.",
  ],
  [
    8,
    "Le prix d’une chaise",
    "Orven|Dagna",
    "Chez Orven",
    "Le garçon qui avait travaillé au déchargement choisit la chaise la plus près de la sortie. Orven la lui vendit pour un sou.\n— Quand ils viendront demander ce que tu faisais chez moi, je leur montrerai le livre des ventes.",
    "— Et mon nom ? demanda le garçon.\nDagna tourna le livre vers lui. Dans la colonne des clients, Orven avait inscrit une description minutieuse de la chaise, jusqu’à la patte qu’il avait raccourcie par erreur. Le garçon partit avec elle sur le dos.",
  ],
  [
    33,
    "Une addition",
    "Éline|Nélo",
    "Le dispensaire",
    "Nélo avait fini par se présenter à la consultation du jeudi. Il se plaignait de sa main. Éline lui fit fermer les doigts sur l’un des flacons de la livraison d’autrefois, qu’elle avait gardé pour les boutons.",
    "— Je veux bien qu’on recompte ensemble, dit-il. Pourvu que tu me laisses commencer chez moi, à l’embarquement.\nIl avait lâché le flacon. Entre deux lames du plancher brillait un bouton de nacre. Éline se mit à genoux pour le chercher et trouva six autres boutons.",
  ],
  [
    36,
    "La huitième ligne",
    "Éline|Maëra",
    "Quai de Dûr",
    "Maëra avait apporté deux enveloppes. Éline n’en avait demandé qu’une.\n\n— Vous avez trouvé d’autres témoins ?\n\n— Asseyez-vous donc. Vous me donnez le torticolis.\n\nÉline s’assit sur la borne d’amarrage, à côté de la douanière. La marée remontait. En contrebas, un mousse s’escrimait à décoller du flanc d’une barque les lettres de son ancien nom.\n\nElle sortit le reçu de Dagna et l’aplatit sur ses genoux.\n\n— Quand on m’a donné ses affaires, on m’a dit qu’il y avait une ligne vide. Je me suis représenté ça pendant huit ans. Une ligne propre, bien droite, avec un huit devant.\n\nMaëra se pencha.\n\n— Je ne vois rien.\n\n— Justement. Regardez où elle a signé.\n\nIl fallait avoir travaillé avec Dagna pour reconnaître, dans ce petit tas de lettres écrasées contre le bord inférieur du papier, l’écriture ample qui avait appris à Éline à former ses majuscules. Au dispensaire, les jours de grande affluence, on la reconnaissait de l’autre bout de la salle au bruit que faisait sa plume.\n\n— Elle avait la place de signer là, dit Éline, juste sous la septième caisse. Pourquoi est-ce qu’elle est descendue si bas ?\n\n— Qu’est-ce que vous avez fait de ce papier pendant huit ans ?\n\nÉline replia le reçu.\n\n— J’ai fait ce que j’ai pu avec les affaires de Dagna.",
    "Le mousse avait réussi à ôter le premier E. Il le portait autour du cou comme un fer à cheval.\n\n— Accepteriez-vous de vérifier ce dossier avec moi ?\n\n— D’accord, à condition de garder les noms sous scellés.\n\nMaëra posa la première enveloppe sur les genoux d’Éline.\n\n— Et dans l’autre ?\n\n— La demande de consultation. Celui qui signe en premier a priorité sur le dossier.\n\n— Maëra, si mon nom passe au conseil, demain matin j’ai douze familles devant la porte du dispensaire.\n\n— Onze, dit la douanière. Les miens savent déjà que je suis ici.\n\nElle déplia la demande, ôta le capuchon de son stylo avec les dents et tendit le tout à Éline.\n\nTout en bas de la feuille, Maëra avait déjà signé.\n\nAu-dessus de son nom, elle avait laissé une ligne.",
  ],
  [
    37,
    "Le grand livre de Silas",
    "Éline|Maëra",
    "Le conseil",
    "Une même page du grand livre de Silas mentionnait le reçu et les frais de table du Sillage gris. Éline lut le menu à voix haute. Au troisième poisson, Maëra éclata de rire.",
    "— Il me faut leur voix au conseil, dit Éline.\n— Alors va leur demander à quelle heure ils dînent.\nÉline s’y rendit à six heures avec son panier de pansements. Onze convives sur douze avaient déjà été ses patients.",
  ],
  [
    39,
    "Les mains vides",
    "Maëra|Éline",
    "Les douanes",
    "Cette fois, Maëra refusa. Elle avait même pris soin de laisser sa plume à l’autre bout du bureau. Éline attendit qu’elle en donnât la raison. À midi les deux femmes avaient faim.",
    "— Donnez-moi au moins le nom de celui qui vous l’interdit.\n— Vous l’avez sous les yeux.\nPour la première fois, Éline aperçut derrière la vitre le reflet de sa propre figure. Elle avait la bouche serrée de Dagna les jours d’amputation.",
  ],
  [
    52,
    "Une école du soir",
    "Éline",
    "Le dispensaire",
    "À la nuit tombée, Éline enseignait aux enfants du port à faire des additions. Chacun apportait un compte de chez lui. Un soir, une petite lui donna la facture de l’enterrement de Dagna.",
    "Le marchand de drap avait fait payer deux poches neuves pour la blouse mortuaire. Éline régla la somme à la petite, avec intérêts. Le lendemain elle lui apprit à calculer les intérêts.",
  ],
  [
    59,
    "Le patron de couture",
    "Orel Sorin",
    "La chambre de garde",
    "Orel Sorin reçut le papier et la poche. Éline avait laissé sur le tissu un trait noir à l’endroit où elle portait le pouce pour se rassurer de sa présence.",
    "Orel étala le tissu sur une feuille de journal et en releva le patron. Au bord de la couture on distinguait encore les trous d’une ligne de points plus ancienne. Il en dessina deux rangées.",
  ],
  [
    60,
    "Un an de garde",
    "Nils",
    "La voilerie",
    "Un an après, ce fut au tour de Nils de recevoir le tout. Il en voulut à Orel de lui avoir laissé si peu de temps pour apprendre à coudre. Son premier essai lui coûta l’ongle du pouce.",
    "La voilière lui montra comment se servir d’une paumelle. Il en fit une seconde pour la main gauche. À la fin de la semaine, tout le port sut que la voilière et lui dormaient dans le même lit.",
  ],
  [
    63,
    "Par transparence",
    "Nils",
    "La voilerie",
    "Nils lut enfin le reçu. Il le tint contre la vitre, comme une voile qu’on inspecte pour y chercher des trous. Une forêt de petits huit lui apparut.",
    "La voilière replia le papier. Les huit disparurent.\n— Tu vois les mailles du rideau, mon cœur.\nIls rirent si fort que le bébé se réveilla. Des années plus tard elle jurait encore que c’était lui qui avait ri le premier.",
  ],
  [
    91,
    "La chambre sèche",
    "Zélie",
    "Les archives",
    "Zélie avait attendu un hiver après la mort de Nils pour ouvrir le paquet. Elle choisit le jour où la mer envahit les caves de la douane. Les archives montaient l’escalier de main en main.",
    "Au dernier étage, elle lut le reçu et le suspendit avec les pièces humides. Les visiteurs du dimanche voulurent tous en avoir une copie. Zélie en fit une, pour voir. À la tombée du jour elle avait assez d’argent pour louer la chambre.",
  ],
  [
    101,
    "Tarif des absents",
    "Zélie",
    "La maison des copies",
    "Dix ans plus tard, la chambre avait gagné deux fenêtres et un escalier extérieur. Zélie facturait une pièce la copie, deux la lecture à haute voix. Les gens qui venaient chercher un nom parmi les morts entraient gratuitement.",
    "— Et si je ne trouve personne ?\n— Revenez demain.\nElle disait ça depuis dix ans au même homme. Le lendemain il revint avec une planche pour réparer la dernière marche.",
  ],
  [
    113,
    "L’encre brune",
    "Zélie",
    "La maison des copies",
    "Un négociant offrit de payer l’année entière pour une copie où la huitième ligne porterait la mention « perdue en mer ». Il avait apporté l’encre brune dont se servait le dispensaire.",
    "Zélie lui vendit de quoi écrire lui-même cette phrase, à la table des visiteurs. Elle le regarda signer. Puis elle classa sa déclaration à son nom, dans le tiroir des opinions.",
  ],
  [
    122,
    "Le quatrième Célian",
    "Célian",
    "La maison des copies",
    "Depuis deux ans que Zélie lui avait laissé la clef, Célian redoutait de lire l’original. Son père, son grand-père et son arrière-grand-père s’appelaient aussi Célian. Les trois avaient signé des déclarations.",
    "Le papier ne disait rien d’eux. Célian se découvrit si soulagé qu’il dut sortir prendre l’air. Du haut de l’escalier il aperçut sa fille en train de baptiser un chat. Il devina le nom avant qu’elle eût fini de le crier.",
  ],
  [
    128,
    "Deux colonnes",
    "Célian",
    "Le marché",
    "Sur les copies du marché, un garçon avait imprimé les chiffres du départ à gauche et ceux de l’arrivée à droite. Au milieu, une belle ligne droite traversait la mer.",
    "— Tu as fait le voyage ? demanda Célian.\n— Jamais.\nCélian lui acheta un billet. Le garçon revint vert, longtemps après la date prévue. La ligne des éditions suivantes ressembla davantage à l’écriture d’un médecin.",
  ],
  [
    140,
    "Un droit de réponse",
    "Célian",
    "Le tribunal",
    "La ville assigna la maison des copies pour avoir laissé le public accuser les morts. Le greffier arriva avec une brouette. Il en fallut trois pour emporter le tiroir des opinions.",
    "À l’audience, Célian réclama pour les morts le droit de répondre. Le juge, qui bâillait, accorda un délai de trente jours. Ce fut la seule décision unanime de la journée.",
  ],
  [
    151,
    "Le bruit du tiroir",
    "Lys",
    "Les archives",
    "Lys apprit la mort de Célian au bruit du tiroir qu’on rapportait du tribunal. Elle reconnut le grincement du bois gonflé. On avait remis sous la poignée la clef et la vieille poche.",
    "Elle plaça le tiroir assez bas pour que les enfants pussent le consulter. En une semaine on y trouva cinq excuses, une menace de fuite aux îles et une recette pour faire lever le pain sans levain.",
  ],
  [
    153,
    "La marge",
    "Lys",
    "La salle de lecture",
    "Le jour de sa première lecture, Lys recouvrit de sa main la partie écrite du reçu. Elle invita les visiteurs à décrire ce qui restait. Une femme dit qu’elle voyait de la place pour sa mère.",
    "— Votre mère travaillait aux quais ?\n— Elle attendait les remèdes.\nLys tourna la page du registre des visites. En haut de la suivante, elle traça une colonne pour ceux qui avaient attendu.",
  ],
  [
    162,
    "Les lits",
    "Lys",
    "Le dispensaire",
    "La nouvelle colonne se remplit de numéros de lit. Au dispensaire, on attribuait le même lit à plusieurs personnes dans la journée. Pour s’y retrouver, Lys demanda qu’on lui donne aussi l’heure.",
    "— L’heure du port ou celle de l’hôpital ?\nLys leva les yeux vers les deux horloges. Depuis l’enfance, elle réglait sa marche sur l’écart entre les sonneries. C’était juste le temps d’avaler une soupe.",
  ],
  [
    170,
    "Une heure de soupe",
    "Lys",
    "La cuisine",
    "Le conseil paya une horloge neuve. Le premier jour où les deux cloches sonnèrent ensemble, les aides de nuit mangèrent froid. Le deuxième, on avança l’ouverture de la cuisine.",
    "Le troisième, Lys remit l’ancienne pendule en place. Elle garda la neuve pour les archives. Sur le cadran elle colla une petite étiquette qui disait « heure du conseil ».",
  ],
  [
    181,
    "La clef trouée",
    "Sana Sorin",
    "La maison des copies",
    "Sana Sorin portait la clef que Lys lui avait léguée autour du cou. Quand le soleil donnait à travers le trou, une tache blanche sautillait sur ses vêtements.",
    "Son fils essayait de l’attraper. À mesure qu’il grandissait il apprit à reconnaître la hauteur du soleil à l’endroit où il devait poser ses doigts. Il donnait l’heure avec une précision qui agaçait le conseil.",
  ],
  [
    183,
    "Les heures de garde",
    "Sana Sorin",
    "La salle de lecture",
    "Sana lut le reçu à l’heure du port. Elle le relut à celle du dispensaire. Dans l’intervalle un navire avait accosté, débarqué son fret et quitté le bassin.",
    "À côté du compte de Dagna, elle posa une feuille transparente et dessina le trajet de ce navire. À l’instant où la feuille toucha le papier, une petite fille au premier rang s’écria qu’elle avait trouvé la caisse.",
  ],
  [
    200,
    "La fête du huit",
    "Cal",
    "La grande place",
    "Pour le deuxième centenaire on promena une caisse vide dans les rues de Dûr. Cal, qui détenait depuis six ans le reçu de Sana, le lut au balcon de la maison des copies. À sept la foule cria huit.",
    "Le soir, en ouvrant la caisse, il y trouva sept pétitions et un bol de soupe. Le bol était encore chaud. Il se brûla les lèvres en pensant à tout ce qu’un homme pouvait faire entre deux coups de cloche.",
  ],
  [
    201,
    "Pétition numéro un",
    "Cal",
    "Le bureau de nuit",
    "La première pétition tenait sur une étiquette à bagage. « Ouvrez la nuit. » Au verso quelqu’un avait inscrit la liste des gens qui pouvaient se relayer pour tenir la lampe.",
    "Cal se présenta au bureau de nuit avec une lampe neuve. La première visiteuse souffla dessus.\n— Vous voulez qu’on me voie de chez moi ?",
  ],
  [
    208,
    "Le guichet bas",
    "Cal",
    "La maison des copies",
    "Il fit percer un guichet à hauteur de chaise. Les visiteurs y glissaient leurs textes. Une ficelle permettait de sonner quand ils avaient fini. On ne voyait que les mains.",
    "Un soir la ficelle tinta deux fois. Une main gauche tendait une page toute blanche. Cal la prit et attendit. La main revint pour lui offrir une plume.",
  ],
  [
    212,
    "L’écriture d’Ari",
    "Ari",
    "Le guichet",
    "Ari avait repris le guichet l’année précédente. À la lecture de l’original, une chose lui parut insupportable. Tout Dûr connaissait la signature de Dagna et personne ne savait imiter celle d’une main qui tremble.",
    "Alors Ari passa la nuit à écrire sous la dictée d’une femme qui sanglotait de colère. Au matin elles avaient rempli trois pages. Quand vint le moment de signer, la femme demanda à Ari de lui tenir le poignet.",
  ],
  [
    225,
    "Les signatures doubles",
    "Ari",
    "La douane",
    "La douane rejeta la première déclaration à deux signatures. Le règlement exigeait une main responsable. Ari réclama le règlement et compta les signatures au bas de la page.",
    "— Quatorze, dit Ari.\nLe douanier recompta lentement. Il referma la porte du bureau et demanda à mi-voix où se trouvait le guichet de nuit.",
  ],
  [
    239,
    "Deux berceaux",
    "Ari",
    "Le dispensaire",
    "On donna le prénom de Loïs à deux enfants nés la même nuit. Ari avait proposé de les distinguer par l’heure de naissance. La sage-femme lui demanda d’un ton très doux quelle horloge il fallait croire.",
    "Dans le livre du dispensaire les deux noms tenaient côte à côte. Ari laissa entre eux assez d’espace pour qu’on pût ajouter les noms de famille une fois les parents d’accord.",
  ],
  [
    242,
    "Sorin",
    "Loïs Sorin",
    "La salle de lecture",
    "Loïs Sorin apprit à lire sur les genoux de la femme qui lui gardait le reçu depuis la mort d’Ari. À trois ans, elle reconnaissait surtout les chiffres. Elle en savait un de plus que Dagna et tenait à le faire savoir.",
    "— Écris-le, dit la femme en lui donnant une ardoise.\nLoïs traça deux ronds bien séparés. Elle en offrit un à l’autre Loïs qui attendait son tour sur la marche.",
  ],
  [
    254,
    "Lande",
    "Loïs Lande|Loïs Sorin",
    "Le port",
    "À quinze ans Loïs Lande partit en mer. Loïs Sorin lui offrit une copie du reçu roulée dans un tube de cuivre. Au retour, le tube contenait une carte des courants.",
    "— Tu crois toujours qu’elle a pu flotter aussi loin ?\n— Je crois surtout que tu devrais sortir un peu de cette maison.\nElles embarquèrent ensemble à la marée du matin.",
  ],
  [
    262,
    "Le banc des remèdes",
    "Loïs Sorin|Loïs Lande",
    "Le chenal",
    "Sur le banc de sable on trouvait des bouchons par centaines. Loïs Sorin, pieds nus dans la vase, en ramassa un à l’enseigne du dispensaire. Elle eut le temps d’être heureuse avant de voir la date.",
    "Loïs Lande lui prit la main. Le bouchon avait trois mois. Elles rentrèrent avec deux sacs pleins, que les aides de nuit leur achetèrent au poids.",
  ],
  [
    271,
    "Le dernier trajet",
    "Loïs Lande",
    "Le dispensaire",
    "Après l’enterrement de Loïs Sorin, Loïs Lande fit à pied le trajet du quai au dispensaire, la poche de Dagna contre le ventre. Elle s’arrêta sept fois pour reprendre son souffle.",
    "À la huitième elle entra chez la voilière et demanda qu’on recouse la poche dans la doublure de son manteau. Elle ne voulait plus avoir à la tenir.",
  ],
  [
    276,
    "La feuille volante",
    "Loïs Lande",
    "La maison des copies",
    "Cinq ans passèrent avant que Loïs Lande se décide à défaire les points. En lisant le reçu, elle comprit pourquoi son amie l’avait si souvent invitée à sortir. La fenêtre donnait sur un mur.",
    "Elle fit ouvrir une seconde fenêtre, côté mer. Le premier coup de vent emporta le formulaire que lui tendait l’entrepreneur. Ils le regardèrent filer au ras des toits, soulagés de voir qu’il savait voler.",
  ],
  [
    292,
    "La déposition",
    "Loïs Lande",
    "Le guichet",
    "Une nuit, au guichet, une voix demanda si l’on avait retrouvé la huitième caisse. Loïs répondit qu’elle avait passé sa vie à la chercher. La voix voulut savoir si c’était payé.",
    "— Très mal. Entrez donc, je vais vous montrer.\nUn garçon mouillé jusqu’aux os se glissa par la porte. Elle lui donna une serviette et lui apprit à changer la mèche.",
  ],
  [
    300,
    "Le prochain arrivage",
    "Loïs Lande",
    "Quai de Dûr",
    "Trois siècles après la livraison, le garçon du guichet rapporta la caisse de la fête sur le quai. Il y avait mis des couvertures sèches et le petit pot où Dagna gardait les dents de lait. Les enfants y rangeaient les boutons perdus.",
    "À la tombée du jour, une barque demanda l’autorisation d’accoster. Une femme à bord tenait un enfant dans ses bras.\n— Vous avez encore de la place ?\nLe garçon ouvrit le registre neuf. Il avait prévu une ligne pour le nom, une pour l’heure, une pour le navire.\n— Oui, dit-il en tournant la page. Tenez, prenez tout le dos.",
  ],
];
const occupations: Record<string, string> = {
  Dagna: "Responsable du dispensaire",
  Nélo: "Expéditeur",
  Orven: "Tavernier",
  Éline: "Infirmière",
  Maëra: "Douanière",
  Nils: "Voilier",
  Zélie: "Copiste",
  "Loïs Lande": "Marin",
};
export function novelDemo() {
  const b = blank("Les mémoires de Dûr"),
    m = b.manuscript;
  b.clock = "Jour";
  const cast = new Map<string, string>();
  for (const name of new Set(chapters.flatMap((x) => x[2].split("|")))) {
    const c = newCard(
      name,
      "Personnage",
      55 + (cast.size % 4) * 300,
      50 + Math.floor(cast.size / 4) * 205,
    );
    c.fields[4].value = occupations[name] || "Dépositaire du reçu";
    c.voice =
      name === "Dagna"
        ? "Laissez-moi finir ce pansement."
        : name === "Éline"
          ? "Dites-moi ce que vous voyez."
          : name === "Maëra"
            ? "Qui d’autre aura accès à la pièce ?"
            : "Je vous écoute.";
    cast.set(name, c.id);
    b.cards.push(c);
  }
  const memories: [number, string, string, string][] = [
    [
      10,
      "Nélo",
      "L’embarquement",
      "J’ai fait charger huit caisses. Je peux garantir le départ, rien de plus.",
    ],
    [
      10,
      "Dagna",
      "Le déchargement",
      "J’en ai compté sept au bruit. Ne me faites pas signer pour une caisse que je n’ai pas reçue.",
    ],
    [
      2800,
      "Orven",
      "La chaise",
      "Je lui ai vendu la chaise pour un sou. Ça lui donne une raison d’être venu.",
    ],
    [
      10216,
      "Éline",
      "La poche de Dagna",
      "J’ai trouvé une enveloppe dans la doublure de sa blouse. Je n’ai pas encore le courage de l’ouvrir.",
    ],
    [
      12854,
      "Éline",
      "Le reçu original",
      "J’ai lu le reçu. Dagna a signé tout en bas et la huitième ligne est vide.",
    ],
    [
      13128,
      "Maëra",
      "Les scellés",
      "Je vérifierai le dossier à condition de garder les noms sous scellés.",
    ],
    [
      13128,
      "Maëra",
      "La priorité",
      "Le premier signataire passe en priorité. J’ai deux enveloppes avec moi.",
    ],
    [
      13128,
      "Éline",
      "Le rendez-vous",
      "Je veux comprendre pourquoi elle a signé si bas sans mettre les familles en danger.",
    ],
    [
      87000,
      "Ari",
      "Les prénoms",
      "J’ai laissé assez de place pour deux noms de famille sur le registre.",
    ],
    [
      92600,
      "Loïs Lande",
      "Les courants",
      "J’ai rapporté une carte des courants dans un tube de cuivre.",
    ],
    [
      92600,
      "Loïs Sorin",
      "La copie",
      "Je lui avais confié une copie du reçu pour son voyage. Je veux savoir si la caisse a pu dériver.",
    ],
  ];
  for (const [at, n, title, text] of memories) {
    b.timeline.push({
      id: id(),
      period: 0,
      at,
      title,
      text,
      place: "Dûr",
      moment: "",
      reveal: at,
      witnesses: [
        {
          who: cast.get(n)!,
          learned: at,
          text,
          source: title,
          share: true,
          confidence: 5,
          emotion: "Calme",
        },
      ],
    });
  }
  volumes.forEach((v, j) => {
    const t = appendPage(
      m,
      "Tome",
      "",
      "Tome " + ["I", "II", "III"][j] + " · " + v,
    );
    chapters
      .slice(j * 12, j * 12 + 12)
      .forEach(([year, title, names, place, a, z], i) => {
        const h = appendPage(m, "Chapitre", t.id, i + 1 + ". " + title);
        const actors = names.split("|").map((n) => role(cast.get(n)!, n));
        [a, z].forEach((body, k) => {
          const p = appendPage(
            m,
            "Scène",
            h.id,
            year === 36
              ? k
                ? "La demande"
                : "Les enveloppes"
              : (k ? "Le contrechamp" : "L’ouverture") + " · an " + year,
          );
          p.at =
            year === 36
              ? 13128
              : year === 28
                ? 10216
                : year === 1
                  ? 10
                  : year * 365 + 5 + k;
          p.place = place;
          p.path = "main";
          p.cast = structuredClone(actors);
          p.pov = p.cast[0].who;
          p.text = (k ? "" : "*An " + year + " · " + place + "*\n\n") + body;
          p.status = "Brouillon";
          p.source =
            "Adaptation romanesque · an " +
            year +
            " · Les mémoires de Dûr. La chaîne de transmission du reçu est tirée du journal sur trois siècles. Les scènes de la maison des copies, les liens familiaux, les dates intermédiaires et les dialogues sont imaginés.";
          p.threads =
            j === 0
              ? "Le reçu de Dagna"
              : j === 1
                ? "Le droit de témoigner"
                : "La transmission";
          if (year === 36) {
            p.source =
              "Journal · lecture de la pièce par Éline au jour 12 854, rencontre avec Maëra au jour 13 128. L’enquête rejoint la campagne du Sillage gris par le grand livre de Silas. Les deux répliques sur la vérification et les scellés viennent de la rencontre.";
            p.notes =
              "Inventions du brouillon · les enveloppes, le mousse, la famille de Maëra et les signatures. Qui a signé en premier ?";
            p.cast[0].emotion = "Inquiétude";
            p.ambiance =
              "La marée monte sur le quai. Un mousse enlève les lettres du nom d’une barque.";
            p.tension = "L’ouverture du dossier menace l’anonymat du témoin.";
            p.goal = "Obtenir une vérification du reçu sans livrer de noms.";
            p.cast[0].goal = "Comprendre la signature de Dagna.";
            p.cast[1].privateGoal = "Protéger les familles.";
            if (k) p.reveals = "Maëra avait déjà signé";
          }
          if (year === 28 && k) p.reveals = "Le reçu";
          if (year === 33) p.needs = "Le reçu";
        });
      });
  });
  return b;
}
