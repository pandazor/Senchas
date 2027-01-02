import { useMemo, useContext, useEffect, useRef, useState } from "react";
import { Server, SessionAccess } from "./Connection";
import { generate, needsPreview, routeFor, type Usage } from "./inference";
import { ModelButton } from "./WorldAI";
import { publicLine, speech, nameOf, nextEntry, plan, record } from "./round";
import { lineFromModel, roundRequest } from "./roundAI";
import { Combo, Modal, NumberBox, Text } from "./ui";
import type { Book } from "./model";
import {
  voices,
  type Voice,
  type Page,
  type Manuscript,
} from "./manuscriptModel";
import { joinText, prepareRun, storeDraft } from "./manuscriptCore";
import { authorRequest, consultant, localDraft, playback } from "./writing";
export type ChangeBook = (fn: (m: Manuscript) => void, key?: string) => void;
export type ChangePage = (fn: (p: Page) => void, key?: string) => void;
export type Desk = {
  b: Book;
  p: Page;
  change: ChangeBook;
  patch: ChangePage;
  close: () => void;
};
export const pairs = (opts: readonly string[]): [string, string][] =>
  opts.map((v) => [v, v]);

export function useRequest(onError?: () => void, usage: Usage = "ecriture") {
  const state = useContext(Server),
    base = state.base ?? state.cfg;
  const cfg = useMemo(() => routeFor(base, usage), [base, usage]);
  const [busy, wait] = useState(false),
    [issue, warn] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      controller.current?.abort();
    },
    [cfg],
  );
  function cancel() {
    controller.current?.abort();
    wait(false);
  }
  async function request(
    payload: ReturnType<typeof authorRequest>,
    done: (text: string) => void,
  ) {
    const job = new AbortController();
    controller.current = job;
    wait(true);
    warn("");
    try {
      const text = (await generate(cfg, payload, job.signal, true)).trim();
      if (!text) throw Error("Réponse vide.");
      if (!job.signal.aborted) done(text);
    } catch (e) {
      if (!job.signal.aborted) {
        onError?.();
        warn(e instanceof Error ? e.message : "Envoi interrompu.");
      }
    } finally {
      if (controller.current === job && !job.signal.aborted) wait(false);
    }
  }
  return { cfg, busy, cancel, issue, warn, request };
}
export function Preview({
  payload,
}: {
  payload: ReturnType<typeof authorRequest>;
}) {
  const { cfg } = useContext(Server);
  return (
    <details open={needsPreview({ ...cfg, model: payload.model })}>
      <summary>
        Aperçu de l’envoi · {cfg.url} · {payload.model} · ≈{" "}
        {Math.ceil(JSON.stringify(payload.messages).length / 3)} jetons en
        entrée
      </summary>
      <pre className="nvPrompt">
        {payload.messages.map((x) => x.content).join("\n\n")}
      </pre>
    </details>
  );
}
type DialogProps = {
  b: Book;
  p: Page;
  close: () => void;
  keep: (text: string) => void;
};
export function Rehearsal({ b, p, close, keep }: DialogProps) {
  const [{ book, meeting }, update] = useState(() => playback(b, p));
  const [who, as] = useState(""),
    [line, write] = useState(""),
    [count, setCount] = useState(1);
  const [chosen, select] = useState<Record<string, string>>({});
  const { busy, issue, request, cancel, cfg } = useRequest(undefined, "table");
  const next = plan(book, meeting, [], true);
  const task =
    next && cfg.model && b.manuscript.mode !== "A"
      ? roundRequest(book, meeting, next, cfg)
      : undefined;
  const shown = meeting.events.filter(publicLine);
  const selected = joinText(...shown.map((e) => chosen[e.id] || ""));
  function advance() {
    const m = structuredClone(meeting);
    for (let i = 0; i < count; i++) {
      const n = plan(book, m, [], true);
      if (!n) break;
      m.events.push(nextEntry(book, m, n));
    }
    update({ book, meeting: m });
  }
  return (
    <Modal title="Répéter la scène" close={close}>
      <div className="nvPile">
        <p>
          {p.place} · {p.cast.map((x) => x.name).join(" · ")}
          <br />
          Essai isolé. Cochez puis retouchez les passages à reprendre. Fermer
          oublie cette répétition.
        </p>
        {shown.map((e) => (
          <div key={e.id} className="nvLine">
            <label>
              <input
                type="checkbox"
                checked={e.id in chosen}
                onChange={(ev) => {
                  const t = { ...chosen };
                  if (ev.target.checked)
                    t[e.id] = (speech(e) ? "— " : "") + e.text;
                  else delete t[e.id];
                  select(t);
                }}
              />
              {e.speaker ? nameOf(meeting, e.speaker) : "Narration"} ·{" "}
              {e.emotion}
            </label>
            {e.id in chosen ? (
              <Text
                label="Passage retenu"
                multi
                value={chosen[e.id]}
                set={(v) => select({ ...chosen, [e.id]: v })}
              />
            ) : (
              e.text
            )}
          </div>
        ))}
        <div className="row wrap">
          <Combo
            label="Intervenir"
            options={p.cast.map((x) => [x.who, x.name])}
            blank="Narration"
            value={who}
            set={as}
          />
          <div className="fill">
            <Text label="Intervention de l’auteur" value={line} set={write} />
          </div>
          <button
            disabled={busy || !line.trim()}
            onClick={() => {
              update({
                book,
                meeting: {
                  ...meeting,
                  events: [
                    ...meeting.events,
                    record(book, meeting, {
                      kind: who ? "Incarnation" : "Narration",
                      speaker: who,
                      text: line,
                    }),
                  ],
                },
              });
              write("");
            }}
          >
            Intervenir
          </button>
        </div>
        {b.manuscript.mode !== "A" && (
          <>
            <div className="row wrap">
              <NumberBox
                label="Tours classiques"
                value={count}
                set={setCount}
                min={1}
                max={12}
              />
              <button disabled={busy || !next} onClick={advance}>
                Jouer les tours
              </button>
              {!next && (
                <small>Relancez la discussion avec une intervention.</small>
              )}
              <ModelButton />
            </div>
            {task && (
              <>
                <Preview payload={task.payload} />
                <button
                  disabled={busy}
                  onClick={() =>
                    request(task.payload, (raw) =>
                      update({
                        book,
                        meeting: {
                          ...meeting,
                          events: [
                            ...meeting.events,
                            nextEntry(
                              book,
                              meeting,
                              task.p,
                              lineFromModel(meeting, task, raw),
                              "IA",
                            ),
                          ],
                        },
                      }),
                    )
                  }
                >
                  Envoyer et jouer · {task.p.c.name}
                </button>
              </>
            )}
          </>
        )}
        {busy && <button onClick={cancel}>Interrompre</button>}
        {issue && <p role="alert">{issue}</p>}
        <button
          className="primary"
          disabled={!selected || busy}
          onClick={() => {
            keep(selected);
            close();
          }}
        >
          Insérer la sélection
        </button>
      </div>
    </Modal>
  );
}
export function Workshop({
  b,
  p,
  patch,
  change,
  close,
  choose,
  saved,
}: { saved: boolean; choose: (id: string) => void } & Desk) {
  const m = b.manuscript;
  const [voice, pick] = useState<Voice>("Narrateur"),
    [useAI, connect] = useState(false);
  const { cfg, busy, cancel, request, issue, warn } = useRequest(() =>
    run(false),
  );
  const ai = useAI && !!cfg.model;
  const [auto, run] = useState(false),
    [step, tally] = useState(0);
  const batch = m.mode === "C" && !consultant(voice);
  const target = (batch && m.pages.find((x) => x.id === m.pending[0])) || p;
  const payload = ai ? authorRequest(b, target, voice, cfg.model) : undefined;
  function stop() {
    cancel();
    run(false);
  }
  function produce() {
    function done(text: string) {
      if (batch) {
        change((d) => storeDraft(d, target.id, text));
        choose(target.id);
        tally((n) => n + 1);
        const next = m.pages.find((x) => x.id === m.pending[1]);
        if (
          (m.checkpoint && step + 1 >= m.checkpoint) ||
          !next ||
          next.status === "Validée" ||
          next.draft
        )
          run(false);
      } else {
        patch((d) => {
          if (consultant(voice)) d.advice = text;
          else d.draft = text;
        });
        close();
      }
    }
    if (payload) void request(payload, done);
    else done(localDraft(b, target, voice));
  }
  const canRun = batch && m.pending.length > 0 && (!ai || !needsPreview(cfg));
  useEffect(() => {
    if (
      !auto ||
      !canRun ||
      busy ||
      issue ||
      !saved ||
      target.status === "Validée" ||
      target.draft
    )
      return;
    const timer = setTimeout(produce, 350);
    return () => clearTimeout(timer);
  });
  const stopped = busy || auto;
  const protectedPage =
    !consultant(voice) && (target.status === "Validée" || !!target.draft);
  return (
    <Modal
      title={batch ? "Premier jet suivi" : "Atelier de coécriture"}
      close={close}
    >
      <div className="nvPile">
        <fieldset disabled={stopped} className="nvPile">
          <Combo
            label="Assistant"
            options={pairs(voices)}
            value={voice}
            set={(v) => pick(v as Voice)}
          />
          {voice !== "Lecteur témoin" && (
            <Text
              label="Indications à partager pour cette scène"
              multi
              value={target.brief}
              set={(v) =>
                change(
                  (d) => (d.pages.find((q) => q.id === target.id)!.brief = v),
                  target.id + "brief",
                )
              }
            />
          )}
          <div className="row wrap">
            <ModelButton />
            <label>
              <input
                type="checkbox"
                checked={ai}
                disabled={!cfg.model}
                onChange={(e) => connect(e.target.checked)}
              />
              Utiliser le modèle connecté
            </label>
          </div>
          {ai ? (
            <small>
              Le modèle reçoit le texte de travail, les consignes, le contexte
              récent et les profils partageables à la date choisie. Le lecteur
              témoin ne voit que la prose déjà lue, dans la limite de 16 000
              caractères.
            </small>
          ) : (
            <small>
              Hors ligne · canevas et contrôles à base de règles. Connectez un
              modèle pour une rédaction libre.
            </small>
          )}
          {batch &&
            (!m.pending.length ? (
              <>
                <Combo
                  label="Portée"
                  value={m.batch}
                  set={(v) =>
                    change((d) => (d.batch = v as Manuscript["batch"]))
                  }
                  options={pairs(["scène", "chapitre", "tome", "roman"])}
                />
                <NumberBox
                  label="Pause toutes les N scènes · 0 pour continuer"
                  min={0}
                  max={1000}
                  value={m.checkpoint}
                  set={(n) => change((d) => (d.checkpoint = n))}
                />
                <small>
                  Les scènes vides reçoivent un brouillon. Une scène déjà écrite
                  garde son texte et reçoit une proposition. Les scènes validées
                  ou avec une proposition en attente sont ignorées.
                </small>
                <button
                  onClick={() => {
                    const copy = { ...m };
                    prepareRun(copy, m.batch, p, m.checkpoint);
                    if (!copy.pending.length)
                      warn("Aucune scène disponible dans cette portée.");
                    else {
                      warn("");
                      change((d) => (d.pending = copy.pending));
                    }
                  }}
                >
                  Préparer le parcours
                </button>
              </>
            ) : (
              <>
                <p>
                  {m.pending.length} à traiter · {target.title} · {step}{" "}
                  traitées dans cette série
                </p>
                <button onClick={() => change((d) => (d.pending = []))}>
                  Vider la file
                </button>
              </>
            ))}
        </fieldset>
        {payload && <Preview payload={payload} />}
        {issue && <p role="alert">{issue}</p>}
        {ai && <SessionAccess stop={stop} />}
        {stopped ? (
          <button onClick={stop}>Mettre en pause</button>
        ) : (
          (!batch || m.pending.length > 0) && (
            <>
              {protectedPage ? (
                <>
                  <p>
                    Scène protégée. Traitez la proposition ou choisissez une
                    autre scène.
                  </p>
                  {batch && (
                    <button onClick={() => change((d) => d.pending.shift())}>
                      Passer cette scène
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    className="primary"
                    disabled={!saved}
                    onClick={produce}
                  >
                    {ai
                      ? "Envoyer au modèle"
                      : consultant(voice)
                        ? "Examiner le passage"
                        : "Proposer un passage"}
                  </button>
                  {canRun && (
                    <button
                      disabled={!saved}
                      onClick={() => {
                        warn("");
                        tally(0);
                        run(true);
                      }}
                    >
                      {ai
                        ? "Lancer la série avec le modèle"
                        : "Lancer la série hors ligne"}
                    </button>
                  )}
                  {batch && ai && !canRun && (
                    <small>
                      La vérification avant chaque envoi reste active.
                    </small>
                  )}
                </>
              )}
            </>
          )
        )}
      </div>
    </Modal>
  );
}
