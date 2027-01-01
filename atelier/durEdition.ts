import { extendedDemo } from "./durLong";
import {
  addRemark,
  currentMark,
  getGoal,
  groups,
  putDraft,
  withDraft,
} from "./edition";

// Annotations de démonstration écrites pour l’exercice. Elles ne proviennent pas du serveur de l’auteur.
const margins = [
  "Je reviens à la mort de Dagna. J’ai presque oublié qu’Éline avait pris toute la poche.",
  "Le huit de Nélo se reconnaît au premier coup d’œil. Je guetterai le prochain.",
  "Un sou pour avoir le droit de rester anonyme. Je comprends enfin le prix de la chaise.",
  "Je recompte les boutons avec Éline, mais je ne sais plus si je peux croire Nélo.",
  "Cette ligne qu’elle lui laisse en haut du papier m’a fait changer d’avis sur Maëra.",
  "J’ai peur que la plaisanterie sur les convives se retourne contre le dispensaire.",
  "Le reflet me dit à quel point Éline ressemble à Dagna.",
  "Pourquoi a-t-on payé deux poches neuves ? J’ai rouvert le premier chapitre.",
  "Deux rangées de points. Qui avait déjà ouvert la doublure ?",
  "La blessure de Nils rend la couture douloureusement concrète.",
  "Je me suis laissé prendre au piège des rideaux.",
  "Avec la crue, la preuve la plus fragile devient un gagne-pain.",
  "Je ne sais pas si l’homme revient chercher un nom ou voir Zélie.",
  "Le tiroir des opinions est une réponse délicieuse au marchand.",
  "Les prénoms répétés me perdent. Qui avait encore la clef ?",
  "La colonne du milieu me semble dangereusement facile à remplir.",
  "Les brouettes me font rire avant que je mesure la menace.",
  "J’ai compris que Célian était mort avant de lire son nom.",
  "Je guette enfin les blancs plutôt que les chiffres.",
  "À force de numéros je perds les gens de vue.",
  "Le repas refroidi suffit à expliquer le désaccord des deux horloges.",
  "J’imaginais la clef comme un poids. La lumière me surprend.",
  "Je voudrais connaître la version du bateau qui vient d’arriver.",
  "J’avais oublié combien cette caisse pouvait contenir.",
  "Qui n’a jamais pu venir témoigner le jour ?",
  "Je tends la main pour tirer la ficelle en même temps que le visiteur.",
  "Tout le monde connaît la signature, mais qui connaît le geste ?",
  "Je crains de voir le règlement se refermer sur Ari.",
  "La question de la sage-femme me ramène aux horloges.",
  "Deux ronds séparés. J’ai reconnu le geste de Nélo avant son nom.",
  "En mer, je distingue mieux les deux Loïs.",
  "Je voulais croire au bouchon autant qu’elles.",
  "Au huitième arrêt, j’ai repensé au premier fil coupé par Éline.",
  "Après le deuil, j’avais besoin de cette fenêtre.",
  "Je m’attendais à une réponse. Loïs donne du travail au garçon.",
  "Je reconnais le pot. J’accepte de quitter le quai avec une question.",
];
const tension = [
  58, 78, 67, 61, 83, 60, 55, 48, 70, 44, 40, 87, 38, 86, 54, 49, 82, 72, 48,
  33, 52, 32, 63, 79, 51, 43, 61, 67, 44, 53, 64, 80, 74, 45, 73, 55,
];
export function secondEdition() {
  const b = extendedDemo(),
    m = b.manuscript,
    e = m.edition,
    chapters = groups(m);
  b.title = "Les mémoires de Dûr · Deuxième édition";
  const model = "Exemple rédigé pour l’atelier";
  const profile = e.profiles[4];
  chapters.forEach(({ id }, i) => {
    const goal = getGoal(m, id);
    goal.values = [
      80,
      i === 32 ? 90 : 30,
      25,
      80,
      i === 0 ? 45 : 60,
      10,
      75,
      85,
    ];
    if (!i) {
      goal.subject = "Nélo";
      goal.ideas = [
        "Éline emporte toute la poche.",
        "Le papier compte plus que la cause du décès.",
        "La raison du pliage.",
        "Le geste est seulement un geste de deuil.",
      ];
    }
    e.goals.push(goal);
    const n = tension[i];
    e.readings.push({
      id: crypto.randomUUID(),
      target: id,
      stamp: currentMark(m, id),
      profile,
      model,
      time: Date.now(),
      side: "lecture",
      pair: "",
      draft: "",
      avis: margins[i],
      notes: !i
        ? [75, 56, 10, 65, 58, 12, 60, 75]
        : [
            Math.min(n + 20, 97),
            i === 32 ? 90 : 28,
            i === 1 ? 73 : 30,
            [14, 19].includes(i) ? 42 : 80,
            n,
            Math.max(4, 70 - n),
            i >= 28 ? 88 : 63,
            Math.min(n + 20, 95),
          ],
      mystere: "ouvert",
    });
  });
  const note = (i: number) =>
    addRemark(m, chapters[i].id, margins[i], profile.name);
  note(35).verdict = "Effet voulu";
  const final = note(32);
  final.instruction =
    "Faire entendre l’écho de la couture du premier chapitre à travers le pas de Loïs.";
  const middle = note(14);
  middle.verdict = "À corriger";
  middle.instruction = "Distinguer les générations avec un objet transmis.";
  note(1).verdict = "Fausse piste volontaire";
  const guard = addRemark(
    m,
    chapters[0].id,
    "La consigne reste ambiguë.",
    "Auteur",
  );
  guard.verdict = "Effet voulu";
  guard.instruction =
    "Conserver « À vérifier », le reçu plié en huit et la poche entière. Garder la cause de la mort de Dagna hors champ.";
  const first = note(0);
  first.verdict = "À améliorer";
  first.instruction =
    "Ramener le regard vers la couture. Laisser parler les mains d’Éline.";
  const p = chapters[0].pages[2];
  putDraft(
    m,
    middle,
    chapters[14].pages[0],
    "Narrative",
    "Le jour où Zélie lui avait remis la clef, elle avait écrit sur l’étiquette « Célian ». Il avait pris la plume pour ajouter « le quatrième ».\n\nLes trois autres avaient chacun laissé une déclaration dans le tiroir. Son père. Son grand-père. Le père de son grand-père.\n\nVoilà deux ans que le quatrième ouvrait la maison tous les matins. Il n’avait toujours pas osé lire l’original.",
    model,
  );
  putDraft(
    m,
    final,
    chapters[32].pages[2],
    "Émotionnelle",
    "À la huitième, elle poussa la porte de la voilière. Elle ôta son manteau et posa dessus la poche de Dagna.\n\n— Où voulez-vous que je la couse ?\n— Dans la doublure. Comme elle était.\n\nLa voilière lui tendit une épingle. Loïs dut s’y reprendre à deux fois pour ouvrir la main.",
    model,
  );
  putDraft(
    m,
    first,
    p,
    "Émotionnelle",
    "Il restait un dernier fil à couper. Éline savait comment Dagna l’aurait cassé, d’un coup sec entre ses dents.\n\nLa poche cousue dans la doublure renfermait un reçu plié en huit. Sur l’enveloppe, deux mots de sa main.\n\nÀ vérifier.\n\nÉline remit le papier dans la poche et décousit la poche entière.",
    model,
  );
  const d = putDraft(
    m,
    first,
    p,
    "Conservatrice",
    "Au moment de donner la blouse à laver, Éline accrocha un ongle dans la doublure. Elle suivit du doigt la couture d’une poche. Un reçu y dormait, plié en huit.\n\nSur l’enveloppe, une consigne.\nÀ vérifier.\n\nÉline remit le papier à sa place et décousit la poche entière.",
    model,
  );
  const pair = crypto.randomUUID();
  const r = e.readings[0];
  e.readings.push(
    { ...r, id: crypto.randomUUID(), side: "initial", pair, draft: d.id },
    {
      ...r,
      id: crypto.randomUUID(),
      side: "montage",
      stamp: currentMark(withDraft(m, d), r.target),
      pair,
      draft: d.id,
      avis: "Je me demande qui a cousu cette poche et pourquoi Éline emporte le tissu avec le papier.",
      notes: [92, 42, 10, 85, 62, 7, 74, 91],
    },
  );
  return b;
}
