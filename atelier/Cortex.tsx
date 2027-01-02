import {
  readingRequest,
  collect,
  splitBook,
  outline,
  eta,
  reconcile,
} from "./integral";
import { readManuscript } from "./readFile";
import { readingBook } from "./salon";
import { ChapterPlan } from "./chapterPlan";
import { checkpointDraft, restoreDraft, savedReadings } from "./cortexCache";
import story from "./les-trois-coups.md?raw";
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
  ["B", "Assisté", "Pause sur les ambiguïtés"],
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
  const [disk, status] = useState("");
  const [copies, refresh] = useState<{ title: string; key: string }[]>([]);
  const [cursor, cue] = useState(0);
  const [from, left] = useState(""),
    [to, right] = useState("");
  const [deeper, results] = useState(""),
    [focus, question] = useState("");
  const [resumeKey, key] = useState(docKey);
  async function deepen() {
    if (!server.model || busy || control.current || !check?.data) return;
    const here = chunks[cursor];
    const payload = {
      ...readingRequest(check.data, here),
      model: server.model,
    };
    payload.messages[0].content +=
      " Concentre-toi sur les détails omis. Ne reprends pas les faits déjà relevés.";
    const previous =
      check.data.savoirs
        ?.filter((f) => f.date === here.number)
        .slice(-12)
        .map((f) => f.texte.slice(0, 170)) || [];
    payload.messages[1].content = JSON.stringify({
      ...JSON.parse(payload.messages[1].content),
      point_a_verifier: focus,
      deja_releves: previous,
    });
    if (
      !confirm(
        "Envoyer ce fragment, ses relevés, les noms et le point à vérifier à " +
          server.model +
          " sur " +
          address?.base +
          " ?",
      )
    )
      return;
    const ctrl = new AbortController();
    control.current = ctrl;
    wait(true);
    try {
      const answer = await generate(server, payload, ctrl.signal, true);
      if (!ctrl.signal.aborted) results(answer);
    } finally {
      if (control.current === ctrl) {
        control.current = null;
        wait(false);
      }
    }
  }
  const [date, limit] = useState(0);
  const [drag, over] = useState(false);
  const integral = !!d.integral;
  const chunks = useMemo(
    () => (integral ? splitBook(d.raw) : splitText(d.raw)),
    [d.raw, integral],
  );
  const stride = integral ? 1 : steps.length;
  const chapters = useMemo(() => outline(d.raw), [d.raw]);
  useEffect(() => {
    savedReadings().then(refresh, () =>
      status("Reprise locale indisponible. Exportez votre analyse."),
    );
  }, []);
  async function persist(value?: Draft) {
    try {
      await checkpointDraft(resumeKey, value);
      status(
        value
          ? "Sauvegarde locale · " + new Date().toLocaleTimeString("fr-FR")
          : "",
      );
    } catch {
      status(
        "Sauvegarde automatique impossible. Exportez votre analyse avant de quitter.",
      );
    }
  }
  const current = chunks[Math.floor(d.index / stride)],
    step = d.index % stride,
    total = chunks.length * stride;
  const candidate = d.candidate;
  const check = useMemo(() => inspect(d.result), [d.result]);
  const server = routeFor(cfg, "lecture");
  const address = server.model ? endpoint(server) : undefined;
  const initial = (): Exchange => ({
    version: 1 as const,
    titre: d.title.trim() || "Lecture du manuscrit",
    calendrier: "Chapitre" as const,
  });
  function save(next: Draft) {
    drafts.set(docKey, next);
    set(next);
    if (next.index || next.candidate || next.result) void persist(next);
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
    cue(0);
    limit(0);
    key(docKey);
    results("");
    question("");
    void persist().then(() =>
      refresh(copies.filter((c) => c.key !== resumeKey)),
    );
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
    if (integral) {
      const base = d.result ? readExchange(d.result) : initial();
      const next = skip ? base : collect(base, current, candidate);
      change({
        result: format(next),
        candidate: "",
        index: d.index + 1,
        failed: skip
          ? [
              ...(d.failed || []),
              { index: d.index, message: "Ignoré", raw: candidate },
            ]
          : d.failed,
      });
      return;
    }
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
    let elapsed = d.elapsed || 0;
    const failed = [...(d.failed || [])];
    try {
      if (!index) await persist(d);
      while (index < total) {
        if (ctrl.signal.aborted) return;
        const then = performance.now(),
          chunk = chunks[Math.floor(index / stride)],
          i = index % steps.length;
        const raw = await generate(
          server,
          {
            ...(integral
              ? readingRequest(data, chunk)
              : request(data, chunk, i, d.marks)),
            model: server.model,
          },
          ctrl.signal,
          true,
        );
        if (ctrl.signal.aborted) return;
        if (integral) {
          elapsed += performance.now() - then;
          try {
            const next = collect(data, chunk, raw);
            if (
              d.mode === "B" &&
              (next.alertes?.length || 0) > (data.alertes?.length || 0)
            ) {
              save({
                ...d,
                index,
                result: format(data),
                candidate: raw,
                elapsed,
              });
              warn(
                next
                  .alertes!.slice(data.alertes?.length || 0)
                  .map((a) => a.texte)
                  .join(" · "),
              );
              return;
            }
            data = next;
          } catch (e) {
            if (d.mode === "B") {
              save({
                ...d,
                index,
                result: format(data),
                candidate: raw || "{}",
                elapsed,
              });
              throw e;
            }
            failed.push({
              index,
              message: (e as Error).message.slice(0, 200),
              raw,
            });
          }
          index++;
          save({
            ...d,
            index,
            result: format(data),
            elapsed,
            failed: [...failed],
          });
          continue;
        }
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
    const jsonFile = file.name.toLowerCase().endsWith(".json");
    if (jsonFile && file.size > 192 * 1024 * 1024)
      throw Error("Fichier d’analyse trop volumineux (192 Mio).");
    const text = jsonFile ? await file.text() : await readManuscript(file);
    if (text.includes("\u0000"))
      throw Error("Utilisez du texte UTF-8 ou Markdown.");
    let value: Draft = {
      ...startDraft(),
      mode: d.mode,
      integral,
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
          (value.integral
            ? splitBook(value.raw).length
            : steps.length * splitText(value.raw).length)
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
    cue(0);
    limit(0);
    results("");
    question("");
    consent(false);
  }
  const editResult = (data: Exchange) => {
    change({ result: format(data) });
    consent(false);
  };
  const [compare, benchmark] = useState(false);
  const score = check?.data && compare ? compareHistory(check.data) : null;
  async function loadFile(f: File) {
    if (busy) return;
    wait(true);
    try {
      await input(f);
    } finally {
      wait(false);
    }
  }
  const ready = !!check?.book && !busy && !candidate && ok;
  const preview = () =>
    current && integral
      ? readingRequest(d.result ? readExchange(d.result) : initial(), current)
          .messages.map((m) => m.content)
          .join("\n\n")
      : current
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
    <section
      hidden={!active}
      className={"cortex" + (drag ? " cxDrop" : "")}
      onDragOver={(e) => {
        e.preventDefault();
        over(true);
      }}
      onDragLeave={() => over(false)}
      onDrop={(e) => {
        e.preventDefault();
        over(false);
        const file = e.dataTransfer.files[0];
        if (file && !busy) void perform(() => loadFile(file));
      }}
    >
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
      {d.mode !== "A" && (
        <div className="cxEngine">
          <button
            disabled={locked || !!d.result}
            aria-pressed={integral}
            onClick={() => {
              consent(false);
              change({ integral: true });
            }}
          >
            Livre entier
          </button>
          <button
            disabled={locked || !!d.result}
            aria-pressed={!integral}
            onClick={() => {
              consent(false);
              change({ integral: false });
            }}
          >
            Neuf passes détaillées
          </button>
          <small>
            {integral
              ? "Un appel par fragment. Les identités et les preuves sont vérifiées sur ce PC."
              : "Validez chaque passe en B, ou enchaînez-les en C."}
          </small>
        </div>
      )}
      {!d.raw && !d.result && copies.length > 0 && (
        <details className="cxReview" open>
          <summary>Analyses sauvegardées sur cet appareil</summary>
          {copies.map((c) => (
            <div key={c.key} className="row wrap">
              <button
                disabled={busy}
                onClick={() =>
                  perform(async () => {
                    const v = await restoreDraft(c.key);
                    consent(false);
                    key(c.key);
                    drafts.set(docKey, v);
                    set(v);
                  })
                }
              >
                Reprendre · {c.title}
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  perform(async () => {
                    if (
                      confirm("Supprimer cette analyse locale et son texte ?")
                    ) {
                      await checkpointDraft(c.key);
                      refresh(copies.filter((v) => v.key !== c.key));
                      drafts.delete(c.key);
                    }
                  })
                }
              >
                Supprimer
              </button>
            </div>
          ))}
        </details>
      )}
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
                accept=".txt,.md,.markdown,.json,.docx,.epub,.pdf"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void perform(() => loadFile(f));
                }}
              />
            </label>
            <button
              disabled={busy || !!d.result || !!d.raw}
              onClick={() => {
                change({
                  title: "La lettre du gouverneur",
                  raw: sample,
                  integral: false,
                });
                consent(false);
              }}
            >
              <BookOpen />
              Essayer la lettre
            </button>
            <button
              disabled={busy || !!d.raw || !!d.result}
              onClick={() => {
                change({
                  raw: story,
                  title: "Les trois coups",
                  integral: true,
                });
                consent(false);
              }}
            >
              Les trois coups
            </button>
            <button disabled={busy} onClick={reset}>
              Effacer
            </button>
          </div>
          <small>
            Déposez ici un texte, Markdown, EPUB sans DRM, DOCX, PDF texte (32
            Mio), projet .sillage-ai.json ou analyse enregistrée. Le ZIP du
            guide contient le skill et les exemples.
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
          {integral && !locked && (
            <ChapterPlan
              raw={d.raw}
              update={(raw) => {
                change({ raw });
                consent(false);
              }}
            />
          )}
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
              perform(() => {
                change({
                  integral: false,
                  result: format(annotations(d.raw, d.title, d.marks)),
                });
                consent(false);
              })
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
                    (Math.floor(d.index / stride) + 1) +
                    " / " +
                    chunks.length +
                    " · " +
                    current.title
                  : total
                    ? "Lecture terminée"
                    : "En attente de texte"}
              </small>
              <progress value={d.index} max={total || 1} />
              {integral ? (
                <div className="cxStats">
                  <strong>
                    {d.index} / {total} fragments · {chapters.length} sections
                  </strong>
                  <small>{eta(d.elapsed || 0, d.index, total)}</small>
                  <p>
                    {check?.data?.personnages?.length || 0} personnages ·{" "}
                    {check?.data?.relations?.length || 0} liens ·{" "}
                    {check?.data?.souvenirs?.length || 0} souvenirs ·{" "}
                    {check?.data?.savoirs?.filter((x) => x.secret).length || 0}{" "}
                    secret
                    {check?.data?.savoirs?.filter((x) => x.secret).length === 1
                      ? ""
                      : "s"}
                  </p>
                  <small>
                    {disk ||
                      "Reprise automatique après chaque fragment. Le texte reste sur cet appareil jusqu’à sa suppression."}
                  </small>
                </div>
              ) : (
                <>
                  <strong>
                    {d.index} / {total} passes{" "}
                    {current && " · " + steps[step][1]}
                  </strong>
                  <ol>
                    {steps.map(([, label], i) => (
                      <li
                        key={label}
                        aria-current={
                          current && step === i ? "step" : undefined
                        }
                      >
                        {label}
                      </li>
                    ))}
                  </ol>
                </>
              )}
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
                      {d.mode === "C" || integral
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
                      {integral
                        ? d.index
                          ? "Poursuivre la lecture"
                          : "Lire le livre"
                        : d.mode === "C"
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
          <h3>Proposition · {integral ? current?.title : steps[step][1]}</h3>
          {integral && <p>{current?.text}</p>}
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
      {integral && !!d.failed?.length && (
        <div className="cxReview">
          <h3>À reprendre · {d.failed.length}</h3>
          {d.failed.map((f, i) => (
            <details key={f.index}>
              <summary>
                Fragment {f.index + 1} · {f.message}
              </summary>
              <p>{chunks[f.index]?.text}</p>
              <textarea
                value={f.raw}
                onChange={(e) => {
                  const failed = [...d.failed!];
                  failed[i] = { ...f, raw: e.target.value };
                  change({ failed });
                }}
                disabled={busy}
              />
              <button
                disabled={busy}
                onClick={() =>
                  perform(() => {
                    const data = collect(
                      readExchange(d.result),
                      chunks[f.index],
                      f.raw,
                    );
                    change({
                      result: format(data),
                      failed: d.failed!.filter((x) => x !== f),
                    });
                  })
                }
              >
                Intégrer la correction
              </button>
            </details>
          ))}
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
            {integral && chapters.length > 0 && d.index > 0 && (
              <>
                <label>
                  Ma lecture s’arrête à la fin de la section
                  <select
                    value={date || 1}
                    onChange={(e) => limit(+e.target.value)}
                  >
                    {chapters.map((c, i) => (
                      <option key={i} value={i + 1}>
                        {i + 1} · {c.title}
                      </option>
                    ))}
                  </select>
                </label>
                <details>
                  <summary>Revoir un fragment</summary>
                  <select
                    value={cursor}
                    disabled={busy}
                    onChange={(e) => {
                      cue(+e.target.value);
                      results("");
                    }}
                  >
                    {chunks.slice(0, d.index).map((c, i) => (
                      <option key={i} value={i}>
                        {i + 1} · {c.title}
                      </option>
                    ))}
                  </select>
                  <p>{chunks[cursor]?.text}</p>
                  {server.model && d.mode !== "A" && !candidate && (
                    <>
                      <label>
                        Point à vérifier
                        <input
                          disabled={busy}
                          value={focus}
                          placeholder="Par exemple, le signal de la cloche"
                          onChange={(e) => question(e.target.value)}
                        />
                      </label>
                      <button disabled={busy} onClick={() => perform(deepen)}>
                        Approfondir avec le modèle
                      </button>
                      {busy && !current && (
                        <button onClick={stop}>Interrompre</button>
                      )}
                      {deeper && (
                        <>
                          <textarea
                            aria-label="Complément proposé"
                            value={deeper}
                            onChange={(e) => results(e.target.value)}
                          />
                          <button
                            disabled={busy}
                            onClick={() =>
                              perform(() => {
                                editResult(
                                  collect(check.data!, chunks[cursor], deeper),
                                );
                                results("");
                              })
                            }
                          >
                            Ajouter le complément
                          </button>
                        </>
                      )}
                    </>
                  )}
                </details>
              </>
            )}
            {(check.data?.personnages?.length || 0) > 1 && (
              <details>
                <summary>Rapprocher deux identités</summary>
                <p>
                  Le nom conservé devient celui de la fiche. Les relations et
                  les souvenirs sont réattribués. Vérifiez les homonymes dans
                  les extraits avant de fusionner.
                </p>
                <div className="row wrap">
                  {[from, to].map((v, i) => (
                    <label key={i}>
                      {i ? "Nom à conserver" : "Identité secondaire"}
                      <select
                        value={v}
                        disabled={busy}
                        onChange={(e) => (i ? right : left)(e.target.value)}
                      >
                        <option value="">Choisir…</option>
                        {check.data!.personnages?.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nom} · {c.id}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                  <button
                    disabled={
                      busy || !from || !to || from === to || !!candidate
                    }
                    onClick={() =>
                      perform(() => {
                        if (
                          confirm(
                            "Fusionner ces identités dans la proposition ?",
                          )
                        ) {
                          editResult(reconcile(check.data!, from, to));
                          left("");
                          right("");
                        }
                      })
                    }
                  >
                    Fusionner les fiches
                  </button>
                </div>
              </details>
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
                  if (
                    b &&
                    ready &&
                    integral &&
                    chapters.length &&
                    check.data &&
                    b.cards.some((c) => c.agent)
                  ) {
                    const book = readingBook(
                      b,
                      check.data,
                      chapters.map((c) => c.title),
                    );
                    book.reading!.ceiling = Math.min(
                      date || 1,
                      chapters.length,
                    );
                    create(book, 10);
                    return;
                  }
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
