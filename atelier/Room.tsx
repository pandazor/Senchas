import { forkTrack, undoTurn } from "./evolution";
import { dateLabel } from "./story";
import { useContext, useEffect, useRef, useState } from "react";
import {
  Drama,
  GitBranch,
  Play,
  StepForward,
  Pause,
  Repeat,
  RotateCcw,
  Plus,
  UsersRound,
  SlidersHorizontal,
  BookOpen,
  LockKeyhole,
  ArrowRight,
} from "lucide-react";
import {
  type Props,
  type Meeting,
  type Book,
  type Entry,
  type Seat,
  type Emotion,
  aims,
  emotions,
  modes,
} from "./model";
import {
  cast,
  nameOf,
  heard,
  branch,
  record,
  speech,
  publicLine,
  invitation,
  baseline,
} from "./round";
import { Combo, Avatar, Text, Modal, NumberBox, Remove } from "./ui";
import { ConnectionDialog, Server, SessionAccess } from "./Connection";
import { useRound, engines } from "./useRound";
import { Compare, Review } from "./Review";

type Session = Props & { m: Meeting };
type Guest = ReturnType<typeof cast>[number];
const names = (seats: Seat[]): [string, string][] =>
  seats.map((s) => [s.who, s.name]);
function Intervention({
  book,
  m,
  seats,
  close,
  submit,
}: {
  book: Book;
  m: Meeting;
  seats: Guest[];
  close: () => void;
  submit: (e: Entry) => void;
}) {
  const [kind, pick] = useState<(typeof modes)[number]>("Narration");
  const [person, choose] = useState(seats[0]?.who || "");
  const [target, address] = useState("");
  const [text, write] = useState("");
  const [audience, invite] = useState<string[]>([]);
  const [emotion, emote] = useState<Emotion>("Calme");
  const [aim, direct] = useState<Seat["aim"] | undefined>();
  const aside = kind === "Aparté",
    instruction = kind === "Direction",
    role = kind === "Incarnation";
  const hint = {
    Incarnation:
      "Vous prononcez la réplique à la place du personnage. Toute la salle l’entend.",
    Narration:
      "Décrivez un événement dont tous les personnages présents seront témoins.",
    Aparté:
      "Seuls les destinataires cochés entendent ce message. Son texte ne sera pas envoyé au modèle.",
    Direction:
      "Consigne hors dialogue. L’intention et l’émotion restent actives jusqu’à la prochaine consigne. Le texte privé remplace l’objectif s’il est renseigné.",
  };
  return (
    <Modal title="Intervention de l’auteur" close={close}>
      <div className="row wrap">
        {modes.map((k) => (
          <button
            key={k}
            aria-pressed={kind === k}
            onClick={() => {
              pick(k);
              address("");
            }}
          >
            {k}
          </button>
        ))}
      </div>
      <p>{hint[kind]}</p>
      {(role || instruction) && (
        <Combo
          label={role ? "J’incarne" : "Diriger"}
          value={person}
          set={(v) => {
            choose(v);
            address("");
          }}
          options={names(seats)}
        />
      )}
      {role && (
        <Combo
          label="Interpeller"
          value={target}
          set={address}
          blank="Toute la salle"
          options={names(seats.filter((s) => s.who !== person))}
        />
      )}
      {aside && (
        <fieldset>
          <legend>Destinataires</legend>
          {seats.map((s) => (
            <label key={s.who} className="check">
              <input
                type="checkbox"
                checked={audience.includes(s.who)}
                onChange={(e) =>
                  invite(
                    e.target.checked
                      ? [...audience, s.who]
                      : audience.filter((x) => x !== s.who),
                  )
                }
              />
              {s.name}
            </label>
          ))}
        </fieldset>
      )}
      {instruction && (
        <Combo
          label="Nouvelle intention"
          value={aim || ""}
          blank="Conserver l’intention"
          set={(v) => direct((v as Seat["aim"]) || undefined)}
          options={aims.map((x) => [x, x])}
        />
      )}
      {(instruction || role) && (
        <Combo
          label="Émotion"
          value={emotion}
          set={(v) => emote(v as Emotion)}
          options={emotions.map((x) => [x, x])}
        />
      )}
      <Text
        label={
          instruction
            ? "Nouvel objectif privé (facultatif)"
            : role
              ? "Ma réplique"
              : aside
                ? "Message privé"
                : "Événement public"
        }
        multi
        value={text}
        set={write}
      />
      <button
        className="primary"
        disabled={
          !seats.length ||
          (!instruction && !text.trim()) ||
          (aside && !audience.length)
        }
        onClick={() => {
          submit(
            record(book, m, {
              kind,
              text,
              speaker: role ? person : "",
              target: instruction ? person : target,
              audience,
              emotion: role || instruction ? emotion : "Calme",
              aim: instruction ? aim : undefined,
            }),
          );
        }}
      >
        Intervenir maintenant
      </button>
    </Modal>
  );
}

function Line({
  m,
  e,
  book,
  index,
  fork,
  pov,
}: {
  m: Meeting;
  e: Entry;
  book: Book;
  index: number;
  fork: (n: number) => void;
  pov: string;
}) {
  const c = book.cards.find((c) => c.id === e.speaker);
  const label = speech(e)
    ? nameOf(m, e.speaker)
    : e.kind === "Aparté"
      ? "Aparté · " + e.audience.map((k) => nameOf(m, k)).join(", ")
      : e.kind;
  const reaction = e.reactions.find((a) => a.who === pov);
  return (
    <div
      className={
        "roomLine " +
        (!publicLine(e) ? "confidential" : speech(e) ? "" : "storyEvent")
      }
    >
      <div className="row wrap">
        <small>{String(index + 1).padStart(2, "0")}</small>
        {c && speech(e) && <Avatar c={c} />}
        {!publicLine(e) && <LockKeyhole />}
        <strong style={{ color: c && speech(e) ? c.color : undefined }}>
          {label}
        </strong>
        {e.target && (
          <>
            <ArrowRight />
            {nameOf(m, e.target)}
          </>
        )}
        {!pov && (
          <small>
            {[e.aim, speech(e) || e.kind === "Direction" ? e.emotion : ""]
              .filter(Boolean)
              .join(" · ")}
          </small>
        )}
      </div>
      {e.text && <div className="statement">{e.text}</div>}
      {pov ? (
        reaction && (
          <small>
            {reaction.response} · {reaction.reason}
          </small>
        )
      ) : (
        <details>
          <summary>Dans les coulisses</summary>
          <p>
            {e.action} · {e.cause}
          </p>
          {e.reactions.map((a) => (
            <div key={a.who}>
              {nameOf(m, a.who)} · {a.response} · {a.reason}
              {a.change !== 0 &&
                " · confiance " + (a.change > 0 ? "+" : "") + a.change}
            </div>
          ))}
          <button className="chip" onClick={() => fork(index + 1)}>
            Créer une variante ici
          </button>
        </details>
      )}
    </div>
  );
}
export function Room(
  props: Session & {
    open: (k: string) => void;
    openScene: (k: string) => void;
    create: () => void;
  },
) {
  const { m, book, edit, open, openScene, create } = props;
  const [panel, set] = useState<"Discussion" | "Bilan" | "Comparer">(
    "Discussion",
  );
  const [pov, look] = useState("");
  const [modal, show] = useState<"author" | "connection" | "fork" | "">("");
  const [at, point] = useState(0),
    [title, name] = useState("");
  const room = useRound(props);
  const conn = useContext(Server);
  const seats = cast(m).filter((s) =>
    book.cards.some((c) => c.id === s.who && c.agent),
  );
  const here = seats.filter((s) => s.present);
  const outside = book.cards.filter(
    (c) =>
      c.agent &&
      !seats.some((s) => s.who === c.id) &&
      (book.clock !== "Date" ||
        m.frame?.at === undefined ||
        m.frame.freedom === "Uchronie" ||
        ((c.since ?? -Infinity) <= m.frame.at &&
          (c.until ?? Infinity) >= m.frame.at)),
  );
  function admit(key: string) {
    const c = outside.find((x) => x.id === key);
    if (!c || active) return;
    look("");
    edit((b) => {
      const current = b.meetings.find((s) => s.id === m.id)!;
      current.seats.push({ ...invitation(c), present: false });
      current.bonds.push(
        ...baseline(b, current).filter((l) => l.from === key || l.to === key),
      );
      current.events.push(
        record(b, current, {
          kind: "Entrée",
          speaker: c.id,
          text: c.name + " entre dans la pièce.",
        }),
      );
    });
  }
  const display = pov ? heard(m, pov) : m.events;
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [display.length, pov, panel]);
  function fork(n: number) {
    room.stop();
    point(n);
    name(m.title + " · Variante " + book.meetings.length);
    show("fork");
  }
  function add(e: Entry) {
    show("");
    look("");
    room.append(e);
  }
  const close = () => show("");
  const active = room.playing;
  const back = () => {
    room.stop();
    edit((b) =>
      undoTurn(
        b,
        b.meetings.find((s) => s.id === m.id)!,
      ),
    );
  };
  const pages = ["Discussion", "Bilan", "Comparer"] as const;
  return (
    <div className="workspace round">
      <div className="bar row wrap">
        <div className="fill">
          <div className="eyebrow">
            Table ronde {m.origin && " · Variante"}{" "}
            {m.period > 0 &&
              m.frame?.at !== m.period &&
              " · Chapitre " + m.period}
            {m.frame &&
              " · " +
                [dateLabel(book, m.frame.at), m.frame.freedom, m.frame.occasion]
                  .filter(Boolean)
                  .join(" · ")}
          </div>
          <h1>{m.title}</h1>
        </div>
        <div className="row wrap roomNav">
          {pages.map((k) => (
            <button
              key={k}
              aria-pressed={panel === k}
              onClick={() => {
                room.stop();
                set(k);
              }}
            >
              {k}
            </button>
          ))}
          <button
            title="Nouvelle rencontre"
            aria-label="Nouvelle rencontre"
            onClick={create}
          >
            <Plus />
          </button>
        </div>
      </div>
      {panel === "Bilan" ? (
        <Review {...props} />
      ) : panel === "Comparer" ? (
        <Compare book={book} m={m} open={open} />
      ) : (
        <div className="roundBody">
          <div className="floor">
            <div className="situation">
              <small>
                {[m.place, m.moment, m.tone].filter(Boolean).join(" · ")}
              </small>
              <div>{m.topic}</div>
            </div>
            <div
              className="roomLog"
              ref={log}
              tabIndex={0}
              role="log"
              aria-label="Fil de discussion"
            >
              {!display.length && (
                <div className="empty">
                  <UsersRound />
                  <h2>
                    {pov
                      ? "Rien d’entendu pour le moment"
                      : "La parole est libre"}
                  </h2>
                  <p>
                    Avancez d’une réplique ou intervenez pour lancer la
                    discussion.
                  </p>
                </div>
              )}
              {display.map((e) => (
                <Line
                  key={e.id}
                  {...{ book, m, e, fork, pov }}
                  index={m.events.indexOf(e)}
                />
              ))}
            </div>
            <div className="transport">
              <SessionAccess stop={room.stop} />
              <div className="row wrap">
                <small className="fill" role="status">
                  {pov ? "Écoute · " + nameOf(m, pov) + " · " : ""}
                  {room.status || "En pause"}
                  {active && room.remaining
                    ? " · " + room.remaining + " restantes"
                    : ""}
                </small>
                <button
                  className="subtle"
                  disabled={active || !m.events.length}
                  onClick={back}
                  title="Retirer la dernière intervention"
                >
                  <RotateCcw />
                  Revenir en arrière
                </button>
              </div>
              {room.error && <p role="alert">{room.error}</p>}
              <div className="row wrap">
                {active ? (
                  <button className="primary" onClick={() => room.stop()}>
                    <Pause />
                    Pause
                  </button>
                ) : (
                  <>
                    <button
                      className="primary"
                      disabled={here.length < 2}
                      onClick={() => room.start()}
                    >
                      <StepForward />
                      Une réplique
                    </button>
                    <button
                      disabled={here.length < 2}
                      onClick={() => room.start(here.length, true)}
                    >
                      <Repeat />
                      Un tour
                    </button>
                    <button
                      disabled={here.length < 2}
                      onClick={() => room.start(room.limit)}
                    >
                      <Play />
                      Automatique · {room.limit}
                    </button>
                  </>
                )}
                <button
                  disabled={!here.length}
                  className="intervene"
                  onClick={() => {
                    room.stop();
                    show("author");
                  }}
                >
                  <Drama />
                  Intervenir
                </button>
              </div>
            </div>
          </div>
          <div className="wings">
            <div className="row wrap">
              <h2 className="fill">En salle · {here.length}</h2>
              <button
                className="quiet"
                title="Connexion IA"
                aria-label="Connexion IA"
                onClick={() => {
                  room.stop();
                  show("connection");
                }}
              >
                <SlidersHorizontal />
              </button>
            </div>
            {here.length < 2 && (
              <small>
                Deux agents présents sont nécessaires pour reprendre. Vérifiez
                aussi l’activation des fiches dans Agents.
              </small>
            )}
            {seats.map((s) => {
              const c = book.cards.find((c) => c.id === s.who)!;
              return (
                <div key={s.who} className="participant">
                  <div className="row">
                    <Avatar c={c} />
                    <div className="fill">
                      <b>{s.name}</b>
                      <small>{s.present ? s.aim : "Hors de la salle"}</small>
                    </div>
                    <button
                      aria-label={
                        (s.present ? "Faire sortir " : "Faire entrer ") + s.name
                      }
                      disabled={active}
                      onClick={() =>
                        add(
                          record(book, m, {
                            kind: s.present ? "Sortie" : "Entrée",
                            speaker: s.who,
                            text:
                              s.name +
                              (s.present
                                ? " quitte la pièce."
                                : " entre dans la pièce."),
                          }),
                        )
                      }
                    >
                      {s.present ? "Sortir" : "Entrer"}
                    </button>
                  </div>
                  {!pov && s.goal && (
                    <details>
                      <summary>Objectif privé</summary>
                      <p>{s.goal}</p>
                    </details>
                  )}
                </div>
              );
            })}
            {outside.length > 0 && !active && (
              <Combo
                label="Inviter en cours de séance"
                blank="Faire entrer…"
                value=""
                set={admit}
                options={outside.map((c) => [c.id, c.name])}
              />
            )}
            <Combo
              label="Point de vue du fil"
              value={pov}
              set={look}
              blank="Auteur · tout voir"
              options={names(seats)}
            />
            <hr />
            {m.frame?.freedom === "Documentaire" ? (
              <small>
                Lecture locale des documents autorisés uniquement. Aucune
                réplique envoyée au modèle.
              </small>
            ) : (
              <>
                <Combo
                  label="Mode de jeu"
                  value={room.engine}
                  options={engines.map((x) => [x, x])}
                  set={(v) => {
                    room.stop();
                    room.mode(v as typeof room.engine);
                  }}
                />
                <small>
                  {room.engine === "Classique"
                    ? "Règles locales, sans IA. Un tour donne au plus une réplique à chacun."
                    : room.engine === "Assisté"
                      ? "L’IA propose, vous relisez chaque réplique."
                      : "L’IA improvise sans relecture. Des erreurs sont possibles."}
                </small>
                {room.engine !== "Classique" && (
                  <button
                    onClick={() => {
                      room.stop();
                      show("connection");
                    }}
                  >
                    Connexion IA · {conn.cfg.model || "à configurer"}
                  </button>
                )}
              </>
            )}
            <NumberBox
              label="Limite automatique"
              min={2}
              max={50}
              value={room.limit}
              set={room.cap}
            />
            <button onClick={() => fork(m.events.length)}>
              <GitBranch />
              Créer une variante
            </button>
            {m.scene && (
              <button onClick={() => openScene(m.scene)}>
                <BookOpen />
                Scène liée
              </button>
            )}
            <div className="row">
              <small className="fill">{m.events.length} interventions</small>
              <Remove
                label="Supprimer la rencontre"
                action={() => {
                  if (
                    confirm(
                      "Supprimer cette rencontre ? Les variantes et passages déjà retenus seront conservés.",
                    )
                  ) {
                    room.stop();
                    edit(
                      (b) =>
                        (b.meetings = b.meetings.filter((n) => n.id !== m.id)),
                    );
                    open("");
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}
      {modal === "author" && (
        <Intervention {...{ m, book, close }} seats={here} submit={add} />
      )}
      {modal === "connection" && (
        <ConnectionDialog
          cfg={conn.cfg}
          apply={(v) => {
            conn.set(v);
            close();
          }}
          close={close}
        />
      )}
      {modal === "fork" && (
        <Modal title="Créer une variante" close={close}>
          <Text label="Titre de la variante" value={title} set={name} />
          <Combo
            label="Reprendre après"
            options={[
              ["0", "Avant la première intervention"],
              ...m.events.map((e, i): [string, string] => [
                String(i + 1),
                i + 1 + " · " + (e.text || e.kind).slice(0, 75),
              ]),
            ]}
            value={String(at)}
            set={(v) => point(+v)}
          />
          <p>
            L’original reste intact. Les personnes présentes, les consignes et
            les relations sont reprises à cet instant.
          </p>
          <button
            className="primary"
            disabled={!title.trim()}
            onClick={() => {
              const copy = branch(m, at);
              copy.title = title.trim();
              edit((b) => {
                forkTrack(b, m, copy);
                b.meetings.unshift(copy);
              });
              open(copy.id);
            }}
          >
            Ouvrir la variante
          </button>
        </Modal>
      )}
      {room.preview && (
        <Modal title="Vérifier l’envoi" close={() => room.stop()}>
          <p>
            {conn.cfg.url} · {conn.cfg.model} · {room.preview.p.c.name}
          </p>
          <pre className="roomPayload">
            {room.preview.payload.messages.map((x) => x.content).join("\n\n")}
          </pre>
          <div className="row wrap">
            <button onClick={() => room.stop()}>Annuler</button>
            <button
              className="primary"
              onClick={() => room.send(room.preview!)}
            >
              Envoyer au modèle
            </button>
          </div>
        </Modal>
      )}
      {room.proposal && (
        <Modal
          title={"Proposition · " + room.proposal.job.p.c.name}
          close={() => room.stop()}
        >
          <Text
            label="Réplique proposée"
            multi
            value={room.proposal.text}
            set={(text) => room.propose({ ...room.proposal!, text })}
          />
          <small>
            Vérifiez les faits et les secrets avant de laisser parler le
            personnage.
          </small>
          <div className="row wrap">
            <button onClick={() => room.stop()}>Rejeter</button>
            <button
              className="primary"
              disabled={!room.proposal.text.trim()}
              onClick={() =>
                room.speak(room.proposal!.job, room.proposal!.text)
              }
            >
              Valider la réplique
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
