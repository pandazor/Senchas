import { CharacterExport } from "./CharacterExport";
import { Evolution } from "./Evolution";
import {
  derive,
  trackOf,
  storeChanges,
  projectSpeaker,
  createChange,
  atDate,
} from "./evolutionCore";
import { baseline, draftMeeting, record, invitation } from "./round";
import { type Frame } from "./model";
import { FrameControls, Viewpoint } from "./Time";
import { dateLabel, asOf } from "./story";
import { useContext } from "react";
import { Modal } from "./ui";
import { type Emotion, emotions, spokenFact } from "./model";
import { ConnectionDialog, Server, SessionAccess } from "./Connection";
import { Backstage } from "./Backstage";
import {
  type Destination,
  type Exchange,
  type Mode,
  type Situation,
  type Prepared,
  generate,
  requestFor,
  prepare,
  endpoint,
  needsPreview,
  interpret,
  accept,
} from "./inference";
import { CharacterTraits, Foundations, Expression, Tics } from "./Portrait";
import { useState, useRef, useEffect } from "react";
import {
  MessagesSquare,
  Send,
  SlidersHorizontal,
  Plus,
  LockKeyhole,
  RotateCcw,
  BookOpen,
} from "lucide-react";
import {
  type Book,
  type Card,
  type Scene,
  type Identity,
  id,
  type Edit,
  paragraphs,
  styles,
  temperaments,
  visibleFact,
} from "./model";
import { Avatar, Text, Combo, Remove } from "./ui";
import { available } from "./agents";

type PersonProps = {
  edit: Edit;
  book: Book;
  c: Card;
  patch: (v: Partial<Card>, key?: string) => void;
};
function Preset({
  label,
  value,
  items,
  set,
}: {
  label: string;
  value: string;
  items: string[];
  set: (v: string) => void;
}) {
  const key = label.replaceAll(" ", "-");
  return (
    <label>
      {label}
      <input list={key} value={value} onChange={(e) => set(e.target.value)} />
      <datalist id={key}>
        {items.map((k) => (
          <option key={k} value={k} />
        ))}
      </datalist>
    </label>
  );
}
function Personality({
  book,
  c,
  patch,
  edit,
  inspection,
}: PersonProps & { inspection?: { fact: string } }) {
  const p = c.identity;
  function set(v: Partial<Identity>) {
    patch({ identity: { ...p, ...v } }, Object.keys(v)[0]);
  }
  return (
    <div className="settings">
      <div className="row">
        <SlidersHorizontal />
        <h3>Personnalité et répliques</h3>
      </div>
      <div className="settingFields">
        <Preset
          label="Sexe"
          items={["Non précisé", "Femme", "Homme", "Autre"]}
          value={p.sex}
          set={(sex) => set({ sex })}
        />
        <Combo
          label="Style"
          options={styles.map((k) => [k, k])}
          value={p.style}
          set={(style) => set({ style: style as Identity["style"] })}
        />
        <Combo
          label="Tempérament"
          options={temperaments.map((k) => [k, k])}
          value={p.temperament}
          set={(temperament) =>
            set({ temperament: temperament as Identity["temperament"] })
          }
        />
      </div>
      <Text
        label="Salutation"
        value={c.voice}
        set={(voice) => patch({ voice }, "voice")}
      />
      <Foundations {...{ book, c, patch, edit, inspection }} />
      <CharacterTraits {...{ c, patch, set }} />
      <Expression {...{ p, set }} />
      <label className="check">
        <input
          type="checkbox"
          checked={p.tastes}
          onChange={(e) => set({ tastes: e.target.checked })}
        />
        Préférences
      </label>
      {p.tastes && (
        <>
          <Preset
            label="Apprécie"
            value={p.likes}
            items={[
              "l’entraide",
              "le commerce",
              "la discrétion",
              "les preuves",
              "le recyclage",
              "le profit",
              "le café noir",
            ]}
            set={(likes) => set({ likes })}
          />
          <Preset
            label="Évite"
            value={p.dislikes}
            items={[
              "le risque",
              "le secret",
              "le commerce",
              "le profit",
              "la soupe froide",
            ]}
            set={(dislikes) => set({ dislikes })}
          />
        </>
      )}
      <label className="check">
        <input
          type="checkbox"
          checked={p.ticOn}
          onChange={(e) => set({ ticOn: e.target.checked })}
        />
        Tic de langage
      </label>
      {p.ticOn && (
        <Preset
          label="Fin de phrase"
          value={p.tic}
          items={[
            "Pigé ?",
            "À vos ordres !",
            "Par toutes les lunes !",
            "Enfin, je dis ça…",
            "Santé !",
          ]}
          set={(tic) => set({ tic })}
        />
      )}
      {p.ticOn && <Tics {...{ p, set }} />}
      <details>
        <summary>Réponses écrites · {c.answers.length}</summary>
        <p>
          Un mot déclencheur suffit. En mode classique, la première réplique
          autorisée a priorité sur le lore.
        </p>
        <label className="check">
          <input
            type="checkbox"
            checked={p.preferScript}
            onChange={(e) => set({ preferScript: e.target.checked })}
          />
          Donner aussi la priorité aux répliques écrites en mode IA
        </label>
        {c.answers.map((a, i) => {
          function change(v: Partial<typeof a>) {
            patch(
              { answers: c.answers.map((o) => (o === a ? { ...a, ...v } : o)) },
              a.id,
            );
          }
          return (
            <article key={a.id}>
              <div className="row">
                <b className="fill">Réponse {i + 1}</b>
                <Remove
                  action={() =>
                    patch({ answers: c.answers.filter((o) => o !== a) })
                  }
                />
              </div>
              <Text
                label="Mots déclencheurs"
                value={a.keys}
                set={(keys) => change({ keys })}
              />
              <Text
                label="Réponse"
                value={a.line}
                multi
                set={(line) => change({ line })}
              />
              <Combo
                label="Savoir total requis"
                value={a.fact}
                blank="Aucun"
                options={paragraphs(book).map((p) => [p.id, p.title])}
                set={(fact) => change({ fact })}
              />
            </article>
          );
        })}
        <button
          onClick={() =>
            patch({
              answers: [
                ...c.answers,
                { id: id(), keys: "", line: "", fact: "" },
              ],
            })
          }
        >
          <Plus />
          Réponse
        </button>
      </details>
    </div>
  );
}

export function Agent({
  book,
  c,
  patch,
  edit,
  scene,
  initialFrame,
  initialSpeaker,
  onFrame,
  onSpeaker,
}: PersonProps & {
  scene?: Scene;
  initialFrame?: Frame;
  initialSpeaker?: string;
  onFrame?: (f: Frame) => void;
  onSpeaker?: (k: string) => void;
}) {
  const [frame, setFrame] = useState<Frame>(initialFrame || {}),
    [speaker, setSpeaker] = useState(initialSpeaker || "");
  const people = book.cards.filter((x) => x.agent && x.id !== c.id);
  const target = people.find((x) => x.id === speaker)?.id;
  const audience = target ? [target] : [];
  const snapshot = asOf(book, frame.at);
  const documentary = frame.freedom === "Documentaire";
  const [inspection, inspect] = useState<{ fact: string }>();
  const [messages, say] = useState<Exchange[]>([]),
    [text, write] = useState(""),
    [context, change] = useState(""),
    [trusted, trust] = useState(false),
    [settings, show] = useState(false);
  const { cfg, set } = useContext(Server);
  const [compact, collapse] = useState(false);
  const [mode, selectMode] = useState<Mode>("Classique"),
    [dialog, connect] = useState(false),
    [pending, wait] = useState(false),
    [issue, warn] = useState(""),
    [conditions, confirm] = useState<string[]>([]),
    [emotion, emote] = useState<Emotion | "">("");
  const current = book.scenes.find((n) => n.id === context);
  const known = paragraphs(snapshot).filter((p) => visibleFact(p, c.id)),
    topics = available(snapshot, c, trusted, "", conditions);
  const conditional = known.filter((p) =>
    p.known.some(
      (a) =>
        a.who === c.id && a.share === "Sous condition" && a.condition?.trim(),
    ),
  );
  const bottom = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);
  const [preview, review] = useState<{
    data: Situation;
    prepared: Prepared;
    payload: ReturnType<typeof requestFor>;
  }>();
  const [session, newSession] = useState(id);
  const [reviewing, openReview] = useState(false);
  const evolves =
    frame.policy !== "Bac à sable" &&
    !documentary &&
    frame.freedom !== "Uchronie";
  const ideas = trackOf(book, frame).rows.filter(
    (r) => r.meeting === session && r.status === "À revoir",
  );
  function propose(
    b: Book,
    question: string,
    answer: string,
    emotion: Emotion,
  ) {
    if (!evolves || !target) return;
    const m = draftMeeting(b);
    m.id = session;
    m.frame = frame;
    m.title =
      "Discussion · " +
      c.name +
      " et " +
      people.find((x) => x.id === target)!.name;
    m.seats = b.cards
      .filter((x) => x.id === c.id || x.id === target)
      .map(invitation);
    m.bonds = baseline(b, m);
    for (const [speaker, to, text] of [
      [target, c.id, question],
      [c.id, target, answer],
    ]) {
      if (!text) continue;
      const e = record(b, m, {
        kind: "Réplique",
        speaker,
        target: to,
        text,
        emotion: speaker === c.id ? emotion : "Calme",
      });
      m.events.push(e);
      storeChanges(b, frame, derive(b, m, e));
    }
  }
  function receive(x: Exchange) {
    say([...messages, x]);
    if (evolves && target)
      edit((b) => {
        propose(b, x.question, x.proposal ? "" : x.answer, x.emotion);
        boundary.current.book = b;
      });
  }
  const boundary = useRef({ book, index: 0 });
  function stop() {
    request.current?.abort();
    request.current = null;
    review(undefined);
    wait(false);
  }
  function reset() {
    stop();
    warn("");
    say([]);
    newSession(id());
    openReview(false);
    write("");
    boundary.current = { book, index: 0 };
  }
  useEffect(() => {
    // Ne jamais réexpédier un historique constitué avant une modification des droits ou du profil.
    if (boundary.current.book !== book) {
      confirm([]);
      boundary.current = { book, index: messages.length };
      stop();
    }
    return () => request.current?.abort();
  }, [book]);
  async function perform(task: NonNullable<typeof preview>) {
    if (request.current) return;
    review(undefined);
    const abort = new AbortController();
    request.current = abort;
    wait(true);
    try {
      const raw = await generate(cfg, task.payload, abort.signal);
      if (abort.signal.aborted) return;
      const result = interpret(task.data, task.prepared, mode, cfg.model, raw);
      if (result.mode === "Classique")
        warn(
          "Aucun nouvel extrait proposé. Pour une réponse libre, choisissez Immersion.",
        );
      receive(result);
      write("");
    } catch (e) {
      if (!abort.signal.aborted)
        warn((e as Error).message + " Votre message reste disponible.");
    } finally {
      if (request.current === abort) {
        request.current = null;
        wait(false);
      }
    }
  }
  function ask(raw: string) {
    const question = raw.trim();
    if (!question || request.current) return;
    const history =
      mode === "Classique" ? messages : messages.slice(boundary.current.index);
    const data: Situation = {
      book,
      c,
      scene: current,
      frame,
      target,
      audience,
      question,
      history,
      trusted,
      conditions,
      emotion,
    };
    const prepared = prepare(data);
    warn("");
    if (
      mode === "Classique" ||
      documentary ||
      prepared.local.reason === "Sujet à éviter" ||
      prepared.local.reason === "Source du dernier extrait" ||
      prepared.local.reason === "Conseil sur les choix libres" ||
      (mode === "Assisté" &&
        ["Affection", "Rejet"].includes(prepared.local.reason)) ||
      (prepared.local.reason === "Réplique écrite" && c.identity.preferScript)
    ) {
      receive(prepared.local);
      write("");
      return;
    }
    write(question);
    if (!cfg.model) {
      connect(true);
      return;
    }
    const task = {
      data,
      prepared,
      payload: requestFor(data, prepared, cfg, mode),
    };
    if (needsPreview(cfg)) review(task);
    else void perform(task);
  }
  function keep(i: number, value: string, dest: Destination | "Rejeter") {
    if (dest !== "Rejeter")
      edit((b) => {
        if (dest === "Souvenir" && frame.path && frame.path !== "main")
          trackOf(b, frame).rows.push(
            createChange(c.id, atDate(b, frame), "Souvenir", {
              text: value,
              emotion: messages[i].emotion,
              status: "Retenu",
              source: "Improvisation validée",
            }),
          );
        else accept(b, c.id, value, messages[i].emotion, dest, frame.at);
        propose(b, "", value, messages[i].emotion);
      });
    say(
      messages.map((m, j) =>
        j !== i
          ? m
          : {
              ...m,
              decision:
                dest === "Rejeter"
                  ? "Rejetée · exclue des prochains échanges"
                  : "Validée · " + dest,
              answer: dest === "Rejeter" ? m.answer : value,
            },
      ),
    );
  }

  useEffect(() => {
    const el = bottom.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);
  return (
    <div className={"laboratory" + (settings ? " configure" : "")}>
      <button className="switchSettings" onClick={() => show(!settings)}>
        {settings ? (
          <>
            <MessagesSquare />
            Discussion
          </>
        ) : (
          <>
            <SlidersHorizontal />
            Personnalité et répliques
          </>
        )}
      </button>
      <div className="conversation">
        <button
          className="contextToggle"
          aria-expanded={!compact}
          onClick={() => collapse(!compact)}
        >
          {compact
            ? "▸ " +
              mode +
              " · " +
              (trusted ? "Confident" : "Échange ordinaire") +
              " · Réglages"
            : "▾ Réglages de la discussion"}
        </button>
        <div className="context" hidden={compact}>
          <div className="row wrap aiBar">
            {documentary ? (
              <small>Lecture documentaire locale</small>
            ) : (
              <Combo
                label="Mode de dialogue"
                value={mode}
                options={["Classique", "Assisté", "Immersion"].map((v) => [
                  v,
                  v,
                ])}
                set={(v) => {
                  stop();
                  warn("");
                  selectMode(v as Mode);
                  boundary.current.index = messages.length;
                  if (v !== "Classique" && !cfg.model) connect(true);
                }}
              />
            )}
            <Combo
              label="Émotion"
              value={emotion}
              blank="Automatique"
              options={emotions.map((v) => [v, v])}
              set={(v) => {
                stop();
                emote(v as Emotion | "");
              }}
            />
            <button
              aria-label="Connexion IA"
              title={cfg.model || "Configurer un modèle local ou une API"}
              onClick={() => connect(true)}
              disabled={pending}
            >
              <SlidersHorizontal />
              <span>{cfg.model || "Connexion IA"}</span>
            </button>
          </div>
          {!documentary && mode !== "Classique" && (
            <small>
              {mode === "Assisté"
                ? "Canon strict · extrait autorisé uniquement. Pour une réponse libre, choisissez Immersion."
                : "Improvisation · vérifiez les faits avant de les retenir."}{" "}
              {!cfg.model && "Configurez une connexion IA."}
            </small>
          )}
          <div className="row wrap">
            <Combo
              label="Contexte"
              options={book.scenes.map((n) => [n.id, n.title])}
              blank="Discussion libre · sans quête"
              value={context}
              set={(k) => {
                change(k);
                reset();
                confirm([]);
              }}
            />
            <Combo
              label="Je parle en tant que"
              value={trusted ? "yes" : "no"}
              options={[
                ["no", "Interlocuteur ordinaire"],
                ["yes", "Confident"],
              ]}
              set={(v) => {
                trust(v === "yes");
                reset();
                confirm([]);
              }}
            />
          </div>
          <details className="storyFrame">
            <summary>
              Cadre du récit · {dateLabel(book, frame.at)} ·{" "}
              {frame.freedom || "Interprétation"}
              {target && " · " + people.find((p) => p.id === target)?.name}
            </summary>
            <FrameControls
              book={book}
              frame={frame}
              set={(f) => {
                reset();
                confirm([]);
                setFrame(f);
                onFrame?.(f);
              }}
            />
            <Combo
              label="Interlocuteur"
              options={people.map((x) => [x.id, x.name])}
              blank="Visiteur anonyme"
              value={target || ""}
              set={(k) => {
                reset();
                confirm([]);
                setSpeaker(k);
                onSpeaker?.(k);
              }}
            />
            {!onFrame && <CharacterExport {...{ book, c, frame }} />}
            <Viewpoint {...{ book, c, frame, audience }} />
          </details>
          {scene && !context && (
            <button
              className="subtle useScene"
              onClick={() => {
                change(scene.id);
                reset();
                confirm([]);
              }}
            >
              <BookOpen />
              Tester avec « {scene.title} »
            </button>
          )}
          {conditional.map((p) => (
            <label key={p.id} className="check">
              <input
                type="checkbox"
                checked={conditions.includes(p.id)}
                onChange={(e) => {
                  reset();
                  confirm(
                    e.target.checked
                      ? [...conditions, p.id]
                      : conditions.filter((k) => k !== p.id),
                  );
                }}
              />
              Condition remplie ·{" "}
              {p.known.find((a) => a.who === c.id)?.condition}
            </label>
          ))}
          <details>
            <summary>
              Savoirs spontanés · {topics.length} / {known.length}
            </summary>
            {known.map((p) => {
              const a = p.known.find((v) => v.who === c.id)!;
              return (
                <div key={p.id} className="factNote">
                  {topics.includes(p) ? (
                    <>
                      <b>{a.level}</b>
                      <p>{spokenFact(p, c.id)}</p>
                    </>
                  ) : (
                    <span className="row">
                      <LockKeyhole />
                      {a.share === "Sur demande"
                        ? "Sur demande"
                        : a.interest === "Non concerné"
                          ? "Non concerné"
                          : "Information réservée"}
                    </span>
                  )}
                </div>
              );
            })}
            {!known.length && (
              <p>Attribuez un savoir à cette fiche dans Lore.</p>
            )}
          </details>
        </div>
        <div
          className="history"
          role="log"
          ref={bottom}
          aria-label="Discussion"
        >
          {c.identity.greet && !documentary && (
            <div className="talk">
              <Avatar c={c} />
              <div>
                <b style={{ color: c.color }}>{c.name}</b>
                <p>
                  {projectSpeaker(book, c, frame, target).voice || "Bonjour !"}
                </p>
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div className="exchange" key={i}>
              <p className="userMsg">{m.question}</p>
              <div className="talk">
                <Avatar c={c} />
                <div>
                  <p>{m.answer}</p>
                  <small>
                    {m.reason} · {m.emotion}
                  </small>
                  {!target && evolves && !m.proposal && (
                    <button
                      className="chip"
                      disabled={
                        pending ||
                        trackOf(book, frame).rows.some(
                          (r) =>
                            r.meeting === session && r.turn === "visiteur-" + i,
                        )
                      }
                      onClick={() => {
                        edit((b) =>
                          trackOf(b, frame).rows.push(
                            createChange(c.id, atDate(b, frame), "Souvenir", {
                              source: "Discussion · Visiteur anonyme",
                              meeting: session,
                              turn: "visiteur-" + i,
                              quote: m.question,
                              text:
                                "On m’a demandé « " +
                                m.question +
                                " » J’ai répondu « " +
                                m.answer +
                                " »",
                              emotion: m.emotion,
                            }),
                          ),
                        );
                        openReview(true);
                      }}
                    >
                      Proposer un souvenir
                    </button>
                  )}
                  <Backstage
                    variant={!!frame.path && frame.path !== "main"}
                    sandbox={frame.policy === "Bac à sable"}
                    m={m}
                    inspect={(source) => {
                      show(true);
                      inspect({ fact: source ? m.memory || "first" : "" });
                    }}
                    keep={(text, dest) => keep(i, text, dest)}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="composer">
          {issue && <p role="alert">{issue}</p>}
          {pending && (
            <div className="row">
              <small className="fill" role="status">
                Le modèle prépare sa réponse…
              </small>
              <button onClick={stop}>Annuler l’envoi</button>
            </div>
          )}
          <div className="prompts">
            {[
              "Qui es-tu ?",
              "Que sais-tu ?",
              "Des rumeurs ?",
              "Des soupçons ?",
              ...(messages.some((m) => m.memory)
                ? ["Ta source ?", "Précise.", "Et sinon ?"]
                : messages.at(-1)?.citation
                  ? ["Ta source ?"]
                  : []),
              ...(c.identity.tastes ? ["Qu’aimes-tu ?"] : []),
              ...(current ? ["Ton conseil ?"] : []),
            ].map((q) => (
              <button
                key={q}
                disabled={pending}
                className="chip"
                onClick={() => ask(q)}
              >
                {q}
              </button>
            ))}
          </div>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              ask(text);
            }}
          >
            <input
              aria-label="Votre message"
              readOnly={pending}
              value={text}
              onChange={(e) => write(e.target.value)}
              placeholder="Interroger le personnage…"
            />
            <button
              className="primary"
              aria-label="Envoyer"
              disabled={pending || !text.trim()}
            >
              <Send />
            </button>
          </form>
          <SessionAccess stop={stop} />
          <div className="row wrap">
            <small className="fill">
              {mode === "Classique"
                ? "Hors ligne"
                : cfg.model || "IA non connectée"}{" "}
              ·{" "}
              {evolves && target
                ? "Propositions conservées dans Évolution"
                : "discussion temporaire"}
            </small>
            {evolves && (
              <button
                className="chip"
                disabled={pending}
                onClick={() => openReview(true)}
              >
                Évolution · {ideas.length}
              </button>
            )}
            {messages.length > 0 && (
              <button
                className="subtle"
                onClick={reset}
                title="Effacer la conversation"
                aria-label="Effacer la conversation"
              >
                <RotateCcw />
              </button>
            )}
          </div>
        </div>
      </div>
      {reviewing && (
        <Modal
          title="Évolution de la discussion"
          close={() => openReview(false)}
        >
          {!target && (
            <p>
              Choisissez un interlocuteur dans Cadre du récit pour proposer des
              changements automatiques dans les deux sens.
            </p>
          )}
          <Evolution {...{ book, c, edit, frame, target }} meeting={session} />
        </Modal>
      )}
      {dialog && (
        <ConnectionDialog
          cfg={cfg}
          close={() => connect(false)}
          apply={(v) => {
            if (
              !v.model ||
              v.model !== cfg.model ||
              v.url !== cfg.url ||
              v.token !== cfg.token
            ) {
              reset();
              write(text);
            }
            set(v);
            connect(false);
            selectMode(
              !v.model ? "Classique" : mode === "Classique" ? "Assisté" : mode,
            );
          }}
        />
      )}
      {preview && (
        <Modal title="Vérifier l’envoi" close={() => review(undefined)}>
          <p>Destination · {endpoint(cfg).base}/chat/completions</p>
          <small>
            Le modèle recevra les données ci-dessous. Les échanges précédents
            peuvent contenir vos propres confidences.
          </small>
          <pre className="requestPreview">
            {JSON.stringify(
              {
                ...preview.payload,
                messages: [
                  preview.payload.messages[0],
                  JSON.parse(preview.payload.messages[1].content),
                ],
              },
              null,
              2,
            )}
          </pre>
          <div className="row wrap">
            <button onClick={() => review(undefined)}>Annuler</button>
            <button className="primary" onClick={() => perform(preview)}>
              Envoyer au modèle
            </button>
          </div>
        </Modal>
      )}
      <Personality {...{ book, c, patch, edit, inspection }} />
    </div>
  );
}
