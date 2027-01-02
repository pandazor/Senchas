import { nativeExport } from "./desktop";
import { useState, useRef } from "react";
import { createPortal } from "react-dom";
import { Text, Combo, Photo } from "./ui";
import { pairs } from "./WritingRoom";
import { views, promos, metaLabels, type Snapshot } from "./pressModel";
import { uid, titleOf } from "./continuity";
import type { PressProps } from "./PressRoom";
import { sequence, words } from "./manuscriptCore";
import { stamp } from "./narrativeMemory";
import { styled } from "./publication";
import {
  freeze,
  prepareVolume,
  bundle,
  fileOf,
  formats,
  extension,
  preflight,
  compare,
  type Volume,
} from "./printBook";
import { addRemark } from "./edition";
import { download } from "./storage";
import { ArrowDown, ArrowUp, Bookmark, Download } from "lucide-react";

function save(name: string, content: Uint8Array | string, ext: string) {
  const a = document.createElement("a");
  a.download = name.replace(/[^\p{L}\d_. -]/gu, "_") + "." + ext;
  if (nativeExport(a.download, content)) return;
  a.href = URL.createObjectURL(
    new Blob(
      [typeof content === "string" ? content : new Uint8Array(content)],
      {
        type:
          ext === "epub" ? "application/epub+zip" : "application/octet-stream",
      },
    ),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function prose(text: string) {
  return styled(text).map(({ mark, text }, i) =>
    mark === 1 ? (
      <em key={i}>{text}</em>
    ) : mark === 2 ? (
      <strong key={i}>{text}</strong>
    ) : (
      text
    ),
  );
}
export function Proof({ desk }: { desk: PressProps }) {
  const { m, page, pick, options, change, revise } = desk,
    [mode, view] = useState(1),
    [quote, select] = useState(""),
    [body, write] = useState(""),
    [full, focus] = useState(false);
  const article = useRef<HTMLElement>(null),
    seq = sequence(m),
    index = seq.indexOf(page);
  const notes = m.press.notes,
    note = (bookmark: boolean) => {
      change((d) =>
        d.press.notes.unshift({
          id: uid(),
          page: page.id,
          mark: stamp(page),
          text: body,
          quote,
          bookmark,
        }),
      );
      select("");
      write("");
    };
  const move = (id: string) => {
    pick(id);
    select("");
    write("");
    article.current?.scrollTo(0, 0);
  };
  const controls = (
    <div className="row wrap">
      <div className="fill">
        <Combo
          label="Passage à relire"
          options={options}
          value={page.id}
          set={move}
        />
      </div>
      <Combo
        label="Présentation"
        value={views[mode]}
        options={pairs(views)}
        set={(v) => view(views.findIndex((a) => a === v))}
      />
      <button onClick={() => focus(!full)}>
        {full ? "Quitter la lecture" : "Lecture seule"}
      </button>
    </div>
  );
  return (
    <div className={"nvPile " + (full ? "prFull" : "")}>
      {controls}
      <article
        ref={article}
        className={"prProof prView" + mode}
        onMouseUp={() => {
          const s = window.getSelection();
          if (
            s &&
            s.toString() &&
            article.current?.contains(s.anchorNode) &&
            article.current.contains(s.focusNode)
          )
            select(s.toString());
        }}
      >
        <h2>{titleOf(m, page.id).split(" / ").slice(-2, -1)[0]}</h2>
        {page.text
          .split("\n")
          .filter((t) => t.trim())
          .map((line, i) => (
            <p key={i}>{prose(line)}</p>
          ))}
      </article>
      <div className="row wrap">
        <button disabled={!index} onClick={() => move(seq[index - 1].id)}>
          Précédent
        </button>
        <small className="fill">
          {index + 1} / {seq.length} · {words(page.text)} mots
        </small>
        <button onClick={() => note(true)}>
          <Bookmark /> Signet
        </button>
        <button
          disabled={index === seq.length - 1}
          onClick={() => move(seq[index + 1].id)}
        >
          Suivant
        </button>
      </div>
      {!full && (
        <>
          {quote && <blockquote>{quote}</blockquote>}
          <Text
            label="Annotation privée"
            placeholder="Sélectionnez un passage dans le texte, puis notez votre remarque."
            value={body}
            set={write}
          />
          <div className="row wrap">
            <button disabled={!body.trim()} onClick={() => note(false)}>
              Consigner l’annotation
            </button>
            <button onClick={() => desk.go(page.id)}>
              Corriger dans le manuscrit
            </button>
            {m.press.mode !== "A" && (
              <button
                disabled={!!m.press.queue.length}
                onClick={() => desk.schedule("Lecture")}
              >
                Préparer la lecture intégrale
              </button>
            )}
          </div>
          <h3>Signets et annotations · {notes.length}</h3>
          {notes.map((n) => {
            const p = seq.find((q) => q.id === n.page),
              ok = p && stamp(p) === n.mark;
            return (
              <div className="prEvidence" key={n.id}>
                <button disabled={!p} onClick={() => move(n.page)}>
                  {n.bookmark ? "Signet · " : ""}
                  {titleOf(m, n.page)}
                </button>
                {!ok && <small> · Passage modifié ou retiré</small>}
                <p>{n.quote}</p>
                {n.text}
                <div className="row wrap">
                  {n.text && ok && (
                    <button
                      onClick={() => {
                        let id = "";
                        change((d) => {
                          id = addRemark(
                            d,
                            n.page,
                            n.text + (n.quote ? "\n" + n.quote : ""),
                            "Épreuve",
                          ).id;
                        });
                        revise(id);
                      }}
                    >
                      Demander une correction
                    </button>
                  )}
                  <button
                    onClick={() =>
                      change((d) => {
                        d.press.notes = d.press.notes.filter(
                          (q) => q.id !== n.id,
                        );
                      })
                    }
                  >
                    Retirer
                  </button>
                </div>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
export function Layout({ desk }: { desk: PressProps }) {
  const { m, change } = desk,
    x = m.press;
  return (
    <>
      <h3>Informations éditoriales</h3>
      <div className="prPair">
        {(Object.keys(metaLabels) as (keyof typeof metaLabels)[]).map((k) => (
          <Text
            key={k}
            label={metaLabels[k]}
            value={x.meta[k]}
            set={(v) =>
              change((d) => {
                d.press.meta[k] = v;
              }, "meta" + k)
            }
          />
        ))}
      </div>
      <h3>Ordre du livre</h3>
      <small>
        Activez les rubriques à inclure. Les chapitres suivent l’ordre du plan.
        Les prologues et épilogues sont regroupés aux emplacements choisis.
        Illustrations intégrées en EPUB, HTML et impression.
      </small>
      <div className="prLayout">
        {x.layout.map((item, i) => {
          const swap = (n: number) =>
            change((d) => {
              const a = d.press.layout;
              a.splice(n, 0, ...a.splice(i, 1));
            });
          return (
            <div key={item.name}>
              <div className="row wrap">
                <label className="fill">
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    onChange={() =>
                      change((d) => {
                        d.press.layout[i].enabled = !item.enabled;
                      })
                    }
                  />{" "}
                  {item.name}
                </label>
                <button
                  aria-label={"Monter " + item.name}
                  disabled={!i}
                  onClick={() => swap(i - 1)}
                >
                  <ArrowUp />
                </button>
                <button
                  aria-label={"Descendre " + item.name}
                  disabled={i === x.layout.length - 1}
                  onClick={() => swap(i + 1)}
                >
                  <ArrowDown />
                </button>
              </div>
              {item.enabled &&
                ["Couverture", "Carte", "Arbre généalogique"].includes(
                  item.name,
                ) && (
                  <Photo
                    value={item.image}
                    set={(image) =>
                      change((d) => {
                        d.press.layout[i].image = image;
                      })
                    }
                  />
                )}
              {item.enabled &&
                ![
                  "Couverture",
                  "Page de titre",
                  "Sommaire",
                  "Prologue",
                  "Chapitres",
                  "Épilogue",
                ].includes(item.name) && (
                  <Text
                    label={item.name + " · texte public"}
                    multi
                    value={item.text}
                    set={(v) =>
                      change((d) => {
                        d.press.layout[i].text = v;
                      }, "insert" + i)
                    }
                  />
                )}
            </div>
          );
        })}
      </div>
      <h3>Présentation et promotion</h3>
      <small>
        Conservées à part. Seuls les documents que vous téléchargez ici sont
        diffusables séparément. Le synopsis peut dévoiler la fin.
      </small>
      <Text
        multi
        label="Éléments biographiques à fournir au modèle pour la biographie"
        value={x.bio}
        set={(v) =>
          change((d) => {
            d.press.bio = v;
          }, "bio")
        }
      />
      {promos.map((name) => {
        const doc = x.promo.find((q) => q.name === name);
        return (
          <details key={name}>
            <summary>
              {name}
              {doc?.text ? " · enregistré" : ""}
            </summary>
            <Text
              label={name + " · brouillon"}
              multi
              value={doc?.text || ""}
              set={(text) =>
                change((d) => {
                  const old = d.press.promo.find((r) => r.name === name);
                  if (old) old.text = text;
                  else d.press.promo.push({ name, text });
                }, name)
              }
            />
            <div className="row wrap">
              {x.mode !== "A" && (
                <button
                  disabled={
                    !!x.queue.length || (name === "Biographie" && !x.bio.trim())
                  }
                  onClick={() => desk.schedule(name)}
                >
                  Préparer une proposition
                </button>
              )}
              <button
                disabled={!doc?.text}
                onClick={() => save(name, doc!.text, "txt")}
              >
                Télécharger le texte
              </button>
            </div>
          </details>
        );
      })}
    </>
  );
}
function Paper({ volume }: { volume: Volume }) {
  return (
    <>
      {volume.blocks.map((r, i) => {
        const Tag =
          r.level === 1
            ? "h1"
            : r.level === 2
              ? "h2"
              : r.level === 3
                ? "h3"
                : r.level === 4
                  ? "h4"
                  : "p";
        return (
          <Tag key={i}>
            {r.image ? (
              <img
                alt={r.text}
                style={{ maxWidth: "100%", maxHeight: "86vh" }}
                src={r.image}
              />
            ) : (
              prose(r.text)
            )}
          </Tag>
        );
      })}
    </>
  );
}
export function Publish({
  desk,
  unresolved,
}: {
  desk: PressProps;
  unresolved: number;
}) {
  const { m, b, change, saved } = desk,
    x = m.press,
    [only, filter] = useState(false),
    [selected, select] = useState(""),
    [tome, pick] = useState(""),
    [confirmed, confirm] = useState(false),
    [error, warn] = useState(""),
    [other, against] = useState("");
  const live = freeze(m, only),
    snap = x.editions.find((s) => s.id === selected),
    s = snap || live;
  const volume = prepareVolume(s, tome),
    warnings = preflight(m);
  const editionNames: [string, string][] = x.editions.map((e, i) => [
    e.id,
    x.editions.length -
      i +
      " · " +
      (e.meta.edition || e.meta.title || "Édition") +
      " · " +
      new Date(e.time).toLocaleString("fr"),
  ]);
  const selectEdition = (id: string) => {
    select(id);
    pick("");
    confirm(false);
    against("");
    warn("");
  };
  const compareTo = x.editions.find((d) => d.id === other) || live;
  const changes = snap ? compare(snap, compareTo) : [];
  function write(format: string) {
    try {
      const all = format === "ZIP";
      save(
        all ? s.meta.title || "Roman" : volume.title,
        all ? bundle(s) : fileOf(volume, format),
        extension(format),
      );
      warn("");
    } catch {
      warn(
        "Export impossible. Vérifiez les illustrations et la taille de l’édition.",
      );
    }
  }
  function record() {
    const item: Snapshot = live;
    change((d) => {
      d.press.editions.unshift(item);
    });
    selectEdition(item.id);
  }
  return (
    <>
      <div className="prPair">
        <Combo
          label="Édition à publier"
          value={selected}
          blank="Travail en cours"
          options={editionNames}
          set={selectEdition}
        />
        <Combo
          label="Contenu du fichier"
          value={tome}
          options={s.sections
            .filter((p) => p.kind === "Tome")
            .map((p) => [p.id, p.title])}
          blank="Intégrale"
          set={pick}
        />
      </div>
      {snap ? (
        <div className="prEvidence">
          <h3>Édition figée · {s.meta.title}</h3>
          <p>
            Le texte, les images et la composition sont conservés avec cette
            édition. Vos modifications se poursuivent dans le travail en cours.
          </p>
          <Combo
            label="Comparer avec"
            value={other}
            options={editionNames.filter(([id]) => id !== selected)}
            blank="Travail en cours"
            set={against}
          />
          <details>
            <summary>{changes.length} différence(s)</summary>
            {changes.map((c, i) => (
              <p key={i}>{c}</p>
            ))}
          </details>
        </div>
      ) : (
        <div className="prEvidence nvPile">
          <h3>Avant de figer l’intégrale</h3>
          <label>
            <input
              type="checkbox"
              checked={only}
              onChange={() => {
                filter(!only);
                confirm(false);
                pick("");
              }}
            />{" "}
            Scènes validées uniquement
          </label>
          <small>
            {sequence(m).length} scènes dans le manuscrit ·{" "}
            {s.sections.filter((q) => q.text).length} retenues avant composition
          </small>
          {unresolved > 0 && (
            <strong className="nvWarning">
              {unresolved} alerte(s) de cohérence à examiner
            </strong>
          )}
          {warnings.map((text) => (
            <div key={text}>{text}</div>
          ))}
          <label>
            <input
              type="checkbox"
              checked={confirmed}
              onChange={() => confirm(!confirmed)}
            />{" "}
            J’ai vérifié le contenu et les alertes pour cette édition.
          </label>
          <button
            disabled={!saved || !confirmed || !prepareVolume(s).hasText}
            onClick={record}
          >
            Figer une nouvelle édition
          </button>
        </div>
      )}
      <h3>
        {volume.title} ·{" "}
        {volume.blocks
          .reduce((n, r) => n + words(r.text), 0)
          .toLocaleString("fr")}{" "}
        mots
      </h3>
      <small>
        Les exports publics reprennent la composition visible, sans notes
        privées ni variantes. Vérifiez les secrets recopiés dans la prose. Le
        ZIP contient toujours l’intégrale, chaque tome et la notice. PDF par
        impression du navigateur, sans en-têtes.
      </small>
      <fieldset className="row wrap" disabled={!volume.hasText}>
        {formats.map((fmt) => (
          <button
            key={fmt}
            className={fmt === "EPUB" ? "primary" : ""}
            onClick={() => write(fmt)}
          >
            <Download />
            {fmt}
          </button>
        ))}
        <button onClick={() => window.print()}>Imprimer l’épreuve PDF</button>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      {!volume.hasText ? (
        <p>Aucun texte sélectionné.</p>
      ) : (
        <article className="nvPaper">
          <Paper volume={volume} />
        </article>
      )}
      <details>
        <summary>Sauvegarde privée du projet</summary>
        <p>
          Ce JSON inclut l’ensemble du travail, des secrets et des versions. Il
          est destiné à la reprise dans Sillage.
        </p>
        <button onClick={() => download(b.title, b)}>
          Sauvegarder le projet privé
        </button>
      </details>
      {volume.hasText &&
        createPortal(
          <div className="nvPrint prPrint">
            <Paper volume={volume} />
          </div>,
          document.body,
        )}
    </>
  );
}
