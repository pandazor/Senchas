import { nativeExport } from "./desktop";
import { useState } from "react";
import { createPortal } from "react-dom";
import { downloadText } from "./storage";
import { blocks, docx, publication, styled } from "./publication";
import {
  checks,
  lines,
  readerFacts,
  sequence,
  words,
  earlier,
} from "./manuscriptCore";
import { type Page, type Manuscript, leaf } from "./manuscriptModel";
import { Combo, Modal } from "./ui";
import type { Book } from "./model";
import type { Desk } from "./WritingRoom";

function saveWord(m: Manuscript, title: string) {
  const a = document.createElement("a");
  a.download = title.replace(/[^\p{L}0-9_. -]/gu, "_") + ".docx";
  const bytes = docx(m, title);
  if (nativeExport(a.download, bytes)) return;
  a.href = URL.createObjectURL(
    new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
export function ReadNovel({ b, close }: { b: Book; close: () => void }) {
  const [only, filter] = useState(false),
    [tome, pick] = useState("");
  const children = new Set([tome]);
  for (let i = 0; i < 3; i++)
    for (const p of b.manuscript.pages)
      if (children.has(p.parent)) children.add(p.id);
  const m = {
    ...b.manuscript,
    pages: b.manuscript.pages.filter(
      (p) =>
        (!tome || children.has(p.id)) &&
        (!only || !leaf(p) || p.status === "Validée"),
    ),
  };
  const title = b.title || "Manuscrit",
    content = blocks(m, title);
  const text = content.map(({ level, text }, i) => {
    const Tag =
      level === 1
        ? "h1"
        : level === 2
          ? "h2"
          : level === 3
            ? "h3"
            : level
              ? "h4"
              : "p";
    return (
      <Tag key={i}>
        {styled(text).map(({ mark, text }, j) =>
          mark === 1 ? (
            <em key={j}>{text}</em>
          ) : mark === 2 ? (
            <strong key={j}>{text}</strong>
          ) : (
            text
          ),
        )}
      </Tag>
    );
  });
  return (
    <Modal title="Lecture et publication" close={close}>
      <div className="nvPile nvReader">
        <div className="row wrap">
          <Combo
            label="Publier"
            value={tome}
            set={pick}
            options={b.manuscript.pages
              .filter((x) => x.kind === "Tome")
              .map((x) => [x.id, x.title])}
            blank="Roman complet"
          />
          <label>
            <input
              type="checkbox"
              checked={only}
              onChange={(e) => filter(e.target.checked)}
            />
            Scènes validées uniquement
          </label>
        </div>
        <small>
          Uniquement la prose et les titres de structure. Pour obtenir un PDF,
          choisissez « Enregistrer au format PDF » sans en-têtes dans la fenêtre
          d’impression.
        </small>
        <fieldset className="row wrap" disabled={content.length < 2}>
          <button
            onClick={() => downloadText(title, publication(m, title), "md")}
          >
            Markdown
          </button>
          <button onClick={() => saveWord(m, title)}>Word (.docx)</button>
          <button onClick={() => window.print()}>PDF · Imprimer</button>
        </fieldset>
        {content.length < 2 ? (
          <p>Aucun passage à publier.</p>
        ) : (
          <article className="nvPaper">{text}</article>
        )}
        {createPortal(
          <article className="nvPaper nvPrint">{text}</article>,
          document.body,
        )}
      </div>
    </Modal>
  );
}
export function Versions({ p, patch, close }: Desk) {
  const [at, set] = useState(p.versions.length - 1);
  const selected = p.versions[at];
  return (
    <Modal title="Versions de la scène" close={close}>
      <div className="nvPile">
        <button
          onClick={() => {
            patch((d) =>
              d.versions.push({
                time: Date.now(),
                label: "Enregistrement manuel",
                text: d.text,
              }),
            );
            set(p.versions.length);
          }}
        >
          Garder cette version
        </button>
        {selected ? (
          <>
            <Combo
              label="Version à comparer"
              value={String(at)}
              set={(v) => set(+v)}
              options={p.versions.map((x, i) => [
                String(i),
                i +
                  1 +
                  " · " +
                  x.label +
                  " · " +
                  new Date(x.time).toLocaleString("fr-FR"),
              ])}
            />
            <div className="nvCompare">
              <label>
                Archive · {words(selected.text)} mots
                <textarea readOnly rows={12} value={selected.text} />
              </label>
              <label>
                Actuel · {words(p.text)} mots
                <textarea readOnly rows={12} value={p.text} />
              </label>
            </div>
            <button
              disabled={p.status === "Validée" || selected.text === p.text}
              onClick={() => {
                patch((d) => {
                  d.versions.push({
                    time: Date.now(),
                    label: "Avant restauration",
                    text: d.text,
                  });
                  d.text = selected.text;
                  d.status = "En rédaction";
                  d.summary = "";
                });
                close();
              }}
            >
              Restaurer cette version
            </button>
          </>
        ) : (
          <small>Les remplacements gardent une copie de votre texte ici.</small>
        )}
      </div>
    </Modal>
  );
}
export function Report({
  b,
  p,
  go,
  close,
}: {
  b: Book;
  p: Page;
  go: (k: string) => void;
  close: () => void;
}) {
  const seq = sequence(b.manuscript),
    all = seq.flatMap((x) => lines(x.text));
  const n = words(all.join(" ")),
    speech = words(all.filter((s) => s.startsWith("—")).join(" "));
  const known = readerFacts(b.manuscript, p);
  const activity = new Map<string, number>();
  const warnings = seq
    .map((x, i) => {
      for (const r of x.cast) activity.set(r.name, i);
      for (const thread of lines(x.threads)) activity.set("Fil · " + thread, i);
      return { x, list: checks(b, x) };
    })
    .filter((x) => x.list.length);
  const forgotten = [...activity].filter(([, i]) => seq.length - 1 - i >= 5);
  const before = earlier(b.manuscript, p);
  return (
    <Modal title="Carnet de lecture" close={close}>
      <div className="nvPile">
        <h3>
          {n.toLocaleString("fr")} mots · {Math.ceil(n / 220)} min ·{" "}
          {n ? Math.round((speech * 100) / n) : 0} % de dialogue
        </h3>
        <small>
          Estimation à 220 mots par minute. Les paragraphes au tiret cadratin
          comptent comme dialogue.
        </small>
        <h3>Avant « {p.title} »</h3>
        <p>{known.join(" · ") || "Aucune révélation indiquée."}</p>
        <small>
          {before.length} passages précédents ·{" "}
          {before.filter((x) => !x.text).length} à rédiger. La mémoire suit les
          indices déclarés, y compris au stade du plan.
        </small>
        <h3>À vérifier · {warnings.length} scènes</h3>
        <small>
          Présences, prérequis, expressions exactes et souvenirs repris mot pour
          mot. Un retour en arrière est autorisé.
        </small>
        {warnings.map(({ x, list }) => (
          <button
            key={x.id}
            onClick={() => {
              go(x.id);
              close();
            }}
          >
            {x.title} · {list.join(" / ")}
          </button>
        ))}
        <h3>Sans nouvelle depuis au moins cinq scènes</h3>
        {forgotten.map(([name, i]) => (
          <button
            key={name}
            onClick={() => {
              go(seq[i].id);
              close();
            }}
          >
            {name} · {seq.length - i - 1} scènes
          </button>
        ))}
      </div>
    </Modal>
  );
}
