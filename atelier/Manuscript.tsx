import { EditionRoom } from "./EditionRoom";
import { LibraryRoom } from "./LibraryRoom";
import { LongWorkshop } from "./LongWorkshop";
import { useEffect, useRef, useState } from "react";
import {
  BookOpenText,
  BookMarked,
  Glasses,
  Plus,
  ChevronRight,
  ChevronDown,
  ArrowUp,
  ArrowDown,
  Library,
  Feather,
  Drama,
  FileText,
  Focus,
  History,
  Settings2,
  Sparkles,
  ScrollText,
} from "lucide-react";
import { PressRoom } from "./PressRoom";
import type { Props } from "./model";
import {
  accepts,
  leaf,
  pageTypes,
  progress,
  type Kind,
  type Page,
  type Manuscript,
} from "./manuscriptModel";
import {
  ancestors,
  appendPage,
  applyText,
  dropPage,
  duplicate,
  joinText,
  outline,
  relocate,
  sequence,
  snapshotText,
  words,
} from "./manuscript";
import { Combo, Modal, Text, matches } from "./ui";
import { dateLabel } from "./story";
import {
  Workshop,
  Rehearsal,
  pairs,
  type ChangeBook,
  type ChangePage,
} from "./WritingRoom";
import { SceneDesk, Sources } from "./SceneDesk";
import { ReadNovel, Report, Versions } from "./NovelReading";

function parentOf(m: Manuscript, p: Page | undefined, kind: Kind) {
  return (
    (p
      ? [...ancestors(m, p), p].reverse().find((x) => accepts(x, kind))?.id
      : "") || ""
  );
}
function Structure({
  m,
  p,
  go,
  change,
  close,
}: {
  m: Manuscript;
  p?: Page;
  go: (k: string) => void;
  change: ChangeBook;
  close: () => void;
}) {
  const [kind, pick] = useState<Kind>(p ? "Scène" : "Tome"),
    [title, name] = useState("");
  const [parent, move] = useState(parentOf(m, p, kind));
  const options = (k: Kind): [string, string][] =>
    outline(m)
      .filter((x) => accepts(x, k))
      .map((x) => [
        x.id,
        [...ancestors(m, x), x].map((y) => y.title).join(" / "),
      ]);
  function add() {
    let id = "";
    change((d) => {
      id = appendPage(d, kind, parent, title).id;
    });
    go(id);
    close();
  }
  return (
    <Modal title="Organiser le manuscrit" close={close}>
      <div className="nvPile">
        <h3>Ajouter un élément</h3>
        <Combo
          value={kind}
          label="Type"
          options={pairs(pageTypes)}
          set={(v) => {
            pick(v as Kind);
            move(parentOf(m, p, v as Kind));
          }}
        />
        <Combo
          label="Dans"
          value={parent}
          options={options(kind)}
          blank="Racine du manuscrit"
          set={move}
        />
        <Text label="Nouveau titre" value={title} set={name} />
        <button className="primary" onClick={add}>
          Ajouter au plan
        </button>
        {p && (
          <>
            <h3>
              {p.kind} · {p.title}
            </h3>
            <Combo
              label="Déplacer dans"
              blank="Racine du manuscrit"
              options={options(p.kind)}
              value={p.parent}
              set={(v) => change((d) => relocate(d, p.id, v))}
            />
            <div className="row wrap">
              <button
                onClick={() => change((d) => relocate(d, p.id, p.parent, -1))}
              >
                <ArrowUp />
                Monter
              </button>
              <button
                onClick={() => change((d) => relocate(d, p.id, p.parent, 1))}
              >
                <ArrowDown />
                Descendre
              </button>
              <button
                onClick={() => {
                  let id = "";
                  change((d) => {
                    id = duplicate(d, p.id)!.id;
                  });
                  go(id);
                  close();
                }}
              >
                Dupliquer
              </button>
              <button
                onClick={() => {
                  if (
                    confirm(
                      "Supprimer « " +
                        p.title +
                        " » et ses " +
                        outline(m, p.id).length +
                        " éléments enfants, versions incluses ?",
                    )
                  ) {
                    change((d) => dropPage(d, p.id));
                    go("");
                    close();
                  }
                }}
              >
                Supprimer
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
export function ManuscriptTab({
  goal = 0,
  book: b,
  edit,
  saved,
  demo,
  source,
  id,
  select,
  font,
  resize,
}: {
  id: string;
  select: (id: string) => void;
  font: number;
  resize: (px: number) => void;
  source: string;
  goal?: number;
  demo: (long?: boolean | "edition" | "final" | "trial") => void;
  saved: boolean;
} & Props) {
  const m = b.manuscript,
    seq = sequence(m),
    tree = outline(m);
  const [query, filter] = useState(""),
    [time, chronology] = useState(false),
    [folded, fold] = useState<string[]>([]);
  const [modal, open] = useState(source ? "sources" : ""),
    [focus, concentrate] = useState(false),
    [side, toggle] = useState(true);
  const [base, setBase] = useState(0);
  const [remark, setRemark] = useState("");
  const [range, setRange] = useState<[number, number]>([0, 0]);
  const ref = useRef<HTMLTextAreaElement>(null),
    editing = useRef("");
  const p = m.pages.find((x) => x.id === id) || seq[0] || tree[0];
  const change: ChangeBook = (fn, k) =>
    edit((d) => fn(d.manuscript), "novel:" + (k || crypto.randomUUID()));
  const patch: ChangePage = (fn, k) =>
    change((d) => fn(d.pages.find((x) => x.id === p.id)!), k && p.id + k);
  const keep = (value: string) =>
    patch((d) => applyText(d, joinText(d.text, value), "Avant insertion"));
  function go(k: string) {
    select(k);
    filter("");
    editing.current = "";

    const q = m.pages.find((x) => x.id === k);
    if (q)
      fold((f) => f.filter((id) => !ancestors(m, q).some((y) => y.id === id)));
  }
  useEffect(() => {
    document
      .querySelector(".nvNode.current")
      ?.scrollIntoView({ block: "nearest" });
  }, [p?.id, time]);
  const close = () => open("");
  const desk = { b, p, patch, change, close };
  const locked = p?.status === "Validée";
  const route = p ? ancestors(m, p) : [];
  const list = time
    ? [...seq].sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity))
    : tree;
  const done = seq.filter((x) => x.status === "Validée").length;
  const count = seq.reduce((s, x) => s + words(x.text), 0);
  const index = seq.findIndex((x) => x.id === p?.id);
  function type(text: string) {
    const start = editing.current !== p.id;
    editing.current = p.id;
    patch((d) => {
      if (start && d.text && d.versions.at(-1)?.text !== d.text)
        snapshotText(d, "Avant saisie");
      d.text = text;
      d.summary = "";
      d.status = "En rédaction";
    }, "body");
  }
  function mark(left: string, right = "") {
    const el = ref.current;
    if (!el) return;
    const a = el.selectionStart,
      z = el.selectionEnd;
    type(
      p.text.slice(0, a) + left + p.text.slice(a, z) + right + p.text.slice(z),
    );
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + left.length, z + left.length);
    });
  }
  const structure = (
    <button
      title="Organiser le manuscrit"
      aria-label="Organiser le manuscrit"
      onClick={() => open("plan")}
    >
      <Settings2 />
    </button>
  );
  return (
    <>
      <aside className="nvTree">
        <div className="row">
          <h2 className="fill">Manuscrit</h2>
          <button
            title="Ajouter un tome, un chapitre ou une scène"
            aria-label="Ajouter au manuscrit"
            onClick={() => open("plan")}
          >
            <Plus />
          </button>
        </div>
        {seq.length > 0 && (
          <div>
            <small>
              {done} / {seq.length} validées · {count.toLocaleString("fr")} mots
            </small>
            <progress
              aria-label="Scènes validées"
              max={seq.length}
              value={done}
            />
          </div>
        )}
        {tree.length ? (
          <>
            <div className="nvSwitch">
              {["Lecture", "Chronologie"].map((x, i) => (
                <button
                  key={x}
                  className="keep"
                  aria-pressed={time === !!i}
                  onClick={() => chronology(!!i)}
                >
                  {x}
                </button>
              ))}
            </div>
            <input
              type="search"
              aria-label="Chercher dans le manuscrit"
              placeholder="Titre, texte, personnage…"
              value={query}
              onChange={(e) => filter(e.target.value)}
            />
            <div className="nvList stack">
              <small className="nvNoPage">Aucun résultat dans le plan.</small>
              {list.map((x) => {
                const chain = ancestors(m, x);
                if (
                  query
                    ? !matches(
                        [x.title, x.text, ...x.cast.map((c) => c.name)].join(
                          " ",
                        ),
                        query,
                      )
                    : !time && chain.some((h) => folded.includes(h.id))
                )
                  return null;
                const closed = folded.includes(x.id);
                return (
                  <div
                    key={x.id}
                    style={{ paddingLeft: time ? 0 : chain.length * 10 }}
                    className={"nvNode " + (p?.id === x.id ? "current" : "")}
                  >
                    {!leaf(x) && (
                      <button
                        aria-label={
                          (closed ? "Déplier " : "Replier ") + x.title
                        }
                        className="keep"
                        onClick={() =>
                          fold(
                            closed
                              ? folded.filter((k) => k !== x.id)
                              : [...folded, x.id],
                          )
                        }
                      >
                        {closed ? <ChevronRight /> : <ChevronDown />}
                      </button>
                    )}
                    <button
                      title={x.title + " · " + x.status}
                      onClick={() => go(x.id)}
                      aria-current={x.id === p?.id ? "true" : undefined}
                    >
                      {time && <small>{dateLabel(b, x.at)} · </small>}
                      {leaf(x) ? (
                        <>
                          <span
                            className={"nvDot dot" + progress.indexOf(x.status)}
                          />
                          {x.title}
                        </>
                      ) : (
                        <strong className={x.kind === "Tome" ? "nvGold" : ""}>
                          {x.title}
                        </strong>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <p className="nvEmptyPlan">
            Votre plan apparaîtra ici. Le bouton + permet d’ajouter un tome, un
            chapitre ou une scène.
          </p>
        )}
        <span className="nvDemoLabel">Exemples · ouvrir une copie</span>
        <button className="nvDemo" disabled={!saved} onClick={() => demo()}>
          <Library />
          Dûr en trois tomes
        </button>
        <button className="nvDemo" disabled={!saved} onClick={() => demo(true)}>
          Dûr · version longue
        </button>
        <button
          className="nvDemo"
          disabled={!saved}
          onClick={() => demo("edition")}
        >
          Dûr · deuxième édition
        </button>
        <button
          className="nvDemo"
          disabled={!saved}
          onClick={() => demo("trial")}
        >
          Dûr · édition imparfaite
        </button>
        <button
          className="nvDemo"
          disabled={!saved}
          onClick={() => demo("final")}
        >
          Dûr · édition définitive
        </button>
      </aside>
      <section
        className={"workspace nvRoot" + (focus ? " nvFocus" : "")}
        onKeyDown={(e) => {
          if (e.key === "Escape") concentrate(false);
        }}
      >
        {!focus && p && (
          <div className="nvBar row wrap">
            <div className="fill">
              <div
                className="eyebrow"
                title={route.map((x) => x.title).join(" / ")}
              >
                {route[0]?.title || "Atelier du roman"}
              </div>
              <h2 title={route.at(-1)?.title || p.title}>
                {route.length > 1 ? route.at(-1)?.title : p.title}
              </h2>
            </div>
            <div className="nvTools row wrap">
              <select
                title={
                  {
                    A: "Rédaction manuelle",
                    B: "Propositions à relire scène par scène",
                    C: "Préparer un premier jet sur plusieurs scènes",
                  }[m.mode]
                }
                aria-label="Mode d’écriture"
                value={m.mode}
                onChange={(e) =>
                  change((d) => (d.mode = e.target.value as Manuscript["mode"]))
                }
              >
                <option value="A">A · Manuel</option>
                <option value="B">B · Coécriture</option>
                <option value="C">C · Premier jet</option>
              </select>
              <button disabled={!seq.length} onClick={() => open("bible")}>
                <BookMarked /> Bible du roman
              </button>
              <button disabled={!count} onClick={() => open("reader")}>
                <Glasses /> Lecteur virtuel
              </button>
              <button
                disabled={!count}
                onClick={() => {
                  setRemark("");
                  open("edition");
                }}
              >
                Réviser
              </button>
              <button disabled={!seq.length} onClick={() => open("press")}>
                Éditer et publier
              </button>
              <button onClick={() => open("sources")}>
                <Library />
                Sources
              </button>
              <button disabled={!seq.length} onClick={() => open("report")}>
                <ScrollText />
                Bilan
              </button>
              <button
                disabled={!count}
                className="primary"
                onClick={() => open("read")}
              >
                <BookOpenText />
                Lire et exporter
              </button>
            </div>
          </div>
        )}
        {!p ? (
          <div className="empty nvBlank">
            <Feather />
            <span className="eyebrow">Atelier du roman</span>
            <h1>Comment commencer votre manuscrit ?</h1>
            <p>
              Partez d’une page blanche ou construisez votre plan à partir des
              événements publics de votre monde.
            </p>
            <div className="row wrap">
              <button
                className="primary"
                onClick={() => {
                  let k = "";
                  change((d) => {
                    const t = appendPage(d, "Tome", "", "Tome I"),
                      h = appendPage(d, "Chapitre", t.id, "Chapitre 1");
                    k = appendPage(d, "Scène", h.id, "Première scène").id;
                  });
                  go(k);
                }}
              >
                Commencer un roman
              </button>
              <button onClick={() => open("sources")}>
                Choisir une source
              </button>
            </div>
            <button
              className="nvSample"
              disabled={!saved}
              onClick={() => demo(true)}
            >
              <BookOpenText />
              <span>
                <strong>Explorer le roman de Dûr</strong>
                <small>Version longue · 3 tomes · 36 chapitres</small>
                <small>Deux avis du lecteur virtuel à découvrir sans IA</small>
              </span>
              <ChevronRight />
            </button>
          </div>
        ) : (
          <div className={"nvBody" + (!side || focus ? " nvWide" : "")}>
            <section key={p.id} className="nvCenter">
              {!focus && (
                <div className="row nvTitle">
                  <span className="eyebrow">{p.kind}</span>
                  <input
                    aria-label="Titre dans le plan"
                    className="fill"
                    value={p.title}
                    onChange={(e) =>
                      patch((d) => (d.title = e.target.value), "title")
                    }
                  />
                  {structure}
                  {leaf(p) && (
                    <button
                      aria-expanded={side}
                      onClick={() => toggle(!side)}
                      title="Afficher ou masquer les coulisses"
                      aria-label="Afficher ou masquer les coulisses"
                    >
                      <FileText />
                      <span className="sideLabel">Coulisses</span>
                    </button>
                  )}
                </div>
              )}
              {!leaf(p) ? (
                <div className="nvPile nvChildren">
                  <h2>{p.title}</h2>
                  <button onClick={() => open("plan")}>
                    <Plus />
                    Ajouter un élément
                  </button>
                  {outline(m, p.id)
                    .filter(leaf)
                    .map((x) => (
                      <button key={x.id} onClick={() => go(x.id)}>
                        {x.title} · {words(x.text)} mots · {x.status}
                      </button>
                    ))}
                </div>
              ) : (
                <>
                  <div className="row wrap nvToolbar">
                    <button
                      disabled={locked}
                      title="Gras"
                      aria-label="Gras"
                      onClick={() => mark("**", "**")}
                    >
                      <b>G</b>
                    </button>
                    <button
                      disabled={locked}
                      title="Italique"
                      aria-label="Italique"
                      onClick={() => mark("*", "*")}
                    >
                      <i>I</i>
                    </button>
                    <button
                      disabled={locked}
                      title="Réplique"
                      onClick={() => mark("— ")}
                    >
                      —
                    </button>
                    <button
                      disabled={locked}
                      title="Séparation"
                      onClick={() => mark("\n\n⁂\n\n")}
                    >
                      ⁂
                    </button>
                    <div
                      className="nvFont row"
                      role="group"
                      aria-label="Taille d’affichage"
                    >
                      <button
                        aria-label="Réduire le texte"
                        title="Réduire le texte à l’écran"
                        disabled={font <= 14}
                        onClick={() => resize(font - 2)}
                      >
                        A−
                      </button>
                      <button
                        aria-label="Agrandir le texte"
                        title="Agrandir le texte à l’écran"
                        disabled={font >= 30}
                        onClick={() => resize(font + 2)}
                      >
                        A+
                      </button>
                    </div>
                    <span className="fill" />
                    <select
                      aria-label="Avancement"
                      value={p.status}
                      onChange={(e) =>
                        patch(
                          (d) => (d.status = e.target.value as Page["status"]),
                        )
                      }
                    >
                      {progress.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                    <button
                      title="Versions"
                      aria-label="Versions"
                      onClick={() => open("versions")}
                    >
                      <History />
                    </button>
                    <button
                      title="Concentration"
                      aria-label="Concentration"
                      onClick={() => {
                        setBase(seq.reduce((n, q) => n + words(q.text), 0));
                        concentrate(!focus);
                      }}
                    >
                      <Focus />
                      {focus ? " Quitter" : ""}
                    </button>
                  </div>
                  <textarea
                    key={p.id}
                    className="nvProse"
                    style={{ fontSize: font }}
                    aria-label="Texte de la scène"
                    ref={ref}
                    readOnly={locked}
                    spellCheck
                    placeholder="Écrivez votre scène…"
                    value={p.text}
                    onChange={(e) => type(e.target.value)}
                  />
                  <div className="row wrap nvInfo">
                    <small className="fill">
                      {focus && goal > 0 && (
                        <strong>
                          Objectif ·{" "}
                          {Math.max(
                            0,
                            seq.reduce((n, q) => n + words(q.text), 0) - base,
                          )}{" "}
                          / {goal} mots ·{" "}
                        </strong>
                      )}
                      {words(p.text)} mots · {index + 1} / {seq.length}
                      {locked ? " · Lecture seule" : ""}
                    </small>
                    <button
                      disabled={index <= 0}
                      onClick={() => go(seq[index - 1].id)}
                    >
                      Précédente
                    </button>
                    <button
                      disabled={index >= seq.length - 1}
                      onClick={() => go(seq[index + 1].id)}
                    >
                      Suivante
                    </button>
                  </div>
                  {!focus && (
                    <>
                      <div className="row wrap nvActions">
                        <button
                          disabled={locked || p.cast.length < 2}
                          onClick={() => open("stage")}
                        >
                          <Drama />
                          Répéter la scène
                        </button>
                        {m.mode !== "A" && (
                          <button
                            className="primary"
                            title="Préparer une proposition à relire"
                            onClick={() => open("co")}
                          >
                            <Sparkles />
                            {m.mode === "B"
                              ? "Coécrire"
                              : m.pending.length
                                ? "Reprendre · " + m.pending.length
                                : "Premier jet"}
                          </button>
                        )}
                        {m.mode !== "A" && (
                          <button
                            onClick={() => {
                              const el = ref.current;
                              setRange([
                                el?.selectionStart || 0,
                                el?.selectionEnd || 0,
                              ]);
                              open("long");
                            }}
                          >
                            Étoffer
                            {m.studio.jobs.length
                              ? " · " + m.studio.jobs.length
                              : m.studio.edits.length
                                ? " · " + m.studio.edits.length + " à relire"
                                : ""}
                          </button>
                        )}
                        {p.cast.length < 2 && (
                          <small>
                            Ajoutez deux personnages dans les coulisses pour
                            jouer cette scène.
                          </small>
                        )}
                      </div>
                      {p.draft && (
                        <div className="nvLine nvPile">
                          <Text
                            label="Proposition à relire"
                            multi
                            value={p.draft}
                            set={(v) => patch((d) => (d.draft = v), "draft")}
                          />
                          <div className="row wrap">
                            {["Remplacer", "Ajouter à la suite"].map((v, i) => (
                              <button
                                key={v}
                                disabled={locked}
                                onClick={() =>
                                  patch((d) => {
                                    applyText(
                                      d,
                                      i ? joinText(d.text, d.draft) : d.draft,
                                      "Avant coécriture",
                                    );
                                    d.draft = "";
                                  })
                                }
                              >
                                {v}
                              </button>
                            ))}
                            <button
                              onClick={() => patch((d) => (d.draft = ""))}
                            >
                              Refuser
                            </button>
                          </div>
                        </div>
                      )}
                      {p.advice && (
                        <div className="nvLine">
                          <p>{p.advice}</p>
                          <button onClick={() => patch((d) => (d.advice = ""))}>
                            Fermer l’avis
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </section>
            {!focus && side && leaf(p) && (
              <SceneDesk
                key={p.id + "-side"}
                b={b}
                p={p}
                patch={patch}
                keep={keep}
              />
            )}
          </div>
        )}
      </section>
      {modal === "long" && p && (
        <LongWorkshop {...desk} saved={saved} range={range} />
      )}
      {["bible", "reader"].includes(modal) && !!seq.length && (
        <LibraryRoom
          {...desk}
          choose={go}
          reader={modal === "reader"}
          revise={(id) => {
            setRemark(id);
            open("edition");
          }}
        />
      )}
      {modal === "edition" && !!seq.length && (
        <EditionRoom {...desk} saved={saved} initial={remark} go={go} />
      )}
      {modal === "press" && !!seq.length && (
        <PressRoom
          {...desk}
          saved={saved}
          go={go}
          revise={(id) => {
            setRemark(id);
            open("edition");
          }}
        />
      )}
      {modal === "plan" && (
        <Structure m={m} p={p} change={change} go={go} close={close} />
      )}
      {modal === "sources" && (
        <Sources
          initial={source}
          b={b}
          change={change}
          parent={parentOf(m, p, "Scène")}
          go={go}
          close={close}
        />
      )}
      {modal === "read" && <ReadNovel b={b} close={close} />}
      {modal === "report" && p && (
        <Report b={b} p={leaf(p) ? p : seq[0]} go={go} close={close} />
      )}
      {modal === "versions" && p && <Versions {...desk} />}
      {modal === "stage" && p && (
        <Rehearsal b={b} p={p} close={close} keep={keep} />
      )}
      {modal === "co" && p && <Workshop {...desk} choose={go} saved={saved} />}
    </>
  );
}
