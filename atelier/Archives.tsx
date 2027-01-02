import { useMemo, useState } from "react";
import { chronicle } from "./centuries";
import type { Desk } from "./WorldForms";
import { elapsedYears, living, snapshot, personName } from "./society";
import { dossiers, ongoing } from "./plotsCore";
import { dateLabel } from "./story";
import { Combo } from "./ui";

export function Archives({ desk: { w, book } }: { desk: Desk }) {
  const [mode, go] = useState(0),
    [who, choose] = useState(""),
    [date, setDate] = useState(""),
    [q, search] = useState(""),
    [page, move] = useState(0),
    [plot, focus] = useState("");
  const s = useMemo(() => snapshot(w), [w]),
    h = useMemo(() => chronicle(w), [w]),
    plans = useMemo(() => dossiers(w), [w]);
  const active = plans.filter(ongoing);
  const origin = who
    ? h.byActor.get(who)
    : date
      ? h.byDate.get(Number(date))
      : plot
        ? h.byPlot.get(plot)
        : w.log;
  const rows = (origin ?? [])
    .filter(
      (e) =>
        (!plot || e.plot?.id === plot || e.saga?.plots.includes(plot)) &&
        (!date || e.at === Number(date)) &&
        (mode === 2 ||
          (mode === 1
            ? e.act !== "Bilan" &&
              (e.major ||
                !!e.legacies?.length ||
                !!e.plot ||
                !!e.saga ||
                [
                  "Promesse",
                  "Succession",
                  "Héritage",
                  "Alliance",
                  "Guerre",
                ].includes(e.act))
            : elapsedYears(w) - elapsedYears(w, e.tick) <= 1 &&
              e.act !== "Bilan")) &&
        (!q ||
          (e.act + " " + e.what + " " + e.why)
            .toLocaleLowerCase()
            .includes(q.toLocaleLowerCase())),
    )
    .reverse();
  const reset = (f: (v: string) => void) => (value: string) => {
    move(0);
    f(value);
  };
  const people = s.lives.filter((l) => mode !== 0 || living(l));
  const pos = Math.min(page, Math.max(0, Math.ceil(rows.length / 30) - 1));
  return (
    <div className="storyStack">
      <span className="eyebrow">
        Mémoire du monde · vue auteur, secrets inclus
      </span>
      <div className="row wrap">
        {["Présent", "Histoire longue", "Archives intégrales"].map((k, i) => (
          <button
            key={k}
            aria-pressed={i === mode}
            onClick={() => {
              go(i);
              choose("");
              setDate("");
              focus("");
              move(0);
            }}
          >
            {k}
          </button>
        ))}
      </div>
      {mode === 0 ? (
        <>
          <p>
            Année en cours et précédente · {s.lives.filter(living).length} en
            vie · {active.length} intrigues ouvertes
          </p>
          {s.links
            .filter((l) => l.kind === "Guerre")
            .map((l, i) => (
              <small key={i}>
                Guerre · {personName(s, l.from)} et {personName(s, l.to)}
              </small>
            ))}
          {book.tracks
            .find((t) => t.id === w.path)
            ?.rows.filter(
              (r) =>
                r.kind === "Sentiment" &&
                (!who || r.who === who || r.other === who),
            )
            .slice(-5)
            .reverse()
            .map((r) => (
              <small key={r.id}>
                {personName(s, r.who, book)} · {r.axis} {r.delta} · {r.text}
              </small>
            ))}
        </>
      ) : mode === 1 ? (
        <p>
          Héritages, promesses et intrigues · {h.counts.successions} successions
          · {h.counts.alliances} alliances · {h.counts.wars} guerres
        </p>
      ) : (
        <p>
          Journal original · {s.lives.filter((l) => !living(l)).length} disparus
          · {s.houses.filter((o) => !o.enabled).length} groupes inactifs
        </p>
      )}
      <Combo
        label="Personne ou organisation"
        value={who}
        set={reset(choose)}
        blank="Toutes"
        options={[
          ...s.houses.map(
            (o) =>
              [o.id, o.name + (o.enabled ? "" : " · inactive")] as [
                string,
                string,
              ],
          ),
          ...people.map(
            (l) =>
              [l.who, l.name + (living(l) ? "" : " · disparu")] as [
                string,
                string,
              ],
          ),
        ]}
      />
      <Combo
        label="Fil d’intrigue"
        value={plot}
        set={reset(focus)}
        blank="Tous les fils"
        options={(mode === 0 ? active : plans).map((d) => [
          d.id,
          d.plan.title + " · " + dateLabel(book, d.events[0].at),
        ])}
      />
      <div className="row wrap">
        <label className="fill">
          Date exacte · valeur du calendrier
          <input
            type="number"
            value={date}
            onChange={(e) => reset(setDate)(e.target.value)}
          />
        </label>
        <label className="fill">
          Rechercher un fait
          <input value={q} onChange={(e) => reset(search)(e.target.value)} />
        </label>
      </div>
      <div className="row">
        <button disabled={!pos} onClick={() => move(pos - 1)}>
          Plus récents
        </button>
        <small className="fill">
          {rows.length} faits · page {pos + 1}
        </small>
        <button
          disabled={rows.length <= 30 * (pos + 1)}
          onClick={() => move(pos + 1)}
        >
          Plus anciens
        </button>
      </div>
      {rows.slice(pos * 30, pos * 30 + 30).map((e) => (
        <details key={e.id} className="wBox">
          <summary>
            {dateLabel(book, e.at)} · {e.act} · {e.what}
          </summary>
          <p>
            {personName(s, e.actor, book)} · {e.result} · {e.why}
          </p>
          {e.lines.map((l, i) => (
            <p key={i}>
              {personName(s, l.speaker, book)} — {l.text}
            </p>
          ))}
        </details>
      ))}
    </div>
  );
}
