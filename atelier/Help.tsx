import { useEffect, useState } from "react";
import { report, version, releasePage, updates } from "./beta";
import { desktop, showRelease, freeSpace, deliver } from "./desktop";
import type { Book } from "./model";
import { LifeBuoy, ArrowRight } from "lucide-react";
export function Notice({ tag }: { tag?: string }) {
  const [failed, fail] = useState(false);
  const url = releasePage(tag);
  return (
    <>
      <button
        onClick={() => {
          if (desktop) showRelease(tag).catch(() => fail(true));
          else window.open(url, "_blank", "noopener,noreferrer");
        }}
      >
        {tag ? "Télécharger " + tag : "Voir les versions sur GitHub"}
        <ArrowRight />
      </button>
      {failed && <small>Ouvrez {url} dans votre navigateur.</small>}
    </>
  );
}
const mib = (n?: number) =>
  n === undefined ? undefined : Math.floor(n / 1048576);
export function Help({
  book,
  connected,
  auto,
  toggle,
  interrupted,
  dir,
  recover,
  failure,
}: {
  book: Book;
  connected: boolean;
  auto: boolean;
  toggle: (v: boolean) => void;
  interrupted: boolean;
  dir: string;
  recover: () => void;
  failure: boolean;
}) {
  const [result, set] = useState(""),
    [tag, found] = useState<string>(),
    [busy, wait] = useState(false);
  const [free, space] = useState<number>(),
    [used, size] = useState<number>(),
    [feedback, tell] = useState("");
  const os = /Win/.test(navigator.platform)
    ? "Windows"
    : /Linux/.test(navigator.platform)
      ? "Linux"
      : "Autre";
  useEffect(() => {
    navigator.storage
      ?.estimate?.()
      .then((v) => {
        size(mib(v.usage));
        if (!desktop && v.quota)
          space(mib(Math.max(0, v.quota - (v.usage ?? 0))));
      })
      .catch(() => {});
    if (desktop)
      freeSpace()
        .then((n) => space(mib(n)))
        .catch(() => {});
  }, []);
  const data = report(book, {
    os,
    desktop,
    connected,
    interrupted,
    storageMB: used,
    freeMB: free,
    failure,
  });
  return (
    <section className="storyStack">
      <h2>
        <LifeBuoy /> Aide et diagnostic
      </h2>
      <div className="shelfGrid">
        <article className="betaBox">
          <span className="eyebrow">Sur cet appareil</span>
          <h3>
            Sillage {version} · {data.edition} · {os}
          </h3>
          <p>
            {data.mots.toLocaleString("fr")} mots · {data.chapitres} chapitres ·{" "}
            {data.fiches} fiches · {data.mondes} simulations ·{" "}
            {data.faits.toLocaleString("fr")} faits
          </p>
          <p>
            IA{" "}
            {connected
              ? "configurée pour cette séance"
              : "facultative, déconnectée"}{" "}
            · Format {book.format}
          </p>
          <p>
            Stockage local estimé{" "}
            {used === undefined ? "indisponible" : used + " Mio"} ·{" "}
            {desktop ? "Disque" : "Quota du navigateur"}{" "}
            {free === undefined ? "inconnu" : free + " Mio libres"}
          </p>
          {desktop && (
            <small className="folderBeta">
              {dir || "Dossier inaccessible"}
            </small>
          )}
          {free !== undefined && free < 500 && (
            <p role="alert">
              Peu de place disponible. Exportez votre travail sur un autre
              support.
            </p>
          )}
          <p>
            {failure
              ? "Vérifiez votre sauvegarde."
              : interrupted
                ? "Fermeture possible avant la fin d’une écriture."
                : "Besoin de retrouver une version antérieure ?"}{" "}
            Ouvrez la sauvegarde dans une copie indépendante.
          </p>
          <button onClick={recover}>Consulter les sauvegardes</button>
        </article>
        <article className="betaBox">
          <span className="eyebrow">Mises à jour</span>
          <h3>{auto ? "Vérification au démarrage" : "Recherche manuelle"}</h3>
          <label className="row">
            <input
              type="checkbox"
              checked={auto}
              onChange={(e) => toggle(e.target.checked)}
            />
            Vérifier au lancement, y compris les bêtas
          </label>
          <small>
            La vérification contacte GitHub. Vos projets et votre configuration
            IA restent ici. Vous choisissez quand télécharger et installer.
          </small>
          <button
            disabled={busy}
            onClick={async () => {
              wait(true);
              set("");
              found(undefined);
              try {
                const tag = await updates(true);
                found(tag);
                set(
                  tag
                    ? "Nouvelle version disponible"
                    : "Aucune version plus récente publiée.",
                );
              } catch {
                set(
                  "Liste indisponible. Gardez cette version et réessayez plus tard.",
                );
              } finally {
                wait(false);
              }
            }}
          >
            {busy ? "Recherche…" : "Vérifier maintenant"}
          </button>
          <small role="status">{result}</small>
          <Notice tag={tag} />
        </article>
      </div>
      <details open>
        <summary>Signaler un problème</summary>
        <p>
          Notez les gestes à reproduire, le résultat attendu et ce qui s’est
          produit. Relisez le diagnostic avant de le joindre à votre retour. Il
          contient les compteurs affichés ci-dessous, sans texte du livre, clé,
          chemin ni adresse IA.
        </p>
        <pre className="betaReport">{JSON.stringify(data, null, 2)}</pre>
        <button
          onClick={() =>
            deliver(
              "Diagnostic-Sillage.json",
              JSON.stringify(data, null, 2),
              "application/json",
            ).then(
              (ok) => tell(ok ? "Diagnostic exporté." : "Export annulé."),
              () => tell("Impossible d’enregistrer le diagnostic."),
            )
          }
        >
          Exporter le diagnostic
        </button>{" "}
        {feedback}
        <button
          onClick={() =>
            navigator.clipboard
              ? navigator.clipboard
                  .writeText(
                    "Sillage " +
                      version +
                      " · " +
                      os +
                      "\nÉtapes suivies\n\nRésultat attendu\n\nRésultat obtenu\n\nFréquence\n",
                  )
                  .then(
                    () => tell("Modèle de retour copié."),
                    () => tell("Copie indisponible."),
                  )
              : tell("Copie indisponible.")
          }
        >
          Copier le modèle de retour
        </button>
      </details>
    </section>
  );
}
export const trails = [
  [
    "Écrire mon roman",
    "Créez un chapitre, ajoutez une scène et tapez quelques lignes. Retrouvez votre texte dans Manuscrit.",
    8,
  ],
  [
    "Inventer un univers",
    "Créez deux fiches, reliez-les et ouvrez Carte pour vérifier le lien.",
    1,
  ],
  [
    "Essayer un personnage",
    "Dans Essai libre, décrivez le personnage puis adressez-lui une question. Le mode classique fonctionne hors ligne.",
    6,
  ],
  [
    "Simuler un monde",
    "Ouvrez Dûr sur 1 000 ans et choisissez votre première décision. Le mode B vous consultera aux moments importants.",
    7,
  ],
  [
    "Écrire une quête",
    "Dans Scènes, écrivez une situation, deux choix et leurs conséquences. Dans Graphe global, organisez vos quêtes et vérifiez leurs fins.",
    0,
  ],
  [
    "Explorer une œuvre",
    "Choisissez une des six démonstrations. Chaque ouverture crée une copie modifiable.",
    -1,
  ],
] as const;
export function Welcome({
  open,
  ready,
}: {
  open: (i: number) => void;
  ready: boolean;
}) {
  const [path, pick] = useState(0);
  return (
    <details className="welcomeBeta">
      <summary>Premiers pas · choisir une activité</summary>
      <div className="pathsBeta">
        {trails.map(([label, why], i) => (
          <button
            key={i}
            title={why}
            aria-pressed={path === i}
            onClick={() => pick(i)}
          >
            {label}
          </button>
        ))}
      </div>
      <p>{trails[path][1]}</p>
      <button className="primary" disabled={!ready} onClick={() => open(path)}>
        {path === 5
          ? "Voir les six exemples"
          : "Démarrer dans un nouveau projet"}{" "}
        <ArrowRight />
      </button>
    </details>
  );
}
