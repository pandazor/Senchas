import { Cortex } from "./Cortex";
import { grandSiecle } from "./grandSiecle";
import { freedoms } from "./model";
import { Orbit, Sun } from "lucide-react";
import { version } from "./beta";
import { Help, Welcome, trails } from "./Help";
import { LifeBuoy } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  Star,
  Copy,
  FolderOpen,
  Download,
  ArrowRight,
  Plus,
  Clock3,
  Library,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { type Book, blank } from "./model";
import { open, newDoc, download, type Document } from "./storage";
import {
  packBook,
  unpackBook,
  maxBytes,
  profiles,
  filterTabs,
  type defaults,
} from "./portable";
import {
  desktop,
  folder,
  fromDisk,
  deliver,
  checkpoint,
  points,
  recover,
  type Point,
} from "./desktop";
import {
  prefs,
  startingTab,
  scan,
  retrieve,
  summary,
  type Summary,
  type Prefs,
} from "./bookshelf";
import { Modal, matches } from "./ui";
import { tabs } from "./Guide";
import { examples } from "./showcase";
import { ConnectionDialog } from "./Connection";
import {
  initialConnection,
  uses,
  type Connection,
  type Usage,
} from "./inference";
import "./bookshelf.css";

const sections = [
  "Mes livres",
  "Exemples",
  "Sauvegardes",
  "Espaces",
  "Intelligence artificielle",
  "Aide et diagnostic",
  "Cortex",
];
const labels = [
  "Intervalle (min)",
  "Secours récents",
  "Jours",
  "Semaines",
  "Mois",
];
const icons = [
  Library,
  BookOpen,
  Clock3,
  SlidersHorizontal,
  Sparkles,
  LifeBuoy,
  Orbit,
];
const showDate = (v: number) =>
  v
    ? new Date(v).toLocaleString("fr-FR", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "";
export function Bookshelf({
  initialSection = 0,
  doc,
  ready,
  revision,
  select,
  close,
  settings,
  apply,
  cfg,
  connect,
  first,
  failure,
  interrupted,
}: {
  initialSection?: number;
  failure: boolean;
  interrupted: boolean;
  doc: Document;
  ready: boolean;
  revision: string;
  select: (d: Document, tab?: number) => void;
  close: () => void;
  settings: Prefs;
  apply: (v: Prefs) => void;
  cfg: Connection;
  connect: (v: Connection) => void;
  first: boolean;
}) {
  const [section, goto] = useState(initialSection),
    [origin, source] = useState<Point>(),
    [variant, titleVariant] = useState(""),
    [needle, filter] = useState(""),
    [name, rename] = useState(""),
    [rows, list] = useState<Summary[]>([]),
    [label, write] = useState(""),
    [copies, show] = useState<Point[]>([]),
    [message, notify] = useState(""),
    [archive, browse] = useState(false),
    [busy, wait] = useState(false),
    [configure, setup] = useState(false),
    [dir, setDir] = useState(""),
    [profile, setProfile] = useState(
      first
        ? "Romancier"
        : profiles[settings.profile]
          ? settings.profile
          : "Expert",
    ),
    [compare, inspect] = useState<Book>();
  const [angle, choose] = useState<(typeof freedoms)[number]>("Interprétation");
  const ok = ready && !busy;
  function report(e: unknown) {
    notify(e instanceof Error ? e.message : String(e));
  }
  async function run(task: () => Promise<unknown>) {
    if (busy) return;
    wait(true);
    notify("");
    try {
      await task();
    } catch (e) {
      report(e);
    } finally {
      wait(false);
    }
  }
  const current = { ...doc, revision };
  const book = doc.book;
  const loadCopies = async () => show(await points(await open(), doc.key));
  useEffect(() => {
    scan().then(list, report);
    if (desktop) folder().then(setDir, report);
  }, [doc.key]);
  useEffect(() => {
    if (section === 2 && ready)
      open()
        .then((db) => points(db, doc.key))
        .then(show, report);
  }, [section, doc.key, ready]);
  const visible = rows
    .filter(
      (q) =>
        settings.archived.includes(q.key) === archive &&
        matches(q.title, needle),
    )
    .sort(
      (a, b) =>
        Number(settings.star.includes(b.key)) -
          Number(settings.star.includes(a.key)) || b.date - a.date,
    );
  const toggle = (s: "star" | "archived", id: string) =>
    apply({
      ...settings,
      [s]: settings[s].includes(id)
        ? settings[s].filter((k) => k !== id)
        : [...settings[s], id],
    });
  const create = (b: Book, tab = 8) =>
    select(newDoc(b), b.reading?10:b.worlds.some((w) => w.play) ? 9 : tab);
  const refresh = async () => {
    await checkpoint(await open(), current, settings.limits, label);
    write("");
    await loadCopies();
  };
  return (
    <Modal title="Bibliothèque d’auteur" close={close}>
      <div className="shelf">
        <div className="shelfNav">
          {sections.map((s, i) => {
            const Icon = icons[i];
            return (
              <button
                key={s}
                aria-pressed={section === i}
                onClick={() => {
                  goto(i);
                  notify("");
                }}
              >
                <Icon />
                {s}
              </button>
            );
          })}
        </div>
        {message && (
          <div role="alert" className="shelfNotice">
            {message}
          </div>
        )}
        {section === 6 && (
          <Cortex
            key={doc.key}
            active={section === 6}
            docKey={doc.key}
            cfg={cfg}
            connect={() => setup(true)}
            create={create}
            ok={ok}
          />
        )}
        {section === 5 && (
          <Help
            book={book}
            connected={!!cfg.model}
            auto={settings.updates}
            toggle={(updates) => apply({ ...settings, updates })}
            interrupted={interrupted}
            dir={dir}
            recover={() => goto(2)}
            failure={failure}
          />
        )}
        {section === 0 && (
          <Welcome
            ready={ok}
            open={(i) => {
              const [title, , tab] = trails[i];
              if (tab === -1) {
                goto(1);
                return;
              }
              const profile = [
                "Romancier",
                "Créateur d’univers",
                "Expérimentateur",
                "Expérimentateur",
                "Scénariste de jeux",
              ][i];
              apply({ ...settings, profile, tabs: filterTabs(profile) });
              create(blank(name.trim() || title), tab);
            }}
          />
        )}
        {section === 0 && (
          <>
            {book.variant && (
              <aside className="shelfNotice">
                Variante de <strong>{book.variant.title}</strong> ·{" "}
                {book.variant.point} · {showDate(book.variant.at)}
              </aside>
            )}
            <div className="shelfIntro">
              <div>
                <small className="eyebrow">
                  Sillage · {desktop ? "Bureau" : "Web portable"} ·{" "}
                  {version.replace("-beta.", " bêta ")}
                </small>
                <h2>
                  {first
                    ? "Votre première histoire"
                    : book.title || "Sans titre"}
                </h2>
                <p>
                  {first
                    ? "Commencez par une page blanche, un projet existant ou un exemple à explorer."
                    : "Votre travail reste sur cet appareil. Emportez une copie complète avec ses images et notes privées."}
                </p>
                <div className="row wrap">
                  {!first && (
                    <button className="primary" onClick={close}>
                      Continuer <ArrowRight />
                    </button>
                  )}
                  {desktop ? (
                    <button
                      disabled={!ok}
                      onClick={() =>
                        run(async () => {
                          const b = await fromDisk();
                          if (b) create(b, b.manuscript.pages.length ? 8 : 0);
                        })
                      }
                    >
                      <FolderOpen />
                      Ouvrir un fichier
                    </button>
                  ) : (
                    <label className="button upload">
                      <FolderOpen />
                      Ouvrir un fichier
                      <input
                        aria-label="Ouvrir un fichier"
                        type="file"
                        accept=".sillage,.json"
                        disabled={!ok}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          if (!f) return;
                          void run(async () => {
                            if (f.size > maxBytes)
                              throw Error("Fichier supérieur à 192 Mio.");
                            const b = unpackBook(
                              new Uint8Array(await f.arrayBuffer()),
                            );
                            create(b, b.manuscript.pages.length ? 8 : 0);
                          });
                        }}
                      />
                    </label>
                  )}
                </div>
                <small>
                  Un fichier .sillage ou JSON s’ouvre toujours dans une nouvelle
                  copie.
                </small>
                {!first && (
                  <div className="row wrap">
                    <button
                      onClick={() =>
                        run(async () => {
                          const sent = await deliver(
                            (book.title || "Projet") + ".sillage",
                            packBook(book),
                          );
                          if (sent)
                            notify(
                              desktop
                                ? "Fichier enregistré."
                                : "Téléchargement demandé. Vérifiez le dossier de destination.",
                            );
                        })
                      }
                    >
                      <Download />
                      {desktop
                        ? "Enregistrer une copie .sillage"
                        : "Télécharger le .sillage"}
                    </button>
                    <button
                      className="subtle"
                      onClick={() => download(book.title, book)}
                    >
                      Exporter une copie JSON
                    </button>
                  </div>
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!ok || !name.trim()) return;
                  const chosen = filterTabs(profile);
                  apply({ ...settings, profile, tabs: chosen });
                  create(
                    blank(name.trim()),
                    profile === "Expert" ? 8 : chosen[0],
                  );
                }}
              >
                <label>
                  Titre du nouveau projet
                  <input
                    value={name}
                    onChange={(e) => rename(e.target.value)}
                    placeholder="Les carnets du large"
                  />
                </label>
                <label>
                  Profil de départ
                  <select
                    value={profile}
                    onChange={(e) => setProfile(e.target.value)}
                  >
                    {Object.keys(profiles).map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <button className="primary" disabled={!ok || !name.trim()}>
                  <Plus />
                  Créer et ouvrir
                </button>
              </form>
            </div>
            {!first && (
              <>
                {" "}
                <div className="row wrap">
                  <h3 className="fill">
                    {archive ? "Archives" : "Projets récents"} ·{" "}
                    {visible.length}
                  </h3>
                  <input
                    type="search"
                    aria-label="Filtrer la bibliothèque"
                    value={needle}
                    placeholder="Chercher par titre…"
                    onChange={(e) => filter(e.target.value)}
                  />
                  <button onClick={() => browse(!archive)}>
                    {archive ? "Voir les projets" : "Archives"}
                  </button>
                </div>
                <div className="shelfGrid">
                  {visible.map((row, i) => (
                    <div className="shelfBook" key={row.key}>
                      <div className={"shelfCover cover" + (i % 4)}>
                        {row.cover ? (
                          <img src={row.cover} alt="" />
                        ) : (
                          row.title.slice(0, 1)
                        )}
                      </div>
                      <div>
                        <button
                          disabled={!ok}
                          className="shelfTitle"
                          onClick={() =>
                            run(async () => {
                              if (doc.key === row.key) close();
                              else {
                                const target = await retrieve(row.key);
                                select(
                                  target,
                                  startingTab(target.book, settings.tabs),
                                );
                              }
                            })
                          }
                        >
                          {row.title}
                        </button>
                        <small>
                          {row.count.toLocaleString("fr")} mots · {row.chapters}{" "}
                          chap. · {row.cards} fiches
                        </small>
                        <small>
                          {row.variant && (
                            <>
                              ↳ {row.variant.title} · {row.variant.point}
                              <br />
                            </>
                          )}
                          {row.status} · {showDate(row.date)}
                          {row.key === doc.key ? " · Ouvert" : ""}
                        </small>
                        <div className="row">
                          <button
                            aria-pressed={settings.star.includes(row.key)}
                            title="Favori"
                            aria-label={"Favori · " + row.title}
                            onClick={() => toggle("star", row.key)}
                          >
                            <Star />
                          </button>
                          <button
                            title="Dupliquer"
                            disabled={!ok}
                            aria-label={"Dupliquer · " + row.title}
                            onClick={() =>
                              run(async () => {
                                const d = await retrieve(row.key);
                                create(
                                  { ...d.book, title: row.title + " · copie" },
                                  startingTab(d.book, settings.tabs),
                                );
                              })
                            }
                          >
                            <Copy />
                          </button>
                          <button
                            title={archive ? "Désarchiver" : "Archiver"}
                            aria-label={
                              (archive ? "Désarchiver" : "Archiver") +
                              " · " +
                              row.title
                            }
                            onClick={() => toggle("archived", row.key)}
                          >
                            {archive ? <ArchiveRestore /> : <Archive />}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {visible.length === 0 && (
                  <small>
                    Les projets apparaissent ici après le premier
                    enregistrement. Vous pouvez aussi ouvrir les exemples.
                  </small>
                )}
              </>
            )}{" "}
          </>
        )}
        {(section === 1 || (first && section === 0)) && (
          <>
            <h3>Explorer une copie d’exemple</h3>
            <p>
              Chaque essai crée son propre projet. Le livre en cours reste dans
              Mes livres.
            </p>
            <div className="shelfGrid">
              <article className="siecle">
                <Sun aria-hidden="true" />
                <div>
                  <small>1643 – 1723 · Prologue en 1638</small>
                  <h3>Dans l’ombre du Roi-Soleil</h3>
                  <p>
                    Louis XIV et le Grand Siècle · 42 figures historiques, 4
                    témoins fictifs et 8 rencontres.
                  </p>
                  <small>
                    {angle === "Documentaire"
                      ? "Les personnages lisent des synthèses sourcées."
                      : angle === "Uchronie"
                        ? "Imaginez une autre histoire dans une copie indépendante."
                        : "Les voix et rencontres sont imaginées à partir de repères datés."}
                  </small>
                </div>
                <div className="doors">
                  <select
                    aria-label="Lecture du Grand Siècle"
                    value={angle}
                    onChange={(e) =>
                      choose(freedoms[e.currentTarget.selectedIndex])
                    }
                  >
                    {freedoms.map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                  <button
                    disabled={!ok}
                    className="primary"
                    onClick={() =>
                      run(async () => create(grandSiecle(angle), 5))
                    }
                  >
                    Ouvrir les rencontres
                  </button>
                  <button
                    disabled={!ok}
                    onClick={() =>
                      run(async () => create(grandSiecle(angle), 0))
                    }
                  >
                    Jouer les trois quêtes
                  </button>
                </div>
              </article>
              {examples.map((v, i) => (
                <button
                  key={v.title}
                  className="shelfExample"
                  disabled={!ok}
                  onClick={() => create(v.open(), v.tab)}
                >
                  <span className={"shelfCover cover" + (i % 4)}>{i + 1}</span>
                  <strong>
                    {v.title}
                    <small>{v.detail}</small>
                  </strong>
                </button>
              ))}
            </div>
          </>
        )}
        {section === 2 && (
          <>
            <h2>{book.title} · copies de secours</h2>
            <p>
              {desktop
                ? "Le fichier actuel.sillage est mis à jour sur disque. Un dossier par projet évite les collisions."
                : "Les copies automatiques sont conservées dans ce navigateur. Téléchargez régulièrement votre .sillage sur un autre support."}{" "}
              Restaurer crée un nouveau projet. Les points nommés restent
              disponibles sans limite de durée.
            </p>
            {desktop && (
              <>
                <small>
                  {dir}/{doc.key}
                </small>
                <div className="row wrap">
                  <button
                    disabled={!ok}
                    onClick={() =>
                      run(async () => {
                        const v = await folder(true);
                        setDir(v);
                        await refresh();
                        notify(
                          "Les prochaines copies seront enregistrées dans ce dossier. Les anciennes restent en place.",
                        );
                      })
                    }
                  >
                    Choisir le dossier de travail
                  </button>
                  <button
                    disabled={!ok}
                    onClick={() =>
                      run(async () => {
                        const b = await fromDisk();
                        if (b) create(b);
                      })
                    }
                  >
                    Récupérer depuis le disque
                  </button>
                </div>
              </>
            )}
            <details>
              <summary>
                Conservation · toutes les {settings.limits.minutes} min après
                modification
              </summary>
              <div className="shelfGrid">
                {(
                  Object.keys(settings.limits) as Array<keyof typeof defaults>
                ).map((k, i) => (
                  <label key={k}>
                    {labels[i]}
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={settings.limits[k]}
                      onChange={(e) =>
                        apply({
                          ...settings,
                          limits: {
                            ...settings.limits,
                            [k]: Math.min(
                              120,
                              Math.max(1, Math.trunc(+e.target.value)),
                            ),
                          },
                        })
                      }
                    />
                  </label>
                ))}
              </div>
              <small>
                La prochaine sauvegarde conserve les périodes choisies et tous
                vos points manuels.
              </small>
            </details>
            <div className="row wrap">
              <label className="fill">
                Nom du point de restauration
                <input
                  value={label}
                  onChange={(e) => write(e.target.value)}
                  placeholder="Avant la refonte du chapitre 8"
                />
              </label>
              <button
                className="primary"
                disabled={!ok || !label.trim()}
                onClick={() => run(refresh)}
              >
                Créer le point
              </button>
            </div>
            {book.variant && rows.some((r) => r.key === book.variant!.key) && (
              <button
                disabled={busy}
                onClick={() =>
                  run(async () =>
                    inspect((await retrieve(book.variant!.key)).book),
                  )
                }
              >
                Comparer au projet source
              </button>
            )}
            {compare && (
              <>
                <div className="row wrap">
                  <strong className="fill">
                    Comparaison avec « {compare.title} »
                  </strong>
                  <button onClick={() => inspect(undefined)}>
                    Masquer la comparaison
                  </button>
                </div>
                <Delta current={book} previous={compare} />
              </>
            )}
            <small>
              Les quatre derniers points de sécurité sont conservés en plus des
              points manuels et automatiques. Une variante s’ouvre dans un
              projet indépendant.
            </small>
            {origin && (
              <form
                key={origin.at}
                className="shelfPoint row wrap"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!ok || !variant.trim()) return;
                  void run(async () => {
                    const b = await recover(await open(), doc.key, origin.at);
                    create(
                      {
                        ...b,
                        format: b.format >= 17 ? b.format : 16,
                        title: variant.trim(),
                        variant: {
                          key: doc.key,
                          title: b.title,
                          point: origin.label,
                          at: origin.at,
                        },
                      },
                      startingTab(b, settings.tabs),
                    );
                  });
                }}
              >
                <label className="fill">
                  Nom de la variante
                  <input
                    autoFocus
                    value={variant}
                    onChange={(e) => titleVariant(e.target.value)}
                  />
                </label>
                <small>
                  Depuis « {origin.label} » · {showDate(origin.at)}
                </small>
                <button className="primary" disabled={!ok || !variant.trim()}>
                  Ouvrir la variante
                </button>
                <button type="button" onClick={() => source(undefined)}>
                  Annuler
                </button>
              </form>
            )}
            {copies.map((p) => (
              <div className="shelfPoint row wrap" key={p.at}>
                <div className="fill">
                  <strong>{p.label}</strong>
                  <small>
                    {showDate(p.at)} ·{" "}
                    {p.safeguard
                      ? "Sécurité"
                      : p.manual
                        ? "Manuel"
                        : "Automatique"}
                  </small>
                </div>
                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () =>
                      inspect(await recover(await open(), doc.key, p.at)),
                    )
                  }
                >
                  Comparer
                </button>
                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      const b = await recover(await open(), doc.key, p.at);
                      await deliver(
                        b.title + " - " + p.label + ".sillage",
                        packBook(b),
                      );
                    })
                  }
                >
                  Exporter ce point
                </button>
                <button
                  disabled={!ok}
                  onClick={() => {
                    titleVariant(book.title + " · variante");
                    source(p);
                  }}
                >
                  Créer une variante
                </button>
                <button
                  disabled={!ok}
                  onClick={() =>
                    run(async () => {
                      const b = await recover(await open(), doc.key, p.at);
                      create(
                        { ...b, title: b.title + " · restauration" },
                        startingTab(b, settings.tabs),
                      );
                    })
                  }
                >
                  Restaurer une copie
                </button>
              </div>
            ))}
          </>
        )}
        {section === 3 && (
          <>
            <h2>Votre espace de travail</h2>
            <p>
              Le profil organise la barre de navigation sur cet appareil. Les
              éléments masqués restent disponibles dans le guide.
            </p>
            <div className="shelfGrid">
              {Object.keys(profiles).map((p) => (
                <button
                  key={p}
                  aria-pressed={p === settings.profile}
                  onClick={() => {
                    setProfile(p);
                    apply({ ...settings, profile: p, tabs: filterTabs(p) });
                  }}
                >
                  {p}
                </button>
              ))}
            </div>
            <div className="shelfGrid">
              {tabs.map((tab, i) => (
                <label className="check" key={i}>
                  <input
                    type="checkbox"
                    checked={settings.tabs.includes(i)}
                    disabled={
                      settings.tabs.length === 1 && settings.tabs.includes(i)
                    }
                    onChange={() =>
                      apply({
                        ...settings,
                        profile: "Personnalisé",
                        tabs: settings.tabs.includes(i)
                          ? settings.tabs.filter((t) => t !== i)
                          : [...settings.tabs, i],
                      })
                    }
                  />
                  {tab.title}
                </label>
              ))}
            </div>
            <label>
              Objectif de mots par séance de concentration (0 désactive le
              suivi)
              <input
                type="number"
                min="0"
                max="10000000"
                value={settings.goal}
                onChange={(e) =>
                  apply({
                    ...settings,
                    goal: Math.min(
                      1e7,
                      Math.max(0, Math.trunc(+e.target.value)),
                    ),
                  })
                }
              />
            </label>
            <p>
              Dans Manuscrit, ouvrez une scène et choisissez Concentration.
              Échap permet de revenir à l’atelier.
            </p>
            <button
              onClick={() =>
                apply({
                  ...prefs(),
                  profile: "Expert",
                  tabs: filterTabs("Expert"),
                })
              }
            >
              Afficher tous les espaces
            </button>
          </>
        )}
        {section === 4 && (
          <>
            <h2>{cfg.model ? "Modèles de la séance" : "Travailler sans IA"}</h2>
            <p>
              L’écriture, les simulations locales et la publication fonctionnent
              hors ligne. Une connexion permet de déléguer des demandes au
              serveur choisi.
            </p>
            <div className="row wrap">
              <button className="primary" onClick={() => setup(true)}>
                {cfg.model ? "Modifier la connexion" : "Configurer un serveur"}
              </button>
              <button onClick={() => connect(initialConnection)}>
                Sans IA
              </button>
            </div>
            {cfg.model && (
              <>
                <p>
                  {cfg.url} · {cfg.model}
                </p>
                {(Object.keys(uses) as Usage[]).map((k) => (
                  <div key={k} className="row wrap shelfPoint">
                    <span className="fill">{uses[k]}</span>
                    <strong>{cfg.routes?.[k] || cfg.model}</strong>
                  </div>
                ))}
              </>
            )}
            <small>
              La clé et les autorisations restent en mémoire pour ce projet
              ouvert. Les autres modèles demandent leur propre validation.
              Vérifiez les données avant l’envoi.
            </small>
          </>
        )}
        {configure && (
          <ConnectionDialog
            cfg={cfg}
            apply={(v) => {
              connect(v);
              setup(false);
            }}
            close={() => setup(false)}
          />
        )}
      </div>
    </Modal>
  );
}

function Delta({ current, previous }: { current: Book; previous: Book }) {
  const before = summary(newDoc(previous)),
    after = summary(newDoc(current));
  const olderScenes = new Map(previous.scenes.map((s) => [s.id, s]));
  const modifiedScenes = current.scenes.filter((s) => {
    const old = olderScenes.get(s.id);
    olderScenes.delete(s.id);
    return JSON.stringify(s) !== JSON.stringify(old);
  });
  const campaignsChanged =
    JSON.stringify(previous.campaigns ?? []) !==
    JSON.stringify(current.campaigns ?? []);
  const earlier = new Map(previous.manuscript.pages.map((p) => [p.id, p]));
  const changed = current.manuscript.pages.flatMap((p) => {
    const q = earlier.get(p.id);
    earlier.delete(p.id);
    return p.text === q?.text && p.title === q.title
      ? []
      : [{ title: p.title, old: q?.text, now: p.text }];
  });
  for (const p of earlier.values())
    changed.push({ title: p.title, old: p.text, now: "" });
  return (
    <div className="shelfPoint">
      {!!(
        previous.scenes.length ||
        current.scenes.length ||
        campaignsChanged
      ) && (
        <section>
          <h3>Scènes et campagnes</h3>
          <p>
            Copie · {previous.scenes.length} scène(s). Aujourd’hui ·{" "}
            {current.scenes.length} scène(s).
          </p>
          {campaignsChanged && <p>Organisation des campagnes modifiée.</p>}
          {modifiedScenes.map((s) => (
            <p key={s.id}>Ajout ou modification · {s.title}</p>
          ))}
          {[...olderScenes.values()].map((s) => (
            <p key={s.id}>Retrait · {s.title}</p>
          ))}
        </section>
      )}
      {!!(previous.worlds.length || current.worlds.length) && (
        <div className="shelfGrid">
          {[previous, current].map((b, i) => {
            const rows = b.worlds
              .flatMap((w) => w.log)
              .filter(
                (e) =>
                  e.result === "Réussite" && e.kind !== "Auteur" && !e.private,
              );
            const cases = new Map(
              rows.flatMap((e) =>
                e.feud ? [[e.feud.root, e.feud] as const] : [],
              ),
            );
            return (
              <div key={i}>
                <strong>
                  {i ? "Actuel" : "Sauvegarde"} · {b.title}
                </strong>
                <p>
                  {b.worlds.length} parcours · {rows.length} faits publics
                </p>
                <p>
                  {cases.size} affaires ·{" "}
                  {[...cases.values()].filter((f) => f.closed).length} résolues
                  · {rows.filter((e) => e.history?.stage === "Guerre").length}{" "}
                  guerres
                </p>
              </div>
            );
          })}
        </div>
      )}
      <h3>
        {changed.length === 1
          ? "1 passage ou titre modifié"
          : changed.length + " passages ou titres modifiés"}
      </h3>
      <small>
        Copie · {before.count} mots, {before.cards} fiches, {before.chapters}{" "}
        chapitres. Aujourd’hui · {after.count} mots, {after.cards} fiches,{" "}
        {after.chapters} chapitres.
      </small>
      {changed.map((p, i) => (
        <details key={i}>
          <summary>{p.title || "Sans titre"}</summary>
          <div className="shelfGrid">
            <div>
              <strong>Copie</strong>
              <p className="litProse">{p.old || "—"}</p>
            </div>
            <div>
              <strong>Actuel</strong>
              <p className="litProse">{p.now || "—"}</p>
            </div>
          </div>
        </details>
      ))}
    </div>
  );
}
