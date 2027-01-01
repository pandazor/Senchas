import { novelDemo } from "./durNovel";
import { page } from "./manuscriptModel";
import impressions from "./durImpressions.json";
import { memorize, recordReport } from "./narrativeMemory";
import { sequence } from "./manuscript";
import passages from "./durLong.json";

export function extendedDemo() {
  const b = novelDemo(),
    m = b.manuscript,
    seq = sequence(m);
  b.title += " · Version longue";
  m.studio.synopsis =
    "À Dûr, une pièce du dispensaire passe de main en main. Qui peut témoigner sans perdre son anonymat ?";
  m.studio.shareSynopsis = true;
  passages.forEach(({ title, text }, i) => {
    const a = seq[2 * i];
    const q = page("Scène", a.parent, title);
    Object.assign(q, {
      text,
      at: a.at,
      path: a.path,
      place: a.place,
      pov: a.pov,
      cast: structuredClone(a.cast),
      threads: a.threads,
      status: "Brouillon",
      source:
        "Interlude de fiction · propositions de Mistral Small 3.2 via LM Studio, réécrites et raccordées au manuscrit.",
    });
    m.pages.splice(m.pages.indexOf(a) + 1, 0, q);
  });
  const trace = (n: number, subject: string, detail: string, to?: number) => {
    const e = memorize(m, seq[n - 1], subject, detail);
    e.category = to ? "Indice" : "Objet";
    e.status = "Fait établi";
    e.shared = true;
    if (to) e.payoff = seq[to - 1].id;
    return e;
  };
  trace(1, "Le pot de Dagna", "Trois dents de lait dans un petit pot.", 72);
  trace(2, "La poche", "Éline découd la poche où dormait le reçu.", 65);
  trace(
    4,
    "Le huit de Nélo",
    "Il dessine deux ronds qui ne se touchent jamais.",
    60,
  );
  trace(6, "L’anonymat", "Orven décrit une chaise à la place du client.", 52);
  trace(
    9,
    "Les deux enveloppes",
    "La douanière en apporte deux au lieu d’une.",
    10,
  );
  trace(10, "Qui signe ?", "Maëra signe la première pour épargner Éline.", 54);
  trace(
    12,
    "Les convives",
    "Onze des douze convives ont été soignés par Éline.",
  );
  trace(18, "Les coutures", "Orel relève deux rangées de points.", 66);
  trace(24, "La première copie", "Zélie sauve les pièces de la crue.", 25);
  trace(
    28,
    "Le tiroir des opinions",
    "Les opinions sont archivées sous le nom du déclarant.",
    33,
  );
  trace(
    38,
    "L’attente",
    "Lys réserve une colonne aux gens qui ont attendu.",
    39,
  );
  trace(
    40,
    "Les deux horloges",
    "Il y a juste le temps de manger entre les deux sonneries.",
    57,
  );
  trace(44, "La lumière", "Le fils de Sana lit l’heure au travers de la clef.");
  trace(
    48,
    "La caisse de fête",
    "Elle contient sept pétitions et un bol de soupe.",
    71,
  );
  trace(
    52,
    "La feuille blanche",
    "Une main tend une plume au guichet de nuit.",
    54,
  );
  trace(62, "La carte", "Les deux Loïs embarquent ensemble.", 65);
  const mystery = memorize(
    m,
    seq[3],
    "La huitième caisse",
    "Où est passée la caisse manquante ? Le dernier chapitre laisse cette question ouverte.",
  );
  mystery.category = "Mystère";
  mystery.status = "Hypothèse";
  impressions.forEach((text, i) =>
    recordReport(m, seq[i * 2 + 1], text, "Mistral Small 3.2 · LM Studio"),
  );
  return b;
}
