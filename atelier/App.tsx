import { ReadingRoom } from "./ReadingRoom";
import { sceneDraft } from "./quests";
import { Notice } from "./Help";
import { interrupted, flagPending, updates } from "./beta";
import { Incarnation } from "./Incarnation";
import { Journey, type Job, type Launch } from "./Journey";
import { attach } from "./passage";
import { inheritanceBook } from "./inheritanceBook";
import { beforeTrace, arbitrationBook } from "./world";
import { crowns, crownWars } from "./crowns";
import { millennial } from "./centuries";
import "./beta.css";
import { Bookshelf } from "./Bookshelf";
import {
  scan,
  retrieve,
  type Summary,
  prefs,
  startingTab,
  type Prefs,
} from "./bookshelf";
import {
  deliver,
  revealProject,
  desktop,
  fromDisk,
  setPending,
  checkpoint,
} from "./desktop";
import { packBook, unpackBook, maxBytes } from "./portable";
import { open as database } from "./storage";
import { routeFor } from "./inference";
import { pressDemo } from "./durPress";
import { secondEdition } from "./durEdition";
import { extendedDemo } from "./durLong";
import { memoirsDemo } from "./memoirs";
import { shadowsDemo } from "./shadows";
import { heirsDemo } from "./heirs";
import { WorldPanel } from "./WorldPanel";
import { Server } from "./Connection";
import { initialConnection } from "./inference";
import { useEffect, useRef, useState, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  Feather,
  Compass,
  Undo2,
  Redo2,
  FolderOpen,
  Download,
  ChevronDown,
  CheckCheck,
  FilePlus2,
  Upload,
  PanelLeft,
  LibraryBig,
} from "lucide-react";
import { type Book, type Meeting, type Edit, blank, bookSchema } from "./model";
import { sample } from "./example";
import {
  originalProject,
  save,
  newDoc,
  lastDoc,
  download,
  type Document,
} from "./storage";
import { Scenes } from "./Scenes";
import { Cards } from "./Cards";
import { Lore } from "./Lore";
import { Guide, tabs } from "./Guide";
import { matches, Modal, Text } from "./ui";
import "./style.css";
import "./conversation.css";
import "./extension.css";
import "./round.css";
import "./story.css";
import { Studio, receiptDemo } from "./Studio";
import { Meetings } from "./Meetings";

import { NovelSource } from "./novelSource";
import { ManuscriptTab } from "./Manuscript";
import { novelDemo } from "./durNovel";
import "./novel.css";
import "./workspace.css";
const longDemo = window.location.hash === "#roman-long-de-dur";
const editionDemo = window.location.hash === "#deuxieme-edition-de-dur";
const pressFinal = window.location.hash === "#dur-definitive";
const pressSample = pressFinal || window.location.hash === "#dur-imparfaite";
const openNovel =
  pressSample ||
  editionDemo ||
  longDemo ||
  window.location.hash === "#roman-de-dur";
const openHeirs = window.location.hash === "#heritiers-de-dur";
const openMemoirs = window.location.hash === "#memoires-de-dur";
const openShadows = window.location.hash === "#ombres-de-dur";
const openDays =
  openMemoirs ||
  openShadows ||
  openHeirs ||
  window.location.hash === "#jours-incertains";
const openReceipt =
  openNovel || openDays || window.location.hash === "#recu-de-dur";
function App({
  initial,
  warning,
  welcome = false,
}: {
  initial: Document;
  warning: string;
  welcome?: boolean;
}) {
  const [settings, adjust] = useState(prefs);
  const [unclean] = useState(interrupted),
    [hint, dismiss] = useState(unclean);
  const [upgrade, recommend] = useState<string>();
  useEffect(() => {
    if (!settings.updates) {
      recommend(undefined);
      return;
    }
    let live = true;
    updates(true).then(
      (tag) => {
        if (live) recommend(tag);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [settings.updates]);
  const [first, begin] = useState(welcome),
    [shelf, library] = useState(welcome);
  const [disk, notice] = useState("");
  const limits = useRef(settings.limits);
  function apply(v: Prefs) {
    limits.current = v.limits;
    adjust(v);
    try {
      localStorage.setItem("sillage-prefs", JSON.stringify(v));
    } catch {
      notice("Préférences temporaires, stockage indisponible.");
    }
  }

  const [cfg, configure] = useState(initialConnection);
  const [doc, update] = useState(initial);
  const [loadError, setError] = useState(warning);
  const [saved, mark] = useState(!!initial.revision);
  const [tab, go] = useState(
    openNovel
      ? 8
      : openDays
        ? 7
        : openReceipt
          ? 6
          : initial.revision
            ? initial.book.reading
              ? 10
              : startingTab(initial.book, settings.tabs)
            : 0,
  );
  const [source, fromSaga] = useState("");
  const [panel, toggle] = useState(false);
  const [show, popup] = useState(false);
  const [docs, refresh] = useState<Summary[]>([]);
  const [before18, retain17] = useState<Book>(),
    [before17, retain16] = useState<Book>(),
    [before16, retain15] = useState<Book>(),
    [shelfSection, showSection] = useState(0),
    [guard, guarding] = useState(""),
    [feedback, report] = useState("");
  const inputTitle = useRef<HTMLInputElement>(null),
    inputProject = useRef<HTMLInputElement>(null);
  const savedRef = useRef(saved);
  savedRef.current = saved;
  const [name, rename] = useState("");
  const [branchName, nameBranch] = useState<string>();
  const [issue, warn] = useState("");
  const past = useRef<Book[]>([]),
    future = useRef<Book[]>([]);
  const [guide, help] = useState(false);
  const [projectFilter, filterProjects] = useState("");
  const [page, selectPage] = useState("");
  const [font, resize] = useState(18);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        !(e.metaKey || e.ctrlKey) ||
        e.altKey ||
        e.shiftKey ||
        e.key.toLowerCase() !== "k" ||
        e.isComposing ||
        document.querySelector("dialog[open]")
      )
        return;
      e.preventDefault();
      help(true);
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  const [card, selectCard] = useState("");
  const [fourteenth, retainFourteenth] = useState<Book>();
  const [thirteenth, retainThirteenth] = useState<Book>();
  const [twelfth, retainTwelfth] = useState<Book>();
  const [eleventh, retainEleventh] = useState<Book>();
  const [tenth, retainTenth] = useState<Book>();
  const [ninth, retainNinth] = useState<Book>();
  const [eighth, retainEighth] = useState<Book>();
  const [seventh, retainSeventh] = useState<Book>();
  const [sixth, retainSixth] = useState<Book>();
  const [older, retain] = useState<Book>();
  const [original, backup] = useState<Book>();
  const [trial, stage] = useState<Meeting>();
  const [meeting, focus] = useState("");
  const [seed, start] = useState("");
  const [scene, selectScene] = useState("");
  const writing = useRef({ key: "", time: 0 });
  const book = doc.book;
  const [job, launch] = useState<Job>();
  const working = useRef(false);
  useEffect(() => {
    flagPending(
      !!guard || !!job || !!loadError || !!disk || (!saved && doc !== initial),
    );
  }, [guard, saved, job, doc, initial, loadError, disk]);
  const [resultPath, locate] = useState("");
  const [blocked, explain] = useState("");
  function locked() {
    if (!working.current) return false;
    if (guard) {
      explain("Un point de sécurité est en cours de création.");
      return true;
    }
    explain(
      "Le calcul est en cours. Cliquez sur Examiner pour modifier ce projet.",
    );
    return true;
  }
  function safeguard(label: string, commit: (at: number) => void) {
    if (locked()) return;
    if (loadError) {
      explain("Exportez une copie avant de continuer.");
      return;
    }
    working.current = true;
    guarding(label);
    const protect = async () => {
      let at: number | undefined;
      try {
        const db = await database();
        for (
          let i = 0;
          i < 200 && head.current === doc && !savedRef.current;
          i++
        )
          await new Promise((resolve) => setTimeout(resolve, 50));
        if (head.current !== doc || !savedRef.current)
          throw Error(
            "La dernière modification n’est pas encore enregistrée. Réessayez.",
          );
        at = await checkpoint(
          db,
          { ...doc, revision: version.current },
          limits.current,
          label,
          true,
          true,
        );
        if (head.current !== doc)
          throw Error("Projet modifié pendant la sauvegarde.");
      } catch (err) {
        guarding("");
        working.current = false;
        setPending(false);
        explain("Opération suspendue. " + String(err));
        return;
      }
      guarding("");
      working.current = false;
      setPending(false);
      commit(at ?? Date.now());
    };
    void protect();
  }
  const edit = (fn: Parameters<Edit>[0], key?: string, scenesOnly = false) => {
    if (locked()) return;
    // La saisie dans le manuscrit ne modifie aucun objet de la simulation.
    const next = scenesOnly
      ? sceneDraft(doc.book)
      : key?.startsWith("novel:")
        ? { ...doc.book, manuscript: structuredClone(doc.book.manuscript) }
        : structuredClone(doc.book);
    fn(next);
    const applyChange = () => {
      if (
        !key ||
        key !== writing.current.key ||
        (!key.startsWith("passage-") && Date.now() - writing.current.time > 900)
      ) {
        past.current.push(doc.book);
        if (
          past.current.length >
          (doc.book.worlds.some((w) => w.log.length >= 10000) ? 4 : 50)
        )
          past.current.shift();
      }
      writing.current = { key: key || "", time: Date.now() };
      future.current = [];
      mark(false);
      update({ ...doc, book: next });
    };
    if (next.format > book.format)
      return safeguard("Avant migration au format " + next.format, applyChange);
    const decision = book.worlds.find(
      (w, i) => w.pending?.major && next.worlds[i]?.log.length > w.log.length,
    );
    if (decision)
      return safeguard(
        "Avant décision · " + decision.pending?.act,
        applyChange,
      );
    if (next.manuscript !== book.manuscript && book.manuscript.pages.length) {
      const pages = new Map(book.manuscript.pages.map((p) => [p.id, p]));
      const changes = next.manuscript.pages.filter(
        (p) => pages.has(p.id) && p.text !== pages.get(p.id)!.text,
      );
      if (
        changes.length > 1 ||
        changes.some(
          (p) => p.versions.length > pages.get(p.id)!.versions.length,
        )
      )
        return safeguard("Avant réécriture du manuscrit", applyChange);
    }
    applyChange();
  };
  useEffect(() => {
    if (!saved || loadError) return;
    const interval = setInterval(() => {
      if (head.current !== doc) return;
      void database()
        .then((db) =>
          checkpoint(
            db,
            { ...doc, revision: version.current },
            limits.current,
            "",
            false,
          ),
        )
        .catch((e) => notice(String(e)));
    }, 30000);
    return () => clearInterval(interval);
  }, [doc, saved, loadError]);
  useEffect(() => {
    if (!desktop || !saved || job) return;
    let active = true,
      reading = false;
    const check = async () => {
      if (reading || !active || head.current !== doc) return;
      reading = true;
      try {
        const book = await fromDisk(true);
        if (book) {
          if (active && head.current === doc) {
            choose(newDoc(book));
            go(
              book.worlds.some((w) => w.play)
                ? 9
                : book.manuscript.pages.length
                  ? 8
                  : 0,
            );
          } else
            notice(
              "Enregistrement en cours. Rouvrez le fichier via la bibliothèque.",
            );
        }
      } catch (e) {
        notice("Ouverture impossible · " + String(e));
      } finally {
        reading = false;
      }
    };
    void check();
    const poll = setInterval(check, 1400);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, [doc, saved, job]);
  function move(undo: boolean) {
    if (locked()) return;
    const b = (undo ? past : future).current.pop();
    if (!b) return;
    (undo ? future : past).current.push(book);
    writing.current.key = "";
    mark(false);
    update({ ...doc, book: b });
  }
  // Writes run sequentially, including during rapid typing. IndexedDB rejects a stale window.
  const version = useRef(initial.revision);
  const head = useRef(doc);
  head.current = doc;
  useEffect(() => {
    if (loadError || (doc === initial && initial.revision)) return;
    setPending(true);
    const timer = setTimeout(
      () => {
        const revision = version.current;
        version.current = crypto.randomUUID();
        const next = version.current;
        save({ ...doc, revision }, next)
          .then(async () => {
            if (head.current !== doc) return;
            try {
              await checkpoint(
                await database(),
                { ...doc, revision: next },
                limits.current,
              );
              if (head.current === doc) notice("");
            } catch (e) {
              if (head.current === doc)
                notice("Copie de secours à vérifier · " + String(e));
            }
          })
          .then(
            () => {
              if (head.current === doc) {
                setPending(working.current);
                mark(true);
              }
            },
            (e) => {
              if (head.current.key === doc.key)
                setError(
                  e.message || "Stockage indisponible. Exportez votre projet.",
                );
            },
          );
      },
      !version.current ? 0 : 160,
    );
    return () => clearTimeout(timer);
  }, [doc, initial, loadError]);
  useEffect(() => {
    if (saved && !loadError && !job && !guard) return;
    const leave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [saved, loadError, job, guard]);
  function choose(d: Document) {
    if (locked()) return;
    locate("");
    explain("");
    if (
      loadError &&
      !confirm(
        "Les changements non enregistrés seront perdus. Avez-vous exporté votre copie ?",
      )
    )
      return;
    const parsed = bookSchema.safeParse(d.book);
    if (!parsed.success) {
      warn("Projet invalide. " + parsed.error.issues[0]?.message);
      return;
    }
    begin(false);
    report("");
    library(false);
    notice("");
    version.current = d.revision;
    mark(false);
    past.current = [];
    future.current = [];
    writing.current.key = "";
    selectCard("");
    selectScene("");
    selectPage("");
    focus("");
    stage(undefined);
    retainEighth(undefined);
    retainFourteenth(undefined);
    retainThirteenth(undefined);
    retainTwelfth(undefined);
    retainEleventh(undefined);
    retainTenth(undefined);
    retainNinth(undefined);
    retainSeventh(undefined);
    retainSixth(undefined);
    retain(undefined);
    backup(undefined);
    start("");
    fromSaga("");
    go(parsed.data.reading ? 10 : startingTab(parsed.data, settings.tabs));
    setError("");
    popup(false);
    toggle(false);
    configure(initialConnection);
    update({ ...d, book: parsed.data });
  }
  function openShelf(index = 0) {
    popup(false);
    showSection(index);
    library(true);
  }
  async function exportCopy() {
    try {
      if (await deliver((book.title || "Sillage") + ".sillage", packBook(book)))
        report("Copie complète exportée.");
    } catch (err) {
      explain("Export interrompu · " + String(err));
    }
  }
  function writeNow() {
    popup(false);
    safeguard("Sauvegarde rapide", () =>
      report("Projet enregistré et point de sécurité créé."),
    );
  }
  function importProject() {
    if (!saved && !loadError) {
      explain("Attendez la fin de l’enregistrement avant d’ouvrir un projet.");
      return;
    }
    if (desktop)
      void fromDisk()
        .then((b) => {
          if (b && head.current === doc) choose(newDoc(b));
        })
        .catch((e) => explain(String(e)));
    else inputProject.current?.click();
  }
  function newProject() {
    projectMenu();
    setTimeout(() => inputTitle.current?.focus(), 50);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        !(e.ctrlKey || e.metaKey) ||
        e.altKey ||
        e.isComposing ||
        e.repeat ||
        working.current ||
        document.querySelector("dialog[open]")
      )
        return;
      const k = e.key.toLowerCase();
      if (!["s", "o", "n"].includes(k)) return;
      e.preventDefault();
      if (k === "s") {
        if (e.shiftKey) void exportCopy();
        else writeNow();
      }
      if (k === "o") importProject();
      if (k === "n") newProject();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function projectMenu() {
    nameBranch(undefined);
    filterProjects("");
    warn("");
    rename("");
    popup(true);
    refresh([]);
    retain17(undefined);
    originalProject(doc.key, 18).then(
      (b) => {
        if (head.current.key === doc.key) retain17(b);
      },
      () => retain17(undefined),
    );
    retain16(undefined);
    originalProject(doc.key, 17).then(
      (b) => {
        if (head.current.key === doc.key) retain16(b);
      },
      () => retain16(undefined),
    );
    retain15(undefined);
    originalProject(doc.key, 16).then(
      (b) => {
        if (head.current.key === doc.key) retain15(b);
      },
      () => retain15(undefined),
    );
    retainEighth(undefined);
    retainFourteenth(undefined);
    retainThirteenth(undefined);
    retainTwelfth(undefined);
    retainEleventh(undefined);
    retainTenth(undefined);
    retainNinth(undefined);
    retainSeventh(undefined);
    retainSixth(undefined);
    retain(undefined);
    backup(undefined);
    originalProject(doc.key, 15).then(
      (b) => {
        if (head.current.key === doc.key) retainFourteenth(b);
      },
      () => retainFourteenth(undefined),
    );
    originalProject(doc.key, 13).then(
      (b) => {
        if (head.current.key === doc.key) retainThirteenth(b);
      },
      () => retainThirteenth(undefined),
    );
    originalProject(doc.key, 12).then(
      (b) => {
        if (head.current.key === doc.key) retainTwelfth(b);
      },
      () => retainTwelfth(undefined),
    );
    originalProject(doc.key, 11).then(
      (b) => {
        if (head.current.key === doc.key) retainEleventh(b);
      },
      () => retainEleventh(undefined),
    );
    originalProject(doc.key, 10).then(
      (b) => {
        if (head.current.key === doc.key) retainTenth(b);
      },
      () => retainTenth(undefined),
    );
    originalProject(doc.key, 9).then(
      (b) => {
        if (head.current.key === doc.key) retainNinth(b);
      },
      () => retainNinth(undefined),
    );
    originalProject(doc.key, 8).then(
      (b) => {
        if (head.current.key === doc.key) retainEighth(b);
      },
      () => retainEighth(undefined),
    );
    originalProject(doc.key, 7).then(
      (b) => {
        if (head.current.key === doc.key) retainSeventh(b);
      },
      () => retainSeventh(undefined),
    );
    originalProject(doc.key, 6).then(
      (b) => {
        if (head.current.key === doc.key) retainSixth(b);
      },
      () => retainSixth(undefined),
    );
    originalProject(doc.key, 5).then(
      (b) => {
        if (head.current.key === doc.key) retain(b);
      },
      () => retain(undefined),
    );
    originalProject(doc.key).then(
      (b) => {
        if (head.current.key === doc.key) backup(b);
      },
      () => warn("Copie d’origine inaccessible."),
    );
    scan().then(refresh, () =>
      warn("Stockage local indisponible. Conservez une copie JSON."),
    );
  }
  function navigate(i: number) {
    if (
      tab === 10 &&
      ![5, 10].includes(i) &&
      book.reading &&
      book.reading.ceiling < book.reading.chapters.length &&
      !confirm(
        "Les espaces d’auteur peuvent révéler la suite du livre. Continuer ?",
      )
    )
      return;
    if (
      tab === 9 &&
      i !== 9 &&
      book.worlds.some((w) => w.play) &&
      !window.confirm(
        "Les espaces d’auteur peuvent révéler les secrets des autres personnages. Quitter le point de vue du personnage ?",
      )
    )
      return;
    stage(undefined);
    start("");
    fromSaga("");
    go(i);
    toggle(false);
  }
  const runJourney: Launch["start"] = (r) => {
    if (locked()) return;
    const start = () => {
      working.current = true;
      locate(r.path);
      explain("");
      launch({ ...r, book });
    };
    const w = book.worlds.find((w) => w.path === r.path);
    if (w && r.end - w.tick >= 365 && !r.seek)
      safeguard("Avant simulation · " + (w.tick + 1) + " → " + r.end, start);
    else start();
  };
  const active = book.scenes.find((s) => s.id === scene) || book.scenes[0];
  const activeCfg = useMemo(
    () =>
      routeFor(
        cfg,
        tab === 5
          ? "table"
          : tab === 7 || tab === 9
            ? "simulation"
            : tab === 8
              ? "ecriture"
              : "dialogue",
      ),
    [cfg, tab],
  );
  const data = { book, edit };
  const others = show ? docs.filter((d) => d.key !== doc.key) : [];
  const found = others.filter((d) =>
    matches(d.title || "Sans titre", projectFilter),
  );
  return (
    <>
      <header>
        <button
          title="Bibliothèque d’auteur"
          aria-label="Bibliothèque d’auteur"
          className="brand"
          disabled={!!job}
          onClick={() => openShelf()}
        >
          <span>
            <Feather />
          </span>
          <strong>Sillage</strong>
        </button>
        <button
          className="project subtle"
          disabled={!!job || !!guard}
          onClick={projectMenu}
          title="Mes projets"
          aria-label="Projet"
        >
          <FolderOpen />
          <b className="projectMenuLabel">Projet</b>
          <span title={book.title}>{book.title || "Sans titre"}</span>
          <ChevronDown />
        </button>
        <nav aria-label="Espaces de travail">
          {book.reading && (
            <button
              aria-current={tab === 10 ? "page" : undefined}
              onClick={() => navigate(10)}
            >
              <LibraryBig /> Salon
            </button>
          )}
          {tabs.map(
            ({ title: t, icon: Icon, task }, i) =>
              (settings.tabs.includes(i) ||
                i === tab ||
                (i === 9 && book.worlds.some((w) => w.play))) && (
                <button
                  key={t}
                  title={task}
                  aria-current={tab === i ? "page" : undefined}
                  onClick={() => navigate(i)}
                >
                  <Icon />
                  {t}
                </button>
              ),
          )}
        </nav>
        <div className="actions">
          <button
            className="openGuide"
            aria-label="Guide de l’atelier"
            aria-keyshortcuts="Control+k Meta+k"
            title="Guide de l’atelier (Ctrl ou ⌘ + K)"
            onClick={() => help(true)}
          >
            <Compass />
            <span>Guide</span>
          </button>
          <span
            role="status"
            title={loadError || "Enregistrement local de ce projet"}
            className="status"
          >
            {saved && !loadError && !guard ? (
              <>
                <CheckCheck /> <span>Enregistré</span>
              </>
            ) : loadError ? (
              "!"
            ) : (
              "…"
            )}
          </span>
          <button
            className="subtle"
            disabled={!!job || !past.current.length}
            title="Annuler"
            aria-label="Annuler"
            onClick={() => move(true)}
          >
            <Undo2 />
          </button>
          <button
            className="subtle"
            disabled={!!job || !future.current.length}
            title="Rétablir"
            aria-label="Rétablir"
            onClick={() => move(false)}
          >
            <Redo2 />
          </button>
          <button
            className="export"
            title="Exporter le projet JSON"
            aria-label="Exporter le projet JSON"
            disabled={!!guard}
            onClick={() => download(book.title || "Sillage", book)}
          >
            <Download />
            <span>Exporter</span>
          </button>
        </div>
      </header>
      <input
        hidden
        ref={inputProject}
        type="file"
        accept=".json,.sillage"
        aria-label="Charger un projet depuis le disque"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          try {
            if (file.size > maxBytes)
              throw Error("Fichier supérieur à 192 Mio.");
            const b = unpackBook(new Uint8Array(await file.arrayBuffer()));
            if (head.current === doc) choose(newDoc(b));
          } catch (err) {
            explain("Ouverture impossible · " + String(err));
            warn(String(err));
          }
        }}
      />
      {guard && (
        <div className="shelfNotice" role="status">
          Point de sécurité en cours · {guard}
        </div>
      )}
      {feedback && (
        <div className="shelfNotice" role="status">
          {feedback}
          <button onClick={() => report("")}>Fermer le message</button>
        </div>
      )}
      {hint && (
        <div className="shelfNotice" role="status">
          Une écriture a peut-être été interrompue. Vérifiez le dernier texte
          dans la bibliothèque et les copies de secours.{" "}
          <button
            onClick={() => {
              dismiss(false);
              openShelf();
            }}
            disabled={!!job}
          >
            Vérifier mes livres
          </button>{" "}
          <button onClick={() => dismiss(false)}>Ignorer</button>
        </div>
      )}
      {upgrade && (
        <div className="shelfNotice" role="status">
          Nouvelle version disponible. <Notice tag={upgrade} />{" "}
          <button onClick={() => recommend(undefined)}>Plus tard</button>
        </div>
      )}
      {job && (
        <Journey
          job={job}
          save={(slice) => {
            const current = head.current;
            if (current.key !== doc.key) throw Error("Autre projet");
            const next = { ...current, book: attach(current.book, slice) };
            const group = "passage-" + slice.path;
            if (writing.current.key !== group) {
              past.current.push(current.book);
              if (
                past.current.length >
                (doc.book.worlds.some((w) => w.log.length >= 10000) ? 4 : 50)
              )
                past.current.shift();
            }
            writing.current = { key: group, time: Date.now() };
            future.current = [];
            head.current = next;
            mark(false);
            update(next);
          }}
          exit={(order, error) => {
            working.current = false;
            launch(undefined);
            explain(
              error
                ? "Calcul interrompu. Le dernier point enregistré reste disponible."
                : order === "Arrêter"
                  ? "Calcul arrêté. Les faits acquis ont été conservés."
                  : "",
            );
            if (error && saved && head.current === doc) setPending(false);
            if (order === "Examiner" && tab !== 9) {
              locate(job.path);
              navigate(7);
            }
          }}
        />
      )}
      {blocked && (
        <div className="shelfNotice" role="status">
          {blocked} <button onClick={() => explain("")}>Masquer</button>
        </div>
      )}
      {loadError && <div role="alert">{loadError}</div>}
      {disk && (
        <div className="shelfNotice" role="alert">
          {disk} · Utilisez Exporter pour garder votre copie.
        </div>
      )}
      {shelf && (
        <Bookshelf
          initialSection={shelfSection}
          first={first}
          interrupted={unclean}
          failure={!!loadError || !!disk}
          doc={doc}
          revision={version.current}
          ready={saved || !!loadError}
          close={() => {
            library(false);
            begin(false);
          }}
          settings={settings}
          apply={apply}
          cfg={cfg}
          connect={configure}
          select={(d, tab) => {
            choose(d);
            if (tab !== undefined) go(tab);
          }}
        />
      )}
      {tab !== 9 && tab !== 10 && (
        <button
          className="mobileToggle"
          aria-expanded={panel}
          onClick={() => toggle(!panel)}
        >
          <PanelLeft />
          {panel ? "Retour" : tab === 8 ? "Plan du manuscrit" : "Bibliothèque"}
        </button>
      )}
      <NovelSource.Provider
        value={(path) => {
          navigate(8);
          fromSaga(path);
        }}
      >
        <Server.Provider value={{ cfg: activeCfg, set: configure, base: cfg }}>
          <main
            key={doc.key}
            className={panel ? "panel" : ""}
            onClick={(e) => {
              if ((e.target as Element).closest("aside button:not(.keep)"))
                toggle(false);
            }}
          >
            {tab === 10 && book.reading ? (
              <ReadingRoom
                {...data}
                ready={saved && !loadError}
                open={(m) => {
                  if (!book.meetings.some((x) => x.id === m.id))
                    edit((b) => b.meetings.unshift(m));
                  focus(m.id);
                  navigate(5);
                }}
                fork={() =>
                  safeguard("Avant l’uchronie", (at) => {
                    const next = structuredClone(book);
                    next.title += " · Uchronie";
                    next.variant = {
                      title: book.title,
                      point: "Salon de lecture",
                      at,
                      key: doc.key,
                    };
                    choose(newDoc(next));
                  })
                }
              />
            ) : tab === 9 ? (
              <Incarnation
                fork={(path, tick) => {
                  const point =
                    tick === undefined
                      ? "Avant les héritages"
                      : "Avant la variante d’un héritage";
                  safeguard(point, (at) => {
                    const next =
                      tick === undefined
                        ? inheritanceBook(book, path)
                        : beforeTrace(book, path, tick);
                    choose(
                      newDoc({
                        ...next,
                        variant: { key: doc.key, title: book.title, point, at },
                      }),
                    );
                    locate(path);
                    go(9);
                  });
                }}
                {...data}
                busy={!!job || !!guard}
                start={runJourney}
                open={(b) => {
                  choose(newDoc(b));
                  go(9);
                }}
                author={navigate}
              />
            ) : tab === 8 ? (
              <ManuscriptTab
                goal={settings.goal}
                id={page}
                select={selectPage}
                font={font}
                resize={resize}
                source={source}
                book={book}
                edit={edit}
                saved={saved && !loadError}
                demo={(long) => {
                  if (saved && !loadError) {
                    choose(
                      newDoc(
                        long === "final" || long === "trial"
                          ? pressDemo(long === "final")
                          : long === "edition"
                            ? secondEdition()
                            : long
                              ? extendedDemo()
                              : novelDemo(),
                      ),
                    );
                    go(8);
                  }
                }}
              />
            ) : tab === 7 ? (
              <WorldPanel
                key={resultPath}
                journey={{
                  path: resultPath,
                  busy: !!job,
                  saving: !!guard,
                  start: runJourney,
                  arbitrate:
                    saved && !loadError && !job && !guard
                      ? (path, tick, title) => {
                          const point = "Avant arbitrage · " + title;
                          safeguard(point, (at) => {
                            const next = arbitrationBook(
                              book,
                              path,
                              tick,
                              title,
                            );
                            choose(
                              newDoc({
                                ...next,
                                variant: {
                                  key: doc.key,
                                  title: book.title,
                                  point,
                                  at,
                                },
                              }),
                            );
                            locate(path);
                            go(7);
                          });
                        }
                      : undefined,
                  policy:
                    saved && !loadError && !job
                      ? (i, vendetta, dynasty, court) => {
                          choose(
                            newDoc(
                              court !== undefined
                                ? crownWars(court)
                                : dynasty !== undefined
                                  ? crowns(dynasty)
                                  : millennial(i, undefined, true, vendetta),
                            ),
                          );
                          go(7);
                        }
                      : undefined,
                }}
                memoirs={
                  saved && !loadError
                    ? () => {
                        choose(newDoc(memoirsDemo()));
                        go(7);
                      }
                    : undefined
                }
                shadows={
                  saved && !loadError
                    ? () => {
                        choose(newDoc(shadowsDemo()));
                        go(7);
                      }
                    : undefined
                }
                heirs={
                  saved && !loadError
                    ? () => {
                        choose(newDoc(heirsDemo()));
                        go(7);
                      }
                    : undefined
                }
                {...data}
                open={(k) => {
                  navigate(5);
                  focus(k);
                }}
                demo={
                  saved && !loadError
                    ? () => {
                        choose(newDoc(receiptDemo()));
                        go(7);
                      }
                    : undefined
                }
              />
            ) : tab === 6 ? (
              <Studio
                {...data}
                selected={card}
                select={selectCard}
                openCard={(key) => {
                  selectCard(key);
                  navigate(1);
                }}
                meet={(draft) => {
                  navigate(5);
                  stage(draft);
                }}
                demo={
                  saved && !loadError
                    ? () => {
                        choose(newDoc(receiptDemo()));
                        go(6);
                      }
                    : undefined
                }
              />
            ) : tab === 5 ? (
              <Meetings
                {...data}
                initialTrial={trial}
                selected={meeting}
                seed={book.scenes.find((s) => s.id === seed)}
                focus={(key) => {
                  focus(key);
                  start("");
                }}
                openScene={(id) => {
                  selectScene(id);
                  navigate(0);
                }}
                openAgents={() => navigate(4)}
              />
            ) : tab === 0 ? (
              <Scenes
                book={book}
                edit={(fn, key) => edit(fn, key, true)}
                rehearse={() => {
                  navigate(5);
                  start(active.id);
                }}
                scene={active}
                select={selectScene}
                openCard={(k) => {
                  selectCard(k);
                  navigate(1);
                }}
              />
            ) : tab === 3 ? (
              <Lore {...data} />
            ) : (
              <Cards
                {...data}
                scene={active}
                selected={card}
                select={selectCard}
                mode={tab}
                go={navigate}
              />
            )}
          </main>
        </Server.Provider>
      </NovelSource.Provider>
      {guide && (
        <Guide
          current={tab}
          go={navigate}
          projects={projectMenu}
          close={() => help(false)}
        />
      )}
      {show && (
        <Modal title="Mes projets" close={() => popup(false)}>
          <div className="projectGrid">
            <button onClick={() => inputTitle.current?.focus()}>
              Nouveau projet <kbd>Ctrl N</kbd>
            </button>
            <button disabled={!saved && !loadError} onClick={importProject}>
              Ouvrir un projet <kbd>Ctrl O</kbd>
            </button>
            <button
              disabled={!saved || !!loadError}
              onClick={() =>
                choose(newDoc({ ...book, title: book.title + " · copie" }))
              }
            >
              Dupliquer le projet
            </button>
            <button
              disabled={!saved || !!loadError}
              onClick={() => nameBranch(book.title + " · variante")}
            >
              Créer une variante
            </button>
            <button onClick={writeNow}>
              Sauvegarder maintenant <kbd>Ctrl S</kbd>
            </button>
            <button onClick={() => openShelf(2)}>
              Créer un point de restauration
            </button>
            <button onClick={() => openShelf(2)}>
              Historique des sauvegardes
            </button>
            <button
              onClick={() => {
                popup(false);
                void exportCopy();
              }}
            >
              Exporter une copie complète <kbd>Ctrl ⇧ S</kbd>
            </button>
            {desktop && (
              <button
                onClick={() =>
                  revealProject(doc.key).catch((err) => warn(String(err)))
                }
              >
                Ouvrir le dossier du projet
              </button>
            )}
          </div>
          {branchName !== undefined && (
            <form
              className="row wrap"
              onSubmit={(e) => {
                e.preventDefault();
                if (!branchName.trim() || !saved) return;
                const label = "Avant variante · " + branchName.trim();
                popup(false);
                safeguard(label, (at) =>
                  choose(
                    newDoc({
                      ...book,
                      format: book.format >= 17 ? book.format : 16,
                      title: branchName.trim(),
                      variant: {
                        key: doc.key,
                        title: book.title,
                        point: label,
                        at,
                      },
                    }),
                  ),
                );
              }}
            >
              <label className="fill">
                Nom de la variante
                <input
                  autoFocus
                  value={branchName}
                  onChange={(e) => nameBranch(e.target.value)}
                />
              </label>
              <button
                className="primary"
                disabled={!saved || !branchName.trim()}
              >
                Ouvrir la variante
              </button>
              <button type="button" onClick={() => nameBranch(undefined)}>
                Annuler
              </button>
            </form>
          )}
          {book.variant && (
            <aside className="shelfNotice">
              Variante de <strong>{book.variant.title}</strong> ·{" "}
              {book.variant.point}
              {others.some((d) => d.key === book.variant!.key) && (
                <button
                  disabled={!saved}
                  onClick={() =>
                    void retrieve(book.variant!.key).then(choose, (e) =>
                      warn(String(e)),
                    )
                  }
                >
                  Revenir au projet source
                </button>
              )}
            </aside>
          )}
          {before18 && (
            <button
              onClick={() => download(before18.title + "-original", before18)}
            >
              Exporter l’original · format {before18.format}
            </button>
          )}
          {before17 && (
            <button
              onClick={() => download(before17.title + "-original", before17)}
            >
              Exporter l’original · format {before17.format}
            </button>
          )}
          {before16 && (
            <button
              onClick={() => download(before16.title + "-original", before16)}
            >
              Exporter l’original · format {before16.format}
            </button>
          )}
          <button
            onClick={() => {
              openShelf();
            }}
          >
            <LibraryBig />
            Bibliothèque, sauvegardes et profils
          </button>
          <Text
            label="Nom du projet ouvert"
            value={book.title}
            set={(v) => edit((b) => (b.title = v), "project")}
          />
          <p className="localHint">
            Enregistrement local. Avant de changer d’appareil ou de dossier,
            utilisez <strong>Exporter</strong> pour conserver le projet complet
            en JSON, notes privées comprises.
          </p>
          {fourteenth && (
            <button
              onClick={() =>
                download(fourteenth.title + "-original", fourteenth)
              }
            >
              Exporter l’original · format 14
            </button>
          )}
          {thirteenth && (
            <button
              onClick={() =>
                download(thirteenth.title + "-original", thirteenth)
              }
            >
              <Download />
              Exporter l’original · format {thirteenth.format}
            </button>
          )}
          {twelfth && (
            <button
              onClick={() => download(twelfth.title + "-original", twelfth)}
            >
              <Download />
              Exporter l’original · format {twelfth.format}
            </button>
          )}
          {eleventh && (
            <button
              onClick={() => download(eleventh.title + "-original", eleventh)}
            >
              <Download />
              Exporter l’original · format {eleventh.format}
            </button>
          )}
          {tenth && (
            <button onClick={() => download(tenth.title + "-original", tenth)}>
              <Download />
              Exporter l’original · format {tenth.format}
            </button>
          )}
          {ninth && (
            <button onClick={() => download(ninth.title + "-original", ninth)}>
              <Download />
              Exporter l’original · format {ninth.format}
            </button>
          )}

          {eighth && (
            <button
              onClick={() => download(eighth.title + "-original", eighth)}
            >
              <Download />
              Exporter l’original · format {eighth.format}
            </button>
          )}
          {seventh && (
            <button
              onClick={() => download(seventh.title + "-original", seventh)}
            >
              <Download />
              Exporter l’original · format {seventh.format}
            </button>
          )}
          {sixth && (
            <button onClick={() => download(sixth.title + "-original", sixth)}>
              <Download />
              Exporter l’original · format {sixth.format}
            </button>
          )}
          {older && (
            <button onClick={() => download(older.title + "-original", older)}>
              <Download />
              Exporter l’original · format {older.format}
            </button>
          )}
          {original && (
            <button
              onClick={() =>
                download((original.title || "Sillage") + "-original", original)
              }
            >
              <Download />
              Exporter l’original · format {original.format}
            </button>
          )}
          <hr />
          <h3>Créer ou importer</h3>

          <label>
            Nouveau projet
            <input
              ref={inputTitle}
              value={name}
              onChange={(e) => rename(e.target.value)}
              placeholder="Titre de mon roman"
            />
          </label>
          <div className="row wrap">
            <button
              className="primary"
              disabled={!name.trim() || (!saved && !loadError)}
              onClick={() => choose(newDoc(blank(name.trim())))}
            >
              <FilePlus2 />
              Créer
            </button>
            <button
              disabled={!saved && !loadError}
              onClick={() => choose(newDoc(sample()))}
            >
              <LibraryBig />
              Copier l’exemple
            </button>
            <label className="button upload">
              <Upload />
              Importer une copie
              <input
                type="file"
                accept=".json,.sillage"
                disabled={!saved && !loadError}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  try {
                    if (file.size > maxBytes)
                      throw Error("Fichier supérieur à 192 Mio.");
                    const parsed = unpackBook(
                      new Uint8Array(await file.arrayBuffer()),
                    );
                    choose(newDoc(parsed));
                  } catch (e) {
                    warn(String(e));
                  }
                }}
              />
            </label>
          </div>
          {issue && <p role="alert">{issue}</p>}
          {others.length > 0 && (
            <>
              <hr />
              <h3>Rouvrir un projet · {others.length}</h3>
              <input
                type="search"
                aria-label="Chercher un projet"
                value={projectFilter}
                onChange={(e) => filterProjects(e.target.value)}
                placeholder="Rechercher par titre…"
              />
              <div className="otherProjects">
                {found.map((d) => (
                  <button
                    key={d.key}
                    disabled={!saved && !loadError}
                    onClick={() =>
                      void retrieve(d.key).then(choose, (e) => warn(String(e)))
                    }
                  >
                    <FolderOpen />
                    {d.title || "Sans titre"}
                  </button>
                ))}
                {!found.length && (
                  <p role="status">
                    Aucun projet à ce nom dans la bibliothèque.
                  </p>
                )}
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
const root = createRoot(document.getElementById("app")!);
if (openReceipt) {
  // Consommer le raccourci pour ne pas recréer une copie à chaque rechargement.
  window.location.replace("#");
  root.render(
    <App
      initial={newDoc(
        openNovel
          ? pressSample
            ? pressDemo(pressFinal)
            : editionDemo
              ? secondEdition()
              : longDemo
                ? extendedDemo()
                : novelDemo()
          : openMemoirs
            ? memoirsDemo()
            : openShadows
              ? shadowsDemo()
              : openHeirs
                ? heirsDemo()
                : receiptDemo(),
      )}
      warning=""
    />,
  );
} else
  lastDoc().then(
    (d) =>
      root.render(
        <App
          initial={d ?? newDoc(sample())}
          welcome={!d && document.documentElement.dataset.channel === "public"}
          warning=""
        />,
      ),
    () =>
      root.render(
        <App
          initial={newDoc(sample())}
          warning="Chargement local impossible. Exportez vos modifications."
        />,
      ),
  );
