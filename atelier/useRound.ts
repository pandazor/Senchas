import { reviewTurn } from "./evolutionCore";
import { useContext, useLayoutEffect, useRef, useState } from "react";
import { type Props, type Meeting, type Entry } from "./model";
import { Server } from "./Connection";
import { needsPreview, generate } from "./inference";
import { plan, cast, nextEntry } from "./round";
import { roundRequest, lineFromModel } from "./roundAI";

export const engines = ["Classique", "Assisté", "Autonome"] as const;
type Job = ReturnType<typeof roundRequest>;
type Batch = { remaining: number; seen?: string[] };
export function useRound({ book, edit, m }: Props & { m: Meeting }) {
  const { cfg } = useContext(Server);
  const [engine, mode] = useState<(typeof engines)[number]>("Classique");
  const [batch, run] = useState<Batch>();
  const [error, warn] = useState(""),
    [status, info] = useState("");
  const [preview, review] = useState<Job>();
  const [proposal, propose] = useState<{ job: Job; text: string }>();
  const [waiting, busy] = useState(false);
  const expected = useRef(book);
  const request = useRef<AbortController | null>(null);
  const [limit, cap] = useState(8);
  const playing = !!batch || waiting || !!preview || !!proposal;
  function stop(message = "En pause") {
    request.current?.abort();
    request.current = null;
    busy(false);
    run(undefined);
    review(undefined);
    propose(undefined);
    info(message);
    warn("");
  }
  function append(e: Entry) {
    let following: Batch | undefined;
    edit((b) => {
      expected.current = b;
      const current = b.meetings.find((x) => x.id === m.id)!;
      current.events.push(e);
      reviewTurn(b, current, e);
      if (batch && batch.remaining > 1)
        following = {
          remaining: batch.remaining - 1,
          seen: batch.seen?.concat(e.speaker),
        };
    });
    run(following);
    info(
      following ? "Lecture en cours" : batch ? "Fin de la série" : "En pause",
    );
  }
  function speak(job: Job, text: string) {
    propose(undefined);
    append(
      nextEntry(
        book,
        m,
        job.p,
        text,
        engine === "Assisté" ? "Proposition relue" : "Improvisation IA",
      ),
    );
  }
  async function send(job: Job) {
    if (request.current) return;
    const abort = new AbortController();
    request.current = abort;
    busy(true);
    review(undefined);
    try {
      const raw = await generate(cfg, job.payload, abort.signal);
      if (abort.signal.aborted) return;
      const text = lineFromModel(m, job, raw);
      if (engine === "Assisté") propose({ job, text });
      else speak(job, text);
    } catch (e) {
      if (!abort.signal.aborted) {
        stop();
        warn((e as Error).message);
      }
    } finally {
      if (request.current === abort) {
        request.current = null;
        busy(false);
      }
    }
  }
  function advance() {
    const p = plan(book, m, batch?.seen, engine !== "Classique");
    if (!p) {
      stop(
        "Plus personne ne demande la parole. Intervenez ou changez une intention.",
      );
      return;
    }
    if (
      engine === "Classique" ||
      m.frame?.freedom === "Documentaire" ||
      p.kind === "Sortie"
    ) {
      append(nextEntry(book, m, p));
      return;
    }
    if (!cfg.model) {
      stop();
      warn("Configurez un modèle avec Connexion IA ou choisissez Classique.");
      return;
    }
    info("Réplique de " + p.c.name);
    const job = roundRequest(book, m, p, cfg);
    if (needsPreview(cfg)) review(job);
    else void send(job);
  }
  // Une annulation globale, une autre œuvre ou une sortie de la salle invalide aussi les réponses en vol.
  useLayoutEffect(() => {
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, [book, cfg]);
  useLayoutEffect(() => {
    if (expected.current !== book) {
      expected.current = book;
      if (playing) stop("Le projet a changé. Lecture interrompue.");
      return;
    }
    if (!batch || waiting || preview || proposal) return;
    const timer = setTimeout(advance, 850);
    return () => clearTimeout(timer);
  }, [batch, book, preview, proposal, waiting]);
  function start(count = 1, once = false) {
    if (playing) return;
    warn("");
    info("Lecture en cours");
    if (count === 1) advance();
    else run({ remaining: count, seen: once ? [] : undefined });
  }
  return {
    engine,
    mode,
    limit,
    cap,
    start,
    stop,
    playing,
    append,
    status,
    error,
    preview,
    send,
    proposal,
    propose,
    speak,
    waiting,
    remaining: batch?.remaining,
    turn: cast(m).filter((s) => s.present).length,
  };
}
