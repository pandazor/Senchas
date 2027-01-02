import { useContext, useState, useMemo, useRef, useEffect } from "react";
import {
  BookOpen,
  MessageCircle,
  UsersRound,
  Send,
  ShieldCheck,
  ArrowLeft,
  ScrollText,
} from "lucide-react";
import { Server, ConnectionDialog } from "./Connection";
import { generate, needsPreview, interpret, routeFor } from "./inference";
import { deliver } from "./desktop";
import { Avatar, Modal } from "./ui";
import {
  id,
  freedoms,
  type Book,
  type Props,
  type Meeting,
  paragraphs,
} from "./model";
import { readerView, forChat, indexFor, makeTable, type Thread } from "./salon";
import { norm } from "./cortex";
import "./reading.css";

function Visit({
  book,
  view,
  t,
  edit,
  back,
}: { view: Book; t: Thread; back: () => void } & Props) {
  const { cfg: connection } = useContext(Server);
  const cfg = useMemo(() => routeFor(connection, "dialogue"), [connection]);
  const [q, ask] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [preview, show] = useState<ReturnType<typeof forChat>>();
  const controller = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const who = view.cards.find((c) => c.id === t.who)!;
  const index = useMemo(
    () => indexFor(view, t.who, t.trusted),
    [view, t.who, t.trusted],
  );
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [t.lines.length]);
  useEffect(() => {
    show(undefined);
    wait(false);
    return () => {
      controller.current?.abort();
      controller.current = null;
    };
  }, [book, cfg]);
  function record(
    question: string,
    answer: string,
    evidence: string[],
    passages?: string[],
  ) {
    edit((b) => {
      b.reading!.threads.find((s) => s.id === t.id)!.lines.push({
        question,
        answer,
        evidence,
        passages,
      });
    });
    ask("");
  }
  async function run(job: ReturnType<typeof forChat>) {
    const task = new AbortController();
    controller.current = task;
    show(undefined);
    wait(true);
    try {
      const raw = await generate(cfg, job.payload, task.signal);
      if (task.signal.aborted) return;
      const a = interpret(job.s, job.r, job.mode, cfg.model, raw);
      record(
        job.s.question,
        a.answer,
        job.r.choices
          .flatMap((x) => (x.source ? [x.source] : []))
          .filter((a, i, r) => r.indexOf(a) === i),
        job.r.choices
          .filter((x) => x.source && x.text)
          .map((x) => x.source + " · " + x.text),
      );
    } catch (e) {
      if (!task.signal.aborted) warn((e as Error).message);
    } finally {
      if (controller.current === task) {
        wait(false);
        controller.current = null;
      }
    }
  }
  function send() {
    if (!q.trim() || busy || controller.current) return;
    warn("");
    const job = forChat(view, t, q.trim(), cfg, index);
    if (!cfg.model || t.freedom === "Documentaire") {
      const a = job.documents[0];
      if (a) record(q.trim(), a.text, a.source ? [a.source] : []);
      else
        record(
          q.trim(),
          t.freedom === "Documentaire"
            ? "Aucun témoignage communicable pour cette question."
            : job.r.local.answer,
          [],
        );
    } else if (needsPreview(cfg)) show(job);
    else void run(job);
  }
  return (
    <div className="visit">
      <div className="row wrap">
        <button onClick={back}>
          <ArrowLeft /> Personnages
        </button>
        <h2 className="fill">{who.name}</h2>
        <button
          onClick={() =>
            void deliver(
              who.name + ".txt",
              t.lines
                .map(
                  (x) =>
                    "Vous — " + x.question + "\n" + who.name + " — " + x.answer,
                )
                .join("\n\n"),
              "text/plain",
            ).catch((e) => warn(String(e)))
          }
        >
          Exporter le dialogue
        </button>
      </div>
      <small>
        {t.freedom} · Section {t.at} ·{" "}
        {view.cards.find((c) => c.id === t.as)?.name || t.as} ·{" "}
        {t.trusted ? "Confident" : "Visiteur"} ·{" "}
        {t.freedom === "Documentaire"
          ? "Extraits locaux"
          : cfg.model || "Dialogue local"}
      </small>
      <div className="visitLog" aria-live="polite">
        {!t.lines.length && (
          <p>
            Que souhaitez-vous demander à {who.name} ? Les échanges restent dans
            ce fil. Ils ne changent pas le récit.
          </p>
        )}
        {t.lines.map((l, i) => (
          <div key={i}>
            <p className="asked">{l.question}</p>
            <p>
              <strong>{who.name}</strong>
              <br />
              {l.answer}
            </p>
            {!!l.passages?.length && (
              <details>
                <summary>
                  Vérifier la réplique · {l.passages.length} passages
                </summary>
                <small>
                  Voici les éléments proposés au modèle. Une réplique improvisée
                  peut les contredire.
                </small>
                <ul>
                  {l.passages.map((s, n) => (
                    <li key={n}>{s}</li>
                  ))}
                </ul>
              </details>
            )}
            {!l.passages?.length && l.evidence.length > 0 && (
              <small>Repères consultés · {l.evidence.join(" · ")}</small>
            )}
          </div>
        ))}
        <div ref={end} />
      </div>
      {error && <p role="alert">{error}</p>}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <input
          aria-label="Votre question"
          placeholder="Écrivez votre question…"
          disabled={busy}
          className="fill"
          value={q}
          onChange={(e) => ask(e.target.value)}
        />
        {busy ? (
          <button
            type="button"
            onClick={() => {
              controller.current?.abort();
              wait(false);
            }}
          >
            Interrompre
          </button>
        ) : (
          <button className="primary" disabled={!q.trim()}>
            <Send /> Envoyer
          </button>
        )}
      </form>
      {preview && (
        <Modal title="Vérifier l’envoi" close={() => show(undefined)}>
          <p>
            {cfg.url} · {cfg.model}
          </p>
          <pre className="roomPayload">
            {preview.payload.messages.map((x) => x.content).join("\n\n")}
          </pre>
          <button onClick={() => void run(preview)}>Envoyer au modèle</button>
        </Modal>
      )}
    </div>
  );
}
export function ReadingRoom({
  book,
  edit,
  open,
  fork,
  ready,
}: { open: (m: Meeting) => void; fork: () => void; ready: boolean } & Props) {
  const r = book.reading!;
  const [point, setPoint] = useState(r.ceiling),
    [mode, choose] = useState<Thread["freedom"]>(
      book.variant ? "Uchronie" : "Interprétation",
    );
  const [query, filter] = useState(""),
    [group, team] = useState(""),
    [rank, importance] = useState(""),
    [active, only] = useState(false);
  const [as, identity] = useState("Lecteur"),
    [trusted, trust] = useState(false),
    [invites, invite] = useState<string[]>([]),
    [thread, setThread] = useState(""),
    [place, locate] = useState(""),
    [topic, discuss] = useState("");
  const [setup, configure] = useState(false);
  const conn = useContext(Server);
  const conversation = r.threads.find(
    (t) =>
      t.id === thread &&
      t.at <= r.ceiling &&
      book.cards.some((c) => c.id === t.who),
  );
  const at = Math.min(conversation?.at ?? point, r.ceiling);
  const view = useMemo(() => readerView(book, at), [book, at]);
  const list = view.cards;
  const facts = useMemo(() => paragraphs(view), [view]);
  const cast = r.cast.filter((x) => list.some((c) => c.id === x.who));
  const visible = invites.filter((k) => list.some((c) => c.id === k));
  const max = r.ceiling === r.chapters.length;
  const who = list.some((c) => c.id === as) ? as : "Lecteur";
  const events = view.timeline.filter(
    (e) => e.published !== undefined && e.published <= at,
  );
  const [occasion, event] = useState("");
  const selected = events.find((e) => e.id === occasion);
  function start(key: string) {
    const key2 = id();
    edit((b) => {
      b.reading!.threads.unshift({
        id: key2,
        who: key,
        at,
        freedom: mode,
        as: who,
        trusted,
        lines: [],
      });
    });
    setThread(key2);
  }
  const divergent = mode === "Uchronie" && !book.variant;
  return (
    <section className="readingRoom">
      <div className="row wrap">
        <div className="fill">
          <small>LE SALON DE LECTURE</small>
          <h1>{book.title}</h1>
        </div>
        <button onClick={() => configure(true)}>
          {conn.cfg.model || "Connexion IA"}
        </button>
      </div>
      {setup && (
        <ConnectionDialog
          cfg={conn.cfg}
          close={() => configure(false)}
          apply={(v) => {
            conn.set(v);
            configure(false);
          }}
        />
      )}
      {conversation && list.some((c) => c.id === conversation.who) ? (
        <Visit
          key={conversation.id}
          book={book}
          view={view}
          t={conversation}
          edit={edit}
          back={() => setThread("")}
        />
      ) : (
        <>
          <div className="readingHero">
            <div>
              <strong>
                <ShieldCheck /> Protection contre les spoilers
              </strong>
              <p>
                Le salon s’arrête à la section {r.ceiling}. Les espaces d’auteur
                donnent accès à la suite.
              </p>
              <label>
                J’ai lu jusqu’à
                <select
                  value={r.ceiling}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    edit((b) => {
                      b.reading!.ceiling = n;
                    });
                    setPoint(n);
                    invite([]);
                    team("");
                    identity("Lecteur");
                    event("");
                    discuss("");
                  }}
                >
                  {r.chapters.map((t, i) => (
                    <option value={i + 1} key={i}>
                      Section {i + 1}
                      {i < r.ceiling ? " · " + t : ""}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div>
              <strong>
                <BookOpen /> Moment de la rencontre
              </strong>
              <label>
                Chapitre ou tome
                <select
                  value={at}
                  onChange={(e) => {
                    setPoint(Number(e.target.value));
                    event("");
                    discuss("");
                    invite([]);
                    team("");
                  }}
                >
                  {r.chapters.slice(0, r.ceiling).map((t, i) => (
                    <option key={i} value={i + 1}>
                      {i + 1} · {t}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Événement public
                <select
                  value={selected?.id || ""}
                  onChange={(e) => {
                    const v = events.find((x) => x.id === e.target.value);
                    event(v?.id || "");
                    if (v) setPoint(v.published!);
                    discuss(v?.text || "");
                  }}
                >
                  <option value="">Fin de section</option>
                  {events.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.text.slice(0, 92)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          <div className="cxModes">
            {freedoms.map((x, i) => (
              <button
                key={x}
                aria-pressed={mode === x}
                onClick={() => choose(x)}
              >
                <strong>
                  {"ABC"[i]} · {x}
                </strong>
                <small>
                  {
                    [
                      "Témoignages autorisés, hors ligne",
                      "Dialoguer dans le cadre du récit",
                      "Imaginer une autre histoire dans une variante",
                    ][i]
                  }
                </small>
              </button>
            ))}
          </div>
          {divergent && (
            <div className="row wrap">
              <p className="fill">
                L’uchronie possède ses propres fils et ses rencontres.
              </p>
              <button disabled={!ready} onClick={fork}>
                Créer ma variante
              </button>
            </div>
          )}
          {r.threads.some((t) => t.at <= at) && (
            <details className="savedTalk">
              <summary>Reprendre une conversation</summary>
              {r.threads
                .filter((t) => t.at <= at)
                .map((t) => {
                  const c = book.cards.find((c) => c.id === t.who);
                  return (
                    c && (
                      <button key={t.id} onClick={() => setThread(t.id)}>
                        {c.name} · Section {t.at} · {t.freedom} ·{" "}
                        {t.lines.length} échanges
                      </button>
                    )
                  );
                })}
            </details>
          )}
          <h2>Rencontrer les personnages</h2>
          <div className="salonFilters">
            <label>
              Rechercher
              <input
                value={query}
                placeholder="Nom, rôle…"
                onChange={(e) => filter(e.target.value)}
              />
            </label>
            <label>
              Famille ou faction
              <select value={group} onChange={(e) => team(e.target.value)}>
                <option value="">Toutes</option>
                {book.cards
                  .filter(
                    (c) =>
                      cast.some((k) => k.team.includes(c.id)) &&
                      max &&
                      at === r.chapters.length,
                  )
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Importance
              <select value={rank} onChange={(e) => importance(e.target.value)}>
                <option value="">Toutes</option>
                {["Principal", "Secondaire", "Figurant"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Mon identité
              <select value={who} onChange={(e) => identity(e.target.value)}>
                <option>Lecteur</option>
                {list.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="row">
              <input
                type="checkbox"
                checked={trusted}
                onChange={(e) => trust(e.target.checked)}
              />{" "}
              Confident
            </label>
            <label className="row">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => only(e.target.checked)}
              />{" "}
              Disponibles
            </label>
          </div>
          <div className="characterGrid">
            {list.map((c) => {
              const info = cast.find((x) => x.who === c.id)!;
              const linked = view.links.filter(
                (x) => x.from === c.id || x.to === c.id,
              );
              const count = facts.filter(
                (f) => !f.secret && f.known.some((k) => k.who === c.id),
              ).length;
              const availability =
                at >= (c.since ?? 0) && at <= (c.until ?? Infinity);
              const last =
                info.last <= at
                  ? info.last
                  : Math.max(
                      info.first,
                      ...(c.story.stages || []).map((e) => e.at),
                    );
              const weight =
                c.rank ||
                (count + linked.length >= 4
                  ? "Principal"
                  : count + linked.length >= 2
                    ? "Secondaire"
                    : "Figurant");
              const role = c.fields.find((f) => f.name === "Rôle")?.value;
              const aliases =
                max && at === r.chapters.length ? info.aliases : [];
              if (
                (active && !availability) ||
                (rank && rank !== weight) ||
                (group && !info.team.includes(group)) ||
                (query &&
                  !norm([c.name, role, ...aliases].join(" ")).includes(
                    norm(query),
                  ))
              )
                return null;
              const included = visible.includes(c.id);
              return (
                <article key={c.id}>
                  <div className="row">
                    <Avatar c={c} />
                    <div>
                      <h3>{c.name}</h3>
                      <small>
                        {role} · {weight}
                      </small>
                    </div>
                  </div>
                  <p>
                    {count} savoir{count === 1 ? "" : "s"} · {linked.length}{" "}
                    lien{linked.length === 1 ? "" : "s"}
                  </p>
                  <details>
                    <summary>Fiche de lecture</summary>
                    <p>
                      Première apparition · {info.first}
                      <br />
                      Dernière mention connue · {last}
                    </p>
                    {aliases.length > 0 && <p>{aliases.join(", ")}</p>}
                    {c.story.stages?.map((s) => (
                      <p key={s.at}>
                        {s.at} · {s.role} · {s.text}
                      </p>
                    ))}
                    {linked.map((l) => (
                      <p key={l.id}>
                        {l.label} ·{" "}
                        {
                          view.cards.find(
                            (a) => a.id === (l.to === c.id ? l.from : l.to),
                          )?.name
                        }
                      </p>
                    ))}
                  </details>
                  <div className="row wrap">
                    <button
                      aria-label={"Discuter avec " + c.name}
                      className="primary"
                      disabled={
                        divergent || (!availability && mode !== "Uchronie")
                      }
                      onClick={() => start(c.id)}
                    >
                      <MessageCircle /> Discuter
                    </button>
                    <button
                      aria-pressed={included}
                      aria-label={"Inviter " + c.name}
                      disabled={!availability && mode !== "Uchronie"}
                      onClick={() =>
                        invite(
                          included
                            ? visible.filter((x) => x !== c.id)
                            : [...visible, c.id],
                        )
                      }
                    >
                      {included ? "Retirer" : "Inviter"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          {!list.length && (
            <p>Aucun personnage à cette date. Vérifiez le chapitre choisi.</p>
          )}
          <div className="salonTable">
            <h2>
              <UsersRound /> Table ronde · {visible.length} invités
            </h2>
            <label>
              Lieu
              <input value={place} onChange={(e) => locate(e.target.value)} />
            </label>
            <label>
              Sujet
              <input value={topic} onChange={(e) => discuss(e.target.value)} />
            </label>
            <button
              className="primary"
              disabled={divergent || visible.length < 2}
              onClick={() =>
                open(makeTable(view, at, mode, visible, place, topic))
              }
            >
              Réunir les invités
            </button>
            <small>
              Dans la salle, utilisez les interventions pour jouer un rôle,
              chuchoter ou introduire un événement.
            </small>
            {book.meetings
              .filter((m) => (m.frame?.at ?? Infinity) <= at)
              .map((m) => (
                <button key={m.id} onClick={() => open(m)}>
                  <ScrollText /> Reprendre · {m.title}
                </button>
              ))}
          </div>
        </>
      )}
    </section>
  );
}
