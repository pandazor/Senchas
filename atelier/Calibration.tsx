import { useEffect, useRef, useState } from "react";
import { type Connection, endpoint, generate } from "./inference";
import { calibration, collect, readingRequest, scoreReading } from "./integral";
type Row = { name: string; score: number; ms: number; details: string };
export function Calibration({
  cfg,
  models,
  select,
}: {
  cfg: Connection;
  models: string[];
  select: (m: string) => void;
}) {
  const choices = models.filter((x) => !/embed|rerank/i.test(x));
  const [selected, change] = useState<string[]>([]),
    [rows, report] = useState<Row[]>([]),
    [busy, running] = useState(false);
  const ref = useRef<AbortController | null>(null);
  useEffect(() => () => ref.current?.abort(), []);
  async function compare() {
    if (ref.current) return;
    const task = new AbortController();
    ref.current = task;
    running(true);
    report([]);
    try {
      for (const model of selected) {
        const start = performance.now();
        let score = 0,
          details = "";
        try {
          const raw = await generate(
            { ...cfg, model },
            { ...readingRequest({}, calibration), model },
            task.signal,
            true,
          );
          if (task.signal.aborted) return;
          const result = scoreReading(collect({}, calibration, raw));
          score = result.score;
          details =
            result.risks.join(" · ") ||
            "Personnages, signal et secret retrouvés";
        } catch (e) {
          if (task.signal.aborted) return;
          details = (e as Error).message.slice(0, 200);
        }
        const row = {
          score,
          details,
          name: model,
          ms: performance.now() - start,
        };
        report((v) =>
          [...v, row].sort((a, b) => b.score - a.score || a.ms - b.ms),
        );
      }
    } finally {
      running(false);
      ref.current = null;
    }
  }
  return (
    <details className="calibration">
      <summary>Évaluer mes modèles</summary>
      <p>
        Un appel de lecture par modèle coché, vers {endpoint(cfg).base}. Le
        serveur peut charger un autre modèle ou facturer ces essais. Seul cet
        extrait fictif est testé.
      </p>
      <blockquote>{calibration.text}</blockquote>
      {choices.map((m) => (
        <label key={m} className="row">
          <input
            type="checkbox"
            disabled={busy}
            checked={selected.includes(m)}
            onChange={(e) =>
              change(
                e.target.checked
                  ? [...selected, m]
                  : selected.filter((x) => x !== m),
              )
            }
          />
          {m}
        </label>
      ))}
      {busy ? (
        <button onClick={() => ref.current?.abort()}>
          Interrompre la comparaison
        </button>
      ) : (
        <button disabled={!selected.length} onClick={() => void compare()}>
          Envoyer le test aux modèles cochés
        </button>
      )}
      <small>
        Indice indicatif sur 5. Chaque omission, ajout ou erreur d’attribution
        coûte un point. En cas d’égalité, le plus rapide arrive en tête.
      </small>
      {rows.map((x) => (
        <p key={x.name}>
          {x.name} · {x.score}/5 · {(x.ms / 1000).toFixed(1)} s<br />
          {x.details}{" "}
          <button disabled={busy} onClick={() => select(x.name)}>
            Choisir pour la lecture
          </button>
        </p>
      ))}
    </details>
  );
}
