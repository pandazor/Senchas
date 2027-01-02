import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Download, FileUp, Pause, Play, Compass } from "lucide-react";
import { type Book } from "./model";
import { archive } from "./publication";
import { deliver } from "./desktop";
import {
  compileExchange,
  readExchange,
  sections,
  schema,
  type Exchange,
} from "./cortex";
import {
  marks,
  steps,
  startDraft,
  splitText,
  mergeData,
  parseReply,
  request,
  annotations,
  checkMarks,
  draftSchema,
  type Draft,
  type Marks,
} from "./cortexReader";
import { endpoint, generate, routeFor, type Connection } from "./inference";
import { compareHistory } from "./grandSiecle";
import "./cortex.css";
const files = import.meta.glob("../sillage-ai/**/*.{md,json,py,yaml,txt}", {
  eager: true,
  query: "?raw",
  import: "default",
}) as Record<string, string>;
const format = (v: unknown) => JSON.stringify(v, null, 2);
const sample =
  Object.entries(files).find(([k]) => k.endsWith("/lettre.txt"))?.[1] || "";
export function guide() {
  const entries = Object.fromEntries(
    Object.entries(files).map(([k, v]) => [k.substring(3), v]),
  );
  entries["sillage-ai/schema.json"] = format(schema());
  return archive(entries);
}
function inspect(text: string) {
  if (!text.trim()) return;
  try {
    const data = readExchange(text);
    return { ...compileExchange(data), data };
  } catch (e) {
    return { errors: [String(e)], warnings: [], book: null, data: null };
  }
}
const modes = [
  ["A", "Manuel", "Annotations ou JSON d’une autre IA"],
  ["B", "Assisté", "Relire et valider chaque passe"],
  ["C", "Autonome", "Traiter tous les fragments, puis relire"],
] as const;
const drafts = new Map<string, Draft>();
export function Cortex({
  docKey,
  create,
  ok,
  cfg,
  connect,
  active,
}: {
  docKey: string;
  create: (b: Book, tab: number) => void;
  ok: boolean;
  cfg: Connection;
  connect: () => void;
  active: boolean;
}) {
  const [d, set] = useState(() => drafts.get(docKey) || startDraft());
  const [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [agreed, consent] = useState(false);
  const control = useRef<AbortController | null>(null);
  const chunks = useMemo(() => splitText(d.raw), [d.raw]);
  const current = chunks[Math.floor(d.index / steps.length)],
    step = d.index % steps.length,
    total = chunks.length * steps.length;
  const candidate = d.candidate;
  const check = useMemo(() => inspect(d.result), [d.result]);
  const server = routeFor(cfg, "lecture");
  const address = server.model ? endpoint(server) : undefined;
  const initial = () => ({
    version: 1 as const,
    titre: d.title.trim() || "Lecture du manuscrit",
    calendrier: "Chapitre" as const,
  });
  function save(next: Draft) {
    drafts.set(docKey, next);
    set(next);
  }
  function change(delta: Partial<Draft>) {
    warn("");
    save({ ...d, ...delta });
  }
  function reset() {
    if (
      (d.raw || d.result || candidate) &&
      !confirm(
        "Effacer le travail temporaire de Cortex ? Les livres restent intacts.",
      )
    )
      return;
    consent(false);
    warn("");
    drafts.delete(docKey);
    set(startDraft());
  }
  function stop() {
    control.current?.abort();
    control.current = null;
    wait(false);
    consent(false);
  }
  useEffect(() => {
    stop();
    return () => {
      control.current?.abort();
      control.current = null;
    };
  }, [active, cfg.url, cfg.token, server.model, d.mode]);
  async function perform(fn: () => Promise<unknown> | unknown) {
    warn("");
    try {
      await fn();
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError"))
        warn((e as Error).message);
    }
  }
  function accept(skip = false) {
    if (!current) return;
    const patch = skip ? {} : parseReply(candidate, current, step);
    const result = mergeData(
      d.result ? readExchange(d.result) : initial(),
      patch,
    );
    change({ result: format(result), candidate: "", index: d.index + 1 });
  }
  async function run() {
    if (
      !agreed ||
      !server.model ||
      busy ||
      control.current ||
      candidate ||
      !current ||
      d.mode === "A"
    )
      return;
    checkMarks(d.marks);
    let data = d.result ? readExchange(d.result) : initial(),
      index = d.index;
    if (data.calendrier && data.calendrier !== "Chapitre")
      throw Error(
        "La lecture progressive utilise le calendrier Chapitre. Ouvrez un autre calendrier en mode manuel.",
      );
    const ctrl = new AbortController();
    control.current = ctrl;
    wait(true);
    try {
      while (index < total) {
        const chunk = chunks[Math.floor(index / steps.length)],
          i = index % steps.length;
        const raw = await generate(
          server,
          { ...request(data, chunk, i, d.marks), model: server.model },
          ctrl.signal,
          true,
        );
        if (ctrl.signal.aborted) return;
        let patch: Exchange;
        try {
          patch = parseReply(raw, chunk, i);
          if (d.mode === "B") {
            save({
              ...d,
              index,
              result: format(data),
              candidate: format(readExchange(raw)),
            });
            return;
          }
          data = mergeData(data, patch);
        } catch (e) {
          save({ ...d, index, result: format(data), candidate: raw });
          throw e;
        }
        index++;
        save({ ...d, index, result: format(data) });
      }
    } finally {
      if (control.current === ctrl) {
        control.current = null;
        wait(false);
      }
    }
  }
  async function input(file: File) {
    if (file.size > 32 * 1024 * 1024)
      throw Error("Découpez ce document en fichiers de 32 Mio ou moins.");
    const text = await file.text();
    if (text.includes("\u0000"))
      throw Error("Utilisez du texte UTF-8 ou Markdown.");
    let value: Draft = {
      ...startDraft(),
      mode: d.mode,
      marks: d.marks,
      title: file.name.replace(/\.[^.]*$/, ""),
    };
    if (file.name.toLowerCase().endsWith(".json")) {
      const json = JSON.parse(text);
      if (json?.cortex === 1) {
        value = draftSchema.parse(json);
        checkMarks(value.marks);
        if (
          value.index + (value.candidate ? 1 : 0) >
          steps.length * splitText(value.raw).length
        )
          throw Error("Position de reprise incorrecte.");
      } else {
        value.mode = "A";
        value.result = format(readExchange(text));
      }
    } else value.raw = text;
    if (
      (d.raw || d.result || candidate) &&
      !confirm("Remplacer le brouillon de Cortex par ce fichier ?")
    )
      return;
    save(value);
    consent(false);
  }
  const editResult = (data: Exchange) => {
    change({ result: format(data) });
    consent(false);
  };
  const [compare, benchmark] = useState(false);
  const score = check?.data && compare ? compareHistory(check.data) : null;
  const ready = !!check?.book && !busy && !candidate && ok;
  const preview = () =>
    current
      ? request(
          d.result ? readExchange(d.result) : initial(),
          current,
          step,
          d.marks,
        )
          .messages.map((m) => m.content)
          .join("\n\n")
      : "";
  const [show, setShow] = useState(false);
  const locked = busy || !!d.index || !!candidate;
  return (
    <section hidden={!active} className="cortex">
      <div className="cxHead">
        <div>
          <small>DU LIVRE AU MONDE VIVANT</small>
          <h2>Cortex</h2>
          <p>Préparez un nouveau livre. Le projet en cours reste intact.</p>
        </div>
        <button
          onClick={() =>
            perform(() => deliver("sillage-ai.zip", guide(), "application/zip"))
          }
        >
          <Download />
          Exporter le guide IA
        </button>
      </div>
      <div className="cxModes">
        {modes.map(([code, label, hint]) => (
          <button
            key={code}
            disabled={busy}
            aria-pressed={d.mode === code}
            onClick={() => change({ mode: code })}
          >
            <strong>
              {code} · {label}
            </strong>
            <small>{hint}</small>
          </button>
        ))}
      </div>
      <div className="cxColumns">
        <div>
          <h3>1 · Manuscrit ou données</h3>
          <div className="row wrap">
            <label className="cxLoad">
              <FileUp /> Ouvrir un fichier
              <input
                disabled={busy}
                type="file"
                aria-label="Ouvrir dans Cortex"
                accept=".txt,.md,.json"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void perform(() => input(f));
                }}
              />
            </label>
            <button
              disabled={busy || !!d.result || !!d.raw}
              onClick={() => {
                change({ title: "La lettre du gouverneur", raw: sample });
                consent(false);
              }}
            >
              <BookOpen />
              Essayer la lettre
            </button>
            <button disabled={busy} onClick={reset}>
              Effacer
            </button>
          </div>
          <small>
            Texte UTF-8, Markdown, projet .sillage-ai.json ou analyse
            enregistrée. Le ZIP du guide contient le skill et les exemples.
          </small>
          <label>
            Titre du livre
            <input
              value={d.title}
              disabled={locked || !!d.result}
              onChange={(e) => change({ title: e.target.value })}
            />
          </label>
          <label>
            Texte à analyser
            <textarea
              rows={7}
              disabled={locked}
              placeholder="Collez votre récit ou ouvrez le texte…"
              value={d.raw}
              onChange={(e) => {
                consent(false);
                change({ raw: e.target.value });
              }}
            />
          </label>
          <details>
            <summary>Personnaliser les annotations</summary>
            <div className="cxMarks">
              {Object.keys(marks).map((key) => {
                const k = key as keyof Marks;
                return (
                  <label key={k}>
                    {k}
                    <input
                      value={d.marks[k]}
                      disabled={locked}
                      onChange={(e) => {
                        change({ marks: { ...d.marks, [k]: e.target.value } });
                        consent(false);
                      }}
                    />
                  </label>
                );
              })}
            </div>
            <p>
              ★ id | Titre de quête · @choix Texte -&gt; suite · @conséquence
              Résultat. Une balise par ligne. @secret Nom | Fait. @relation A |
              B | Lien.
            </p>
          </details>
          <button
            disabled={locked || !d.raw || !!d.result}
            onClick={() =>
              perform(() => editResult(annotations(d.raw, d.title, d.marks)))
            }
          >
            Lire les annotations hors ligne
          </button>
        </div>
        <div>
          <h3>
            2 · {d.mode === "A" ? "Import manuel" : "Lecture progressive"}
          </h3>
          {d.mode === "A" ? (
            <p>
              Aucun envoi. Utilisez les annotations, ou donnez le guide et votre
              texte à l’assistant de votre choix. Importez sa réponse JSON
              ci-dessous.
            </p>
          ) : (
            <>
              <div className="row wrap">
                <button disabled={busy} onClick={connect}>
                  <Compass />
                  {server.model || "Connexion IA"}
                </button>
              </div>
              <small>
                {current
                  ? "Fragment " +
                    (Math.floor(d.index / steps.length) + 1) +
                    " / " +
                    chunks.length +
                    " · " +
                    current.title
                  : total
                    ? "Lecture terminée"
                    : "En attente de texte"}
              </small>
              <progress value={d.index} max={total || 1} />
              <strong>
                {d.index} / {total} passes {current && " · " + steps[step][1]}
              </strong>
              <ol>
                {steps.map(([, label], i) => (
                  <li
                    key={label}
                    aria-current={current && step === i ? "step" : undefined}
                  >
                    {label}
                  </li>
                ))}
              </ol>
              {current && (
                <>
                  <button
                    disabled={busy}
                    onClick={() =>
                      perform(() => {
                        preview();
                        setShow(!show);
                      })
                    }
                  >
                    Voir le prochain envoi
                  </button>
                  {show && (
                    <pre>
                      {(() => {
                        try {
                          return preview();
                        } catch {
                          return "Corrigez le JSON.";
                        }
                      })()}
                    </pre>
                  )}
                  {address && (
                    <label className="cxGrant">
                      <input
                        type="checkbox"
                        disabled={busy}
                        checked={agreed}
                        onChange={(e) => consent(e.target.checked)}
                      />
                      {address.loopback
                        ? "Ce PC"
                        : address.lan
                          ? "Réseau local"
                          : "Serveur externe · frais possibles"}{" "}
                      · {address.base}{" "}
                      {address.encrypted ? "" : " · non chiffré"}. J’autorise
                      l’envoi{" "}
                      {d.mode === "C"
                        ? "de tous les fragments restants"
                        : "du fragment de chaque passe lancée"}{" "}
                      et des relevés utiles au modèle indiqué.
                    </label>
                  )}
                  {busy ? (
                    <button onClick={stop}>
                      <Pause />
                      Mettre en pause
                    </button>
                  ) : (
                    <button
                      className="primary"
                      disabled={!agreed || !server.model || !!candidate}
                      onClick={() => perform(run)}
                    >
                      <Play />
                      {d.mode === "C"
                        ? "Lancer la série"
                        : "Analyser cette passe"}
                    </button>
                  )}
                </>
              )}
            </>
          )}
          <p>
            Enregistrez l’analyse pour reprendre après fermeture. Elle contient
            votre texte et les résultats, sans clé ni autorisation.
          </p>
          <button
            disabled={!d.raw && !d.result}
            onClick={() =>
              perform(() =>
                deliver("analyse.cortex.json", format(d), "application/json"),
              )
            }
          >
            Enregistrer l’analyse
          </button>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {candidate && (
        <div className="cxReview">
          <h3>Proposition · {steps[step][1]}</h3>
          <label>
            Corriger avant validation
            <textarea
              rows={8}
              value={candidate}
              onChange={(e) => {
                consent(false);
                change({ candidate: e.target.value });
              }}
            />
          </label>
          <div className="row wrap">
            <button className="primary" onClick={() => perform(() => accept())}>
              Valider la passe
            </button>
            <button onClick={() => change({ candidate: "" })}>
              Recommencer
            </button>
            <button onClick={() => perform(() => accept(true))}>
              Ignorer la passe
            </button>
          </div>
        </div>
      )}
      <div className="cxReview">
        <h3>3 · Contrôle et création</h3>
        <label>
          Données Sillage IA · JSON modifiable
          <textarea
            value={d.result}
            disabled={busy}
            rows={d.result ? 6 : 2}
            placeholder="Collez ici le JSON de l’assistant…"
            onChange={(e) => {
              change({ result: e.target.value });
              consent(false);
            }}
          />
        </label>
        {check && (
          <>
            {check.errors.length > 0 && (
              <div role="alert">
                {check.errors.slice(0, 12).map((e, i) => (
                  <p key={i}>{e}</p>
                ))}
              </div>
            )}
            {check.warnings.length > 0 && (
              <details>
                <summary>{check.warnings.length} points à vérifier</summary>
                {check.warnings.slice(0, 200).map((e, i) => (
                  <p key={i}>{e}</p>
                ))}
                {check.warnings.length > 200 && (
                  <small>200 premiers points affichés.</small>
                )}
              </details>
            )}
            {check.data && (
              <div className="cxItems">
                {sections.map((k) => {
                  const list = check.data?.[k];
                  return list?.length ? (
                    <details key={k}>
                      <summary>
                        {k} · {list.length}
                      </summary>
                      {list.map((item, i) => (
                        <div className="cxItem" key={i}>
                          <span>
                            {"nom" in item
                              ? item.nom
                              : "titre" in item
                                ? item.titre
                                : "nature" in item
                                  ? item.nature
                                  : item.texte}
                            <small>
                              {item.confiance || "À vérifier"} · {item.source}{" "}
                              {item.passage}
                            </small>
                          </span>
                          <button
                            disabled={busy}
                            onClick={() => {
                              const copy = structuredClone(check.data!);
                              copy[k]!.splice(i, 1);
                              editResult(copy);
                            }}
                          >
                            Écarter
                          </button>
                        </div>
                      ))}
                    </details>
                  ) : null;
                })}
              </div>
            )}
            <div className="row wrap">
              <button
                aria-pressed={compare}
                disabled={!check.data || busy}
                onClick={() => benchmark(!compare)}
              >
                Comparer au Grand Siècle
              </button>
              <button
                disabled={!check.data || busy}
                onClick={() =>
                  perform(() =>
                    deliver(
                      "proposition.sillage-ai.json",
                      d.result,
                      "application/json",
                    ),
                  )
                }
              >
                Exporter la proposition
              </button>
              <button
                className="primary"
                disabled={!ready}
                onClick={() => {
                  const b = check.book;
                  if (b && ready)
                    create(
                      b,
                      b.scenes.length
                        ? 0
                        : b.meetings.length
                          ? 5
                          : b.cards.length
                            ? 1
                            : 6,
                    );
                }}
              >
                {current && d.mode !== "A" && d.index > 0
                  ? "Créer un livre partiel"
                  : "Créer un nouveau livre"}
              </button>
            </div>
            {score && (
              <p>
                Repérage indicatif · {score.found} noms sur {score.total}{" "}
                retrouvés à l’identique, {score.matching} événements avec une
                date commune en calendrier Date. Le corpus se trouve dans le
                guide IA. Un nom ou une date en commun ne suffit pas à valider
                un fait.
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
