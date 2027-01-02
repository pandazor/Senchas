import { useState } from "react";
import {
  ArrowUpRight,
  Search,
  Clapperboard,
  Users,
  Network,
  BookOpen,
  MessagesSquare,
  Drama,
  Feather,
  Orbit,
  BookOpenText,
  FolderOpen,
  Radio,
  Fingerprint,
  Compass,
} from "lucide-react";
import { Modal, matches } from "./ui";

// L’ordre correspond aux espaces de travail dans App. Le guide et la barre
// partagent les mêmes intitulés et les mêmes destinations.
export const tabs = [
  {
    title: "Scènes",
    icon: Clapperboard,
    task: "Écrire une quête à choix",
    help: "Choisissez une scène dans la bibliothèque. Posez la situation dans Écriture et rédigez les répliques dans Dialogues. Dans Graphe global, choisissez Organiser pour créer une campagne. Reliez les choix ou fixez une fin dans Arbre des choix. Testez le parcours avec Lire du début.",
    keys: "événement condition conséquence parcours embranchement scénario campagne graphe boucle fin contrôle phare",
  },
  {
    title: "Fiches",
    icon: Users,
    task: "Décrire un personnage ou un groupe",
    help: "Ajoutez une fiche avec +. Donnez-lui un rôle, un contexte et des relations. Activez son agent pour pouvoir l’interroger.",
    keys: "clan famille liens contexte image propriétés organisation",
  },
  {
    title: "Carte",
    icon: Network,
    task: "Explorer les relations",
    help: "Sélectionnez une fiche pour suivre ses liens. Utilisez les filtres pour isoler les institutions, une époque ou le point de vue d’un personnage.",
    keys: "géopolitique alliance graphe vue chronologie",
  },
  {
    title: "Lore",
    icon: BookOpen,
    task: "Décider qui sait quoi",
    help: "Rédigez la vérité de l’auteur dans un paragraphe. Pour chaque témoin, indiquez sa version et son droit de parole. Vérifiez le résultat avec Point de vue.",
    keys: "secret rumeur source soupçon connaissance confident",
  },
  {
    title: "Agents",
    icon: MessagesSquare,
    task: "Dialoguer avec un personnage",
    help: "Choisissez un personnage et posez une question en mode Classique. Ouvrez « Dans les coulisses » pour comprendre sa réponse. Ouvrez Réglages de la discussion pour changer de mode ou connecter LM Studio.",
    keys: "chat IA assistant parler conversation modèle connexion",
  },
  {
    title: "Table ronde",
    icon: Drama,
    task: "Faire discuter plusieurs voix",
    help: "Créez une rencontre, réunissez les participants et précisez leurs intentions. Avancez réplique par réplique avant de les laisser discuter. Intervenez pour changer le cours de l’échange.",
    keys: "réunion intervention dialogue débat",
  },
  {
    title: "Essai libre",
    icon: Feather,
    task: "Tester un portrait sans quête",
    help: "Créez un personnage, décrivez sa jeunesse et réglez ses liens. Choisissez un moment de la chronologie, puis discutez ou préparez une rencontre.",
    keys: "biographie émotions sentiments mémoire souvenirs fiche LLM",
  },
  {
    title: "Vie du monde",
    icon: Orbit,
    task: "Simuler des années et des intrigues",
    help: "Choisissez une décision dans la colonne de gauche de Vie du monde, puis Simuler 1 000 ans à Dûr. B vous laisse arbitrer. Pour une simulation autonome, passez les trois réglages en C. Examiner suspend le calcul. Mémoire permet de retrouver un fait par date, personne ou intrigue. Dans Observatoire → Héritages, ouvrez Familles pour suivre une lignée, réunir les héritiers ou créer un tome. Les vendettas de Dûr se suivent dans Héritages → Affaires et réconciliations. Dans Dynasties, consultez l’arbre à une date choisie et réglez les lois, les mariages et les adoptions. Successions permet de rejouer un verdict dans un projet séparé en B. Les règles de protection se choisissent dans Réglages avant de simuler.",
    keys: "dynasties mariage adoption tutelle arbre régence testament succession familles clan héritiers générations autonomie millénaire mémoire archives vendettas réconciliation pactes rancunes guerre cicatrices héritages courants politiques",
  },
  {
    title: "Manuscrit",
    icon: BookOpenText,
    task: "Écrire et relire le roman",
    help: "Commencez un roman ou ouvrez Dûr · version longue. Sélectionnez une scène dans le plan. Le Lecteur virtuel réagit à la prose. La bible vous aide à suivre les fils du récit. Utilisez Étoffer pour enrichir une scène. Réviser ouvre le carnet, la carte de lecture et les variantes. Dans Éditer et publier, comparez les extraits de Dûr · édition imparfaite ou ouvrez Publication pour exporter l’édition définitive en EPUB.",
    keys: "livre tome chapitre relecture réécriture version révision profil intention fausse piste roman comparaison conséquences PDF Markdown Word exporter coécriture EPUB publier publication cohérence épreuve",
  },
  {
    title: "Incarnation",
    icon: Fingerprint,
    task: "Vivre et transmettre une histoire",
    help: "Commencez une vie sur une copie de votre livre ou essayez une des trois familles de Dûr. Une action proposée attend votre accord. En B, la routine suit son cours. En C, cochez le relais automatique pour traverser les générations. À votre décès, vous pouvez choisir un autre personnage indépendamment du titre. Dans Les héritages de Dûr, déposez une lettre sous scellés. Ouvrez Les traces du passé puis Coulisses de l’auteur pour découvrir le récit reçu par chaque génération et rejouer un choix sur une variante.",
    keys: "mille vies rôle jeu héritiers incarnation succession relais mémoire journal héritages lettre testament nom transmission traditions traces archives",
  },
] as const;
const tools = [
  {
    title: "Mes projets",
    icon: FolderOpen,
    task: "Créer, importer ou reprendre un projet",
    help: "Le menu Projet permet de créer un point nommé. Ouvrez son historique pour en faire une variante indépendante. Le bouton Sillage ouvre la bibliothèque, les copies de secours et les profils. Enregistrez une copie .sillage pour emporter les illustrations et le manuscrit. Exporter télécharge une sauvegarde JSON avec les notes privées. Pour diffuser seulement le texte, choisissez Lire et exporter dans Manuscrit.",
    keys: "sauvegarde copie fichier transfert navigateur point restauration variante",
  },
  {
    title: "Connexion IA",
    icon: Radio,
    task: "Configurer LM Studio",
    help: "Dans Agents, ouvrez Connexion IA ou le nom du modèle. Vérifiez l’adresse terminée par /v1, testez la liste et sélectionnez un modèle de dialogue. Le serveur doit autoriser les requêtes du navigateur (CORS).",
    keys: "clé serveur réseau local API",
  },
] as const;

export function Guide({
  current,
  close,
  go,
  projects,
}: {
  current: number;
  close: () => void;
  go: (n: number) => void;
  projects: () => void;
}) {
  const [query, set] = useState("");
  const here = tabs[current];
  const topics = [...tabs, ...tools]
    .map((item, i) => ({ ...item, i }))
    .filter(({ title, task, help, keys }) =>
      query
        .trim()
        .split(/\s+/)
        .every((word) => matches([title, task, help, keys].join(" "), word)),
    );
  return (
    <Modal title="Guide de l’atelier" close={close}>
      <div className="wayfinder">
        <div className="find">
          <Search />
          <input
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (
                e.key === "Enter" &&
                topics.length === 1 &&
                topics[0].i < tabs.length
              ) {
                close();
                if (current !== topics[0].i) go(topics[0].i);
              }
              if (e.key === "Escape") {
                e.preventDefault();
                close();
              }
            }}
            data-initial-focus=""
            type="search"
            aria-label="Chercher une fonction"
            value={query}
            onChange={(e) => set(e.target.value)}
            placeholder="Que voulez-vous faire ? Roman, secret, connexion IA…"
          />
        </div>
        {!query && (
          <div className="here">
            <span className="eyebrow">
              <Compass /> Dans {here.title}
            </span>
            <h3>{here.task}</h3>
            <p>{here.help}</p>
          </div>
        )}
        <div className="row wrap">
          <h3 className="fill">
            {query ? "Résultats" : "Parcourir l’atelier"}
          </h3>
          <small>Accès rapide · Ctrl / ⌘ + K</small>
        </div>
        <div className="guideTopics">
          {topics.map(({ title, task, help, icon: Icon, i }) =>
            i < tabs.length ? (
              <button
                key={title}
                aria-label={"Aller à " + title}
                aria-pressed={i === current}
                onClick={() => {
                  close();
                  if (i !== current) go(i);
                }}
              >
                <Icon />
                <span>
                  <strong>{title}</strong>
                  <small>{task}</small>
                </span>
                <ArrowUpRight />
              </button>
            ) : (
              <section key={title}>
                <h3>
                  <Icon /> {title}
                </h3>
                <p>{help}</p>
                <button
                  onClick={() => {
                    close();
                    if (i === tabs.length) projects();
                    else if (current !== 4) go(4);
                  }}
                >
                  {i === tabs.length
                    ? "Gérer mes projets"
                    : "Accéder aux agents"}
                  <ArrowUpRight />
                </button>
              </section>
            ),
          )}
        </div>
        {!topics.length && (
          <p role="status">
            Aucun résultat. Essayez « personnage », « dialogue » ou « livre ».
          </p>
        )}
      </div>
    </Modal>
  );
}
