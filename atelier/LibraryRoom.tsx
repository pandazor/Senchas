import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  CheckCircle2,
  Clock3,
} from "lucide-react";
import { useState } from "react";
import { addRemark } from "./edition";
import { Modal, Text, Combo } from "./ui";
import { ancestors, sequence, words } from "./manuscriptCore";
import type { Page, Manuscript } from "./manuscriptModel";
import { categories, states, type Entry } from "./literaryModel";
import {
  offlineReport,
  readerRequest,
  extractionRequest,
  recordReport,
  reportsFor,
  extractEntries,
  memorize,
  sourceStamp,
  stamp,
  warnings,
  workingCopy,
  recall,
} from "./literature";
import { type Desk, pairs, useRequest, Preview } from "./WritingRoom";
import { ModelButton } from "./WorldAI";
import "./literary.css";

export function caption(m: Manuscript, p: Page) {
  return [...ancestors(m, p), p].map((x) => x.title).join("  /  ");
}
export function LibraryRoom({
  b,
  p,
  change,
  close,
  reader,
  revise,
  choose,
}: Desk & {
  revise: (id: string) => void;
  reader: boolean;
  choose: (id: string) => void;
}) {
  const m = b.manuscript,
    s = m.studio,
    seq = sequence(m);
  const [tab, view] = useState(reader ? "Lecteur virtuel" : "Bible"),
    [active, pick] = useState(""),
    [query, filter] = useState(""),
    [order, sort] = useState(false),
    [working, proof] = useState(false);
  const { cfg, request, busy, cancel, issue, warn } = useRequest(
    undefined,
    "lecture",
  );
  const lens = working ? workingCopy(m) : m;
  const ul = sequence(lens);
  const ends = ul.filter(
    (q, i) =>
      !q.parent ||
      ul[i + 1]?.parent !== q.parent ||
      (reader && s.reports.some((r) => r.page === q.id)),
  );
  const end =
    ends.find((q) => q.id === active) ||
    [...ends]
      .reverse()
      .find((q) => (q.parent === p.parent && p.parent) || q.id === p.id) ||
    ends.find((q) => ancestors(m, q).some((a) => a.id === p.id)) ||
    ends[0];
  const selected = seq.find((q) => q.id === p.id) || end;
  const chapters = ends.map((q, i): [string, string] => [
    q.id,
    i +
      1 +
      " · " +
      (q.parent
        ? ancestors(m, q)
            .map((a) => a.title)
            .join(" / ") +
          (ul[ul.indexOf(q) + 1]?.parent === q.parent
            ? " · arrêt sur " + q.title
            : "")
        : q.title),
  ]);
  const scenes = seq.map((q, i): [string, string] => [
    q.id,
    i + 1 + " · " + caption(m, q),
  ]);
  const at = (k: string) => seq.findIndex((q) => q.id === k);
  const reports = reportsFor(lens);
  const report = reports.find((r) => r.page === end.id);
  const position = ends.indexOf(end);
  const known = chapters.flatMap(([id, label]) => {
    const item = reports.find((r) => r.page === id);
    return item ? [{ id, label, stale: item.stale }] : [];
  });
  const firstInChapter =
    (end.parent && ul.find((q) => q.parent === end.parent)) || end;
  const [chosen, setEntry] = useState("");
  const alerts = s.entries.filter((e) => warnings(m, e, seq).length > 0);
  const entries = s.entries
    .filter((e) =>
      [e.title, e.detail, e.status, e.category]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
    )
    .filter(
      (e) =>
        tab === "Bible" ||
        tab === "Continuité" ||
        e.payoff ||
        ["Mystère", "Promesse", "Question ouverte", "Indice"].includes(
          e.category,
        ),
    );
  if (tab !== "Bible")
    entries.sort((a, b) =>
      order
        ? (seq[at(a.source)]?.at ?? Infinity) -
          (seq[at(b.source)]?.at ?? Infinity)
        : at(a.source) - at(b.source),
    );
  const e = entries.find((x) => x.id === chosen) || entries[0];
  const src = e && seq[at(e.source)];
  const update = (patch: Partial<Entry>) =>
    change(
      (d) =>
        Object.assign(
          d.studio.entries.find((x) => x.id === e.id)!,
          patch,
        ),
      e.id + Object.keys(patch)[0],
    );
  const read = tab === "Lecteur virtuel";
  const payload = read
    ? readerRequest(lens, end, cfg.model)
    : extractionRequest(m, end, cfg.model);
  const write = (text: string, model: string) => {
    if (read)
      change((d) =>
        recordReport(working ? workingCopy(d) : d, end, text, model),
      );
    else {
      const target = seq[at(end.id)];
      try {
        const copy = { ...m, studio: { ...s, entries: [] } };
        const list = extractEntries(copy, target, text);
        if (!list.length) {
          warn("Aucun élément relevé.");
          return;
        }
        change((d) => d.studio.entries.unshift(...list));
        filter("");
        setEntry(list[0].id);
        view("Bible");
      } catch {
        warn(
          "Liste illisible. Aucun fait ajouté. Réessayez ou ajoutez le fait à la main.",
        );
      }
    }
  };
  const jump = (id: string) => {
    choose(id);
    close();
  };
  return (
    <Modal title={reader ? "Lecteur virtuel" : "Bible du roman"} close={close}>
      <div className={"lit nvPile" + (read ? " readingRoom" : "")}>
        {!reader && (
          <div
            className="row wrap"
            role="group"
            aria-label="Rubriques de la bible"
          >
            {[
              "Bible",
              "Continuité",
              "Fils",
              "Mémoire",
              "Relever les faits",
            ].map((t) => (
              <button
                key={t}
                disabled={busy}
                aria-pressed={tab === t}
                onClick={() => {
                  view(t);
                  warn("");
                }}
              >
                {t}
                {t === "Continuité" && alerts.length
                  ? " · " + alerts.length
                  : ""}
              </button>
            ))}
          </div>
        )}
        {read || tab === "Relever les faits" ? (
          <>
            {!read && (
              <p>
                Le modèle relève des pistes dans la prose du chapitre. Chaque
                proposition reste privée jusqu’à votre décision. La simulation
                et le Lore sont inchangés.
              </p>
            )}
            {read && (
              <div className="readingNav">
                <div className="row wrap">
                  <h3 className="fill">Carnet de lecture</h3>
                  <small>
                    {known.length} / {chapters.length}
                  </small>
                </div>
                <p>
                  Le lecteur découvre les pages dans l’ordre du roman, sans
                  accès à vos secrets d’auteur.
                </p>
                <div className="readingList">
                  {known.map(({ id, label, stale }) => (
                    <button
                      key={id}
                      disabled={busy}
                      aria-pressed={end.id === id}
                      onClick={() => pick(id)}
                    >
                      <span>{label}</span>
                      <small className={stale ? "nvWarning" : ""}>
                        {stale ? (
                          <>
                            <Clock3 />À relire
                          </>
                        ) : (
                          <>
                            <CheckCircle2 />
                            Lu
                          </>
                        )}
                      </small>
                    </button>
                  ))}
                  {!known.length && (
                    <small>Vos premières lectures apparaîtront ici.</small>
                  )}
                </div>
              </div>
            )}
            <div className="nvPile readingMain">
              <fieldset disabled={busy} className="nvPile">
                <Combo
                  label={
                    read
                      ? "Lire jusqu’à la fin du chapitre"
                      : "Chapitre à examiner"
                  }
                  value={end.id}
                  set={pick}
                  options={chapters}
                />
                {read && (
                  <div className="row wrap readingMove">
                    <button
                      aria-label="Chapitre précédent"
                      title="Chapitre précédent"
                      disabled={position <= 0}
                      onClick={() => pick(ends[position - 1].id)}
                    >
                      <ArrowLeft />
                    </button>
                    <small>
                      {position + 1} / {ends.length}
                    </small>
                    <button
                      aria-label="Chapitre suivant"
                      title="Chapitre suivant"
                      disabled={position === ends.length - 1}
                      onClick={() => pick(ends[position + 1].id)}
                    >
                      <ArrowRight />
                    </button>
                    <button
                      className="subtle"
                      aria-label="Ouvrir le chapitre dans le manuscrit"
                      onClick={() => jump(firstInChapter.id)}
                    >
                      <BookOpenText /> Ouvrir dans le manuscrit
                    </button>
                  </div>
                )}
                {read && s.edits.length > 0 && (
                  <label>
                    <input
                      type="checkbox"
                      checked={working}
                      onChange={() => proof(!working)}
                    />{" "}
                    Inclure les variantes en attente sans alerte
                  </label>
                )}
                {read ? (
                  <details className="readingSource">
                    <summary>Extraits lus et confidentialité</summary>
                    <p>
                      La lecture s’arrête à « {end.title} ». L’envoi comprend la
                      fin du texte à lire (12 000 caractères au plus), un
                      extrait du début si nécessaire et jusqu’à trois
                      impressions précédentes encore valides. Si vous modifiez
                      les pages précédentes, vérifiez les avis à relire.
                    </p>
                  </details>
                ) : (
                  <small>
                    Fin sur « {end.title} » · {words(end.text)} mots dans la
                    dernière scène
                  </small>
                )}
                <div className="row wrap">
                  <ModelButton />
                  {cfg.model && (
                    <button
                      className="primary"
                      onClick={() =>
                        void request(payload, (t) => write(t, cfg.model))
                      }
                    >
                      {read
                        ? "Interroger le lecteur"
                        : "Extraire les propositions"}
                    </button>
                  )}
                  {read && !report && (
                    <button
                      onClick={() =>
                        write(offlineReport(lens, end), "Repères hors ligne")
                      }
                    >
                      Relever les passages hors ligne
                    </button>
                  )}
                </div>
                {cfg.model && <Preview payload={payload} />}
              </fieldset>
              {busy && <button onClick={cancel}>Interrompre la lecture</button>}
              {issue && <p role="alert">{issue}</p>}
              {read && (
                <>
                  {report ? (
                    <article className="nvLine nvPile">
                      <div className="reportTitle">
                        <strong className={report.stale ? "nvWarning" : ""}>
                          {report.stale
                            ? "Lecture périmée · version différente"
                            : "Impressions de lecture"}
                        </strong>
                        <small>{report.model}</small>
                      </div>
                      {report.stale && (
                        <p>
                          Cette impression concerne une autre version du texte.
                          Relancez une lecture pour la mettre à jour.
                        </p>
                      )}
                      <div className="litReport">
                        {report.text.split("\n").map((line, i) =>
                          /^\*\*.+\*\*$/.test(line) ? (
                            <h3 key={i}>{line.slice(2, -2)}</h3>
                          ) : (
                            line && (
                              <div key={i}>
                                <p>{line}</p>
                                {!working && !report.stale && (
                                  <button
                                    className="subtle"
                                    disabled={busy}
                                    aria-label={
                                      "Créer une fiche de révision · " + (i + 1)
                                    }
                                    onClick={() => {
                                      const target =
                                        ul[ul.indexOf(end) + 1]?.parent !==
                                          end.parent &&
                                        m.pages.some(
                                          (x) =>
                                            x.id === end.parent &&
                                            x.kind === "Chapitre",
                                        )
                                          ? end.parent
                                          : end.id;
                                      let id = "";
                                      change((d) => {
                                        id = addRemark(
                                          d,
                                          target,
                                          line,
                                          report.model,
                                        ).id;
                                      });
                                      revise(id);
                                    }}
                                  >
                                    + Fiche de révision
                                  </button>
                                )}
                              </div>
                            )
                          ),
                        )}
                      </div>
                    </article>
                  ) : (
                    <p>
                      Aucune lecture pour ce chapitre. Les repères hors ligne
                      citent le texte. Connectez un modèle pour formuler des
                      théories.
                    </p>
                  )}
                </>
              )}
            </div>
          </>
        ) : tab === "Mémoire" ? (
          <>
            <Text
              label="Fil directeur du roman"
              multi
              value={s.synopsis}
              set={(v) => change((d) => (d.studio.synopsis = v), "synopsis")}
            />
            <label>
              <input
                type="checkbox"
                checked={s.shareSynopsis}
                onChange={() =>
                  change((d) => (d.studio.shareSynopsis = !s.shareSynopsis))
                }
              />{" "}
              Partager ce texte à toutes les dates avec les assistants
              d’écriture. Évitez les révélations.
            </label>
            <h3>{selected.title}</h3>
            <p>
              Les extraits du tome, des chapitres et des scènes précédentes
              respectent la date de la scène. Les profils individuels
              proviennent des fiches et des souvenirs partageables.
            </p>
            {Object.entries(recall(m, selected)).map(([k, value]) => (
              <details key={k}>
                <summary>{k}</summary>
                <pre className="nvPrompt">
                  {JSON.stringify(value, null, 2) || "Privé"}
                </pre>
              </details>
            ))}
            <div className="row wrap">
              {selected.cast.map((r) => (
                <span key={r.who} className="nvGold">
                  {r.name} · {r.emotion}
                </span>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="row wrap">
              <input
                className="fill"
                aria-label="Filtrer la bible"
                placeholder="Sujet, type ou état…"
                value={query}
                onChange={(ev) => filter(ev.target.value)}
              />
              {tab === "Bible" ? (
                <button
                  className="primary"
                  onClick={() => {
                    change((d) => {
                      const item = memorize(d, selected, "Nouvelle note", "");
                      setEntry(item.id);
                    });
                    filter("");
                  }}
                >
                  Ajouter une note
                </button>
              ) : (
                <button aria-pressed={order} onClick={() => sort(!order)}>
                  {order ? "Ordre chronologique" : "Ordre du récit"}
                </button>
              )}
            </div>
            {tab !== "Bible" && (
              <p>
                {tab === "Fils"
                  ? "Suivez chaque annonce jusqu’à sa résolution. Une piste sans résolution après six scènes est signalée."
                  : "Les alertes signalent les sources modifiées et les références absentes. Sélectionnez une ligne pour retrouver les passages concernés."}
              </p>
            )}
            <div className="litGrid">
              <div className="litList">
                {!entries.length && (
                  <p>
                    Aucune note ici. Créez une note dans la bible ou relevez les
                    faits d’un chapitre.
                  </p>
                )}
                {entries.map((item) => (
                  <button
                    key={item.id}
                    aria-pressed={e.id === item.id}
                    onClick={() => setEntry(item.id)}
                  >
                    <small>
                      {item.category} · {item.status}
                    </small>
                    <strong>{item.title || "Sans titre"}</strong>
                    {tab !== "Bible" && (
                      <small>
                        {order && seq[at(item.source)]?.at !== undefined
                          ? b.clock + " " + seq[at(item.source)].at + " · "
                          : ""}
                        {seq[at(item.source)]?.title}{" "}
                        {item.payoff
                          ? "→ " + (seq[at(item.payoff)]?.title || "?")
                          : ""}
                      </small>
                    )}
                    {warnings(m, item, seq).length > 0 && (
                      <span>À vérifier</span>
                    )}
                  </button>
                ))}
              </div>
              {e && (
                <article className="nvPile">
                  <Text
                    label="Sujet"
                    value={e.title}
                    set={(title) => update({ title })}
                  />
                  <div className="litPair">
                    <Combo
                      label="Catégorie"
                      value={e.category}
                      options={pairs(categories)}
                      set={(category) =>
                        update({ category: category as Entry["category"] })
                      }
                    />
                    <Combo
                      label="Statut du récit"
                      value={e.status}
                      options={pairs(states)}
                      set={(status) =>
                        update({
                          status: status as Entry["status"],
                          shared: false,
                        })
                      }
                    />
                  </div>
                  <Text
                    label="Ce que l’on retient"
                    value={e.detail}
                    set={(detail) => update({ detail })}
                    multi
                  />
                  <Combo
                    label="Scène source"
                    value={e.source}
                    blank={src ? undefined : "Source manquante"}
                    options={scenes}
                    set={(source) =>
                      source &&
                      update({
                        source,
                        chapter: false,
                        stamp: stamp(seq[at(source)]),
                        shared: false,
                      })
                    }
                  />
                  <Combo
                    label="Résolution ou rappel"
                    value={e.payoff}
                    blank="À définir"
                    options={scenes}
                    set={(payoff) => update({ payoff })}
                  />
                  {warnings(m, e, seq).map((w) => (
                    <span role="alert" key={w}>
                      {w}
                    </span>
                  ))}
                  {src && (
                    <details>
                      <summary>
                        Relire {e.chapter ? "le chapitre source" : "la source"}
                      </summary>
                      <p className="litProse">
                        {e.chapter && src.parent
                          ? seq
                              .filter((x) => x.parent === src.parent)
                              .map((x) => x.text)
                              .join("\n\n")
                          : src.text}
                      </p>
                    </details>
                  )}
                  {src && sourceStamp(e, src, seq) !== e.stamp && (
                    <button
                      onClick={() =>
                        update({ stamp: sourceStamp(e, src, seq) })
                      }
                    >
                      J’ai vérifié cette source
                    </button>
                  )}
                  <details>
                    <summary>
                      Qui le sait ? · {e.who.length || "Tout le monde"}
                    </summary>
                    <div className="row wrap">
                      {[
                        ...new Map(
                          seq.flatMap((q) =>
                            q.cast.map((r) => [r.who, r.name] as const),
                          ),
                        ),
                      ].map(([id, name]) => (
                        <label key={id}>
                          <input
                            type="checkbox"
                            checked={e.who.includes(id)}
                            onChange={() =>
                              update({
                                who: e.who.includes(id)
                                  ? e.who.filter((k) => k !== id)
                                  : [...e.who, id],
                              })
                            }
                          />
                          {name}
                        </label>
                      ))}
                    </div>
                  </details>
                  {["Fait établi", "Hypothèse", "Mensonge"].includes(
                    e.status,
                  ) ? (
                    <label>
                      <input
                        type="checkbox"
                        checked={e.shared}
                        onChange={() => update({ shared: !e.shared })}
                      />{" "}
                      Partager pour l’écriture avec ce statut
                    </label>
                  ) : (
                    <small>Note privée · jamais transmise au modèle.</small>
                  )}
                  <details>
                    <summary>Passages à vérifier</summary>
                    {seq
                      .filter(
                        (q, i) =>
                          q.id === e.source ||
                          q.id === e.payoff ||
                          (i > at(e.source) &&
                            (q.cast.some((r) => e.who.includes(r.who)) ||
                              (!!e.title &&
                                (q.threads + " " + q.text)
                                  .toLowerCase()
                                  .includes(e.title.toLowerCase())))),
                      )
                      .map((q) => (
                        <button key={q.id} onClick={() => jump(q.id)}>
                          {caption(m, q)}
                        </button>
                      ))}
                  </details>
                  <button
                    onClick={() =>
                      change(
                        (d) =>
                          (d.studio.entries = d.studio.entries.filter(
                            (it) => it.id !== e.id,
                          )),
                      )
                    }
                  >
                    Retirer la note
                  </button>
                </article>
              )}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
