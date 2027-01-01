import { type Book } from "./model";
import { type World, type Incident } from "./worldModel";
const openings: Record<string, string[]> = {
  Inviter: [
    "Vous avez cinq minutes pour moi ?",
    "J’allais prendre un peu l’air. Vous venez ?",
  ],
  Visiter: [
    "Comment ça va, depuis la dernière fois ?",
    "J’espérais vous trouver ici. On peut parler ?",
    "Je ne vous dérange pas ?",
  ],
  Remercier: [
    "Pour l’autre jour… je tenais à vous remercier.",
    "Je n’ai pas oublié votre geste.",
  ],
  "Présenter ses excuses": [
    "L’autre jour, j’ai insisté. Je vous dois des excuses.",
  ],
  Soutenir: ["Je peux prendre le relais si vous voulez."],
  "Se reposer": ["On s’arrête un moment ?"],
  Travailler: ["On reprend là où on s’était arrêtés ?"],
  Enquêter: ["Vous pourriez m’aider à éclaircir un point ?"],
  Surveiller: ["Vous avez remarqué quelque chose d’inhabituel ?"],
  Écrire: ["J’aimerais avoir de vos nouvelles."],
  Protéger: ["Restez derrière moi, je m’en occupe."],
  Menacer: ["C’est la dernière fois que je vous le demande."],
  Négocier: ["Et si on trouvait un arrangement ?"],
  "Se réconcilier": ["Je voudrais qu’on reparte du bon pied."],
};
export function localLines(b: Book, w: World, e: Incident) {
  if (
    !e.target ||
    e.kind === "Action" ||
    e.kind === "Auteur" ||
    e.result === "Abandon"
  )
    return [];
  const actor = w.people.find((p) => p.who === e.actor);
  const goal = actor?.goals.find((g) => g.id === e.goal);
  const partner = b.cards.find((c) => c.id === e.target);
  const skeptical = (partner?.traits.Méfiance ?? 3) > 3;
  const pick = (variants: string[]) =>
    variants[(w.seed + e.tick + w.log.length) % variants.length];
  const intro =
    goal?.opening.trim() ||
    (e.goal && !e.private
      ? "Mon intention, c’est de " +
        e.what.charAt(0).toLowerCase() +
        e.what.slice(1) +
        ". Vous m’écoutez ?"
      : pick(openings[e.act] || ["J’aimerais vous parler en tête à tête."]));
  const answer =
    e.result === "Refus"
      ? pick(["Je préfère en rester là.", "Un autre jour. Pas maintenant."])
      : e.result === "Interruption"
        ? "Il faut que je parte. On reprend plus tard ?"
        : e.result === "Imprévu"
          ? "Attendez, je crois qu’on nous écoute."
          : e.result === "Échec"
            ? goal?.negative.trim() ||
              "Je ne peux pas vous suivre sur ce terrain."
            : goal?.positive.trim() ||
              (e.act === "Remercier"
                ? "Vous auriez fait la même chose pour moi."
                : pick([
                    "Je vous écoute.",
                    "D’accord. Mais il faudra faire vite.",
                    "Je peux bien vous accorder ça.",
                  ]));
  const quotes = e.news
    ? [
        e.news.version,
        e.news.certainty <= 2 || skeptical
          ? pick([
              "Et qui vous a raconté ça ?",
              "J’aimerais vérifier avant d’en parler.",
              "Je ne me fierais pas à un seul témoignage.",
            ])
          : "Je vais en tenir compte.",
      ]
    : [intro, answer];
  return quotes.map((text, i) => ({ speaker: i ? e.target : e.actor, text }));
}
