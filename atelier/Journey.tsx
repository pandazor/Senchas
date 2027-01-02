import { useEffect, useRef, useState } from "react";
import type { Book } from "./model";
import type { Progress, Request, Status, Order, Slice } from "./passage";
import { elapsedYears } from "./society";
import { setPending } from "./desktop";

declare const __SILLAGE_WORKER__: string;
export type Job = Request & { book: Book };
export type Launch = {
  path?: string;
  busy: boolean;
  saving?: boolean;
  start: (r: Request) => void;
  arbitrate?: (path: string, tick: number, title: string) => void;
  policy?: (
    i: number,
    vendetta?: number,
    dynasty?: number,
    court?: number,
  ) => void;
};

export function Journey({
  job,
  save,
  exit,
}: {
  job: Job;
  save: (slice: Slice) => void;
  exit: (order?: Order, error?: boolean) => void;
}) {
  const ref = useRef<Worker | null>(null),
    callbacks = useRef({ save, exit });
  callbacks.current = { save, exit };
  const [p, show] = useState<Progress>(),
    [waiting, wait] = useState(false),
    [at, checkpoint] = useState<number>();
  const w = job.book.worlds.find((x) => x.path === job.path)!;
  useEffect(() => {
    let active = true;
    const url = URL.createObjectURL(
      new Blob([__SILLAGE_WORKER__], { type: "text/javascript" }),
    );
    const fail = () => {
      if (active) callbacks.current.exit(undefined, true);
    };
    try {
      const worker = (ref.current = new Worker(url));
      worker.onerror = worker.onmessageerror = fail;
      worker.onmessage = ({ data }: MessageEvent<Status>) => {
        if (!active) return;
        if (data.progress) show(data.progress);
        if (data.slice) {
          try {
            callbacks.current.save(data.slice);
            checkpoint(data.slice.tick);
          } catch {
            fail();
            return;
          }
          if (data.order) wait(false);
        }
        if (data.finished) callbacks.current.exit(data.order);
      };
      worker.postMessage({
        book: job.book,
        request: { path: job.path, end: job.end, seek: job.seek },
      });
      setPending(true);
    } catch {
      fail();
    }
    return () => {
      active = false;
      ref.current?.terminate();
      URL.revokeObjectURL(url);
    };
  }, [job]);
  const tick = p?.tick ?? w.tick;
  const fraction = (tick - w.tick) / Math.max(1, job.end - w.tick);
  const years = elapsedYears(w, job.end);
  return (
    <section className="voyage" aria-label="Progression de la simulation">
      <div>
        <strong>
          {years
            ? "An " + (p?.years ?? elapsedYears(w)) + " / " + years
            : "Simulation"}{" "}
          · {Math.floor(fraction * 100)} %
        </strong>
        <progress value={fraction} max={1} aria-label="Avancement du calcul" />
        <small>
          {p ? (
            <>
              {" "}
              {p.seconds.toFixed(1)} s · reste estimé{" "}
              {Math.ceil((p.seconds * (1 - fraction)) / fraction)} s
            </>
          ) : (
            "Préparation du monde…"
          )}
        </small>
      </div>
      <div className="fill">
        <b>{(p?.facts ?? w.log.length).toLocaleString("fr")} faits</b>
        {p && (
          <>
            {" "}
            · {p.living} en vie sur {p.population} personnes · {p.groups}{" "}
            organisations · {p.plots} intrigues actives
          </>
        )}
        <small>
          Lecture seule pendant le calcul.{" "}
          {at !== undefined
            ? "Dernier point transmis à la bibliothèque au pas " + at + "."
            : "Examinez pour reprendre la main."}
        </small>
      </div>
      <div className="row wrap">
        {(["Pause", "Examiner", "Sauvegarder", "Arrêter"] as const).map(
          (cmd, i) => (
            <button
              key={cmd}
              disabled={waiting}
              title={
                [
                  "Conserver les faits et suspendre ici",
                  "Suspendre et ouvrir le parcours",
                  "Enregistrer le point actuel et poursuivre",
                  "Terminer le calcul en conservant les faits acquis",
                ][i]
              }
              onClick={() => {
                wait(true);
                ref.current?.postMessage(cmd);
              }}
            >
              {cmd}
            </button>
          ),
        )}
      </div>
    </section>
  );
}
