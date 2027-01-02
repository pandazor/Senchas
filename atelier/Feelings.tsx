import { useState } from "react";
import {
  type Props,
  type Card,
  type Frame,
  type Axis,
  type Change,
  sentiments,
  who,
} from "./model";
import { active, relate, atDate, serial } from "./evolutionCore";
import { numberLabel } from "./ChangeForm";
import { dateLabel, dayOf } from "./story";
import { items, Tick } from "./Time";
import { Combo } from "./ui";

export function Feelings({
  book: b,
  c,
  frame: f,
  target,
  choose,
  inspect,
}: {
  book: Props["book"];
  c: Card;
  frame: Frame;
  target?: string;
  choose: (id: string) => void;
  inspect: (row: Change) => void;
}) {
  const [axis, pick] = useState<Axis>("Confiance"),
    [uneven, filter] = useState(false);
  const people = b.cards.filter((x) => x.agent && x.id !== c.id);
  const to = people.find((p) => p.id === target) || people[0];
  if (!to)
    return <p>Créez un second personnage pour comparer leurs sentiments.</p>;
  const latest = atDate(b, f);
  const rows = active(b, f).filter(
    (r) =>
      ((r.who === c.id && r.other === to.id) ||
        (r.who === to.id && r.other === c.id)) &&
      ((r.kind === "Sentiment" && r.axis === axis) ||
        (axis === "Confiance" && r.kind === "Confiance")),
  );
  const times = [
    ...new Set([
      latest,
      ...b.timeline.map(dayOf),
      ...rows.map((r) => r.at),
      ...b.feelings
        .filter(
          (r) =>
            r.since !== undefined &&
            [c.id, to.id].includes(r.from) &&
            [c.id, to.id].includes(r.to),
        )
        .map((r) => r.since!),
    ]),
  ]
    .filter((t) => t <= latest)
    .sort((a, b) => a - b);
  const start = serial(b, times[0]),
    end = serial(b, latest);
  const px = (time: number) =>
    end === start
      ? 310
      : 30 + (560 * (serial(b, time) - start)) / (end - start);
  const series = [
    { from: c, to, color: "var(--teal)" },
    { from: to, to: c, color: "var(--gold)" },
  ].map((pair) => ({
    ...pair,
    points: times.map((time) => ({
      time,
      x: px(time),
      y:
        168 -
        30 * relate(b, pair.from.id, pair.to.id, { ...f, at: time })[axis],
    })),
  }));
  const net = people
    .map((p) => ({
      p,
      out: relate(b, c.id, p.id, f)[axis],
      back: relate(b, p.id, c.id, f)[axis],
    }))
    .filter((p) => !uneven || p.out !== p.back)
    .sort((a, b) => Math.abs(b.out - b.back) - Math.abs(a.out - a.back));
  const height = Math.max(110, net.length * 78);
  const text = (s: string) => (s.length > 17 ? s.slice(0, 16) + "…" : s);
  return (
    <div className="storyStack">
      <div className="evoGrid">
        <Combo
          label="Lien avec"
          value={to.id}
          set={choose}
          options={people.map((x) => [x.id, x.name])}
        />
        <Combo
          label="Sentiment suivi"
          value={axis}
          set={(v) => pick(v as Axis)}
          options={items([...sentiments, ...c.mind.extra])}
        />
      </div>
      <article className="storyStack">
        <div className="row wrap">
          {series.map((s) => (
            <strong style={{ color: s.color }} key={s.from.id}>
              {s.from.name} → {s.to.name} ·{" "}
              {numberLabel(relate(b, s.from.id, s.to.id, f)[axis])} / 5
            </strong>
          ))}
        </div>
        <svg
          className="evoChart"
          viewBox="0 0 612 187"
          role="img"
          aria-label={axis + " dans les deux sens"}
        >
          {[0, 1, 2, 3, 4, 5].map((v) => (
            <g key={v}>
              <text x={4} y={173 - v * 30}>
                {v}
              </text>
              <line
                x1={30}
                y1={168 - v * 30}
                x2={590}
                y2={168 - v * 30}
                stroke="var(--rule)"
              />
            </g>
          ))}
          {series.map((s, i) => (
            <g key={i}>
              <path
                d={s.points
                  .map(({ x, y }, idx) =>
                    idx ? "H" + x + " V" + y : "M" + x + " " + y,
                  )
                  .join(" ")}
                stroke={s.color}
                strokeWidth={2.5}
                strokeDasharray={i ? "6 4" : ""}
                fill="none"
              />
              {s.points.map(({ time, x, y }) => {
                const r = rows
                  .slice()
                  .reverse()
                  .find((r) => r.at === time && r.who === s.from.id);
                return (
                  <circle
                    key={time}
                    cx={x}
                    cy={y}
                    r={r ? 6 : 3}
                    fill={s.color}
                    style={{ cursor: r ? "pointer" : "default" }}
                    onClick={() => r && inspect(r)}
                  >
                    <title>
                      {s.from.name} · {dateLabel(b, time)} ·{" "}
                      {numberLabel((168 - y) / 30)} / 5 {r?.text}
                    </title>
                  </circle>
                );
              })}
            </g>
          ))}
        </svg>
        <div className="row">
          <small className="fill">{dateLabel(b, times[0])}</small>
          <small>{dateLabel(b, latest)}</small>
        </div>
        {rows.length === 0 ? (
          <small>Aucune variation validée à cette date.</small>
        ) : (
          rows.map((r) => (
            <button className="evoPoint" key={r.id} onClick={() => inspect(r)}>
              {dateLabel(b, r.at)} · {who(b, r.who)} · {r.text}
            </button>
          ))
        )}
      </article>
      <div className="row wrap">
        <h3 className="fill">Carte des liens · {axis}</h3>
        <Tick label="Écarts seulement" value={uneven} set={filter} />
      </div>
      <small>
        Chaque ligne montre ce que {c.name} ressent, puis ce que l’autre lui
        rend. Sélectionnez une ligne pour voir son histoire.
      </small>
      {net.length === 0 && <small>Aucun écart pour ce sentiment.</small>}
      {net.length > 0 && net.length <= 12 && (
        <svg
          className="evoNet"
          viewBox={"0 0 492 " + height}
          role="group"
          aria-label="Carte directionnelle"
        >
          <rect
            x="2"
            width="146"
            y={height / 2 - 22}
            height="44"
            rx="8"
            fill="var(--blue)"
            stroke={c.color}
          />
          <text x="75" y={height / 2 + 5} textAnchor="middle">
            {text(c.name)}
          </text>
          {net.map(({ p, out, back }, i) => {
            const cy = ((i + 0.5) * height) / net.length;
            return (
              <g
                key={p.id}
                role="button"
                aria-label={"Suivre " + p.name}
                tabIndex={0}
                onClick={() => choose(p.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    choose(p.id);
                  }
                }}
              >
                <title>
                  {c.name +
                    " → " +
                    p.name +
                    " · " +
                    numberLabel(out) +
                    " / 5 · Retour " +
                    numberLabel(back) +
                    " / 5"}
                </title>
                <path
                  d={
                    "M148 " +
                    (height / 2 - 8) +
                    " C240 " +
                    (height / 2 - 8) +
                    " 247 " +
                    (cy - 8) +
                    " 334 " +
                    (cy - 8)
                  }
                  fill="none"
                  stroke="var(--teal)"
                  strokeWidth={1 + out}
                  opacity={out ? 0.9 : 0.2}
                />
                <path
                  d={"M334 " + (cy - 14) + " l9 6 -9 6 z"}
                  fill="var(--teal)"
                />
                <path
                  d={
                    "M157 " +
                    (height / 2 + 8) +
                    " C240 " +
                    (height / 2 + 8) +
                    " 247 " +
                    (cy + 8) +
                    " 343 " +
                    (cy + 8)
                  }
                  fill="none"
                  stroke="var(--gold)"
                  strokeWidth={1 + back}
                  opacity={back ? 0.9 : 0.2}
                  strokeDasharray="6 4"
                />
                <path
                  d={"M157 " + (height / 2 + 2) + " l-9 6 9 6 z"}
                  fill="var(--gold)"
                />
                <rect
                  x="344"
                  y={cy - 22}
                  width="146"
                  height="44"
                  rx="8"
                  stroke={p.id === to.id ? "var(--gold)" : p.color}
                  fill="var(--blue)"
                />
                <text x="417" y={cy + 5} textAnchor="middle">
                  {text(p.name)}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      {net.map(({ p, out, back }) => (
        <button
          key={p.id}
          className="evoPair"
          aria-pressed={p.id === to.id}
          onClick={() => choose(p.id)}
        >
          <b>{p.name}</b>
          <span>→ {numberLabel(out)}</span>
          <i>
            <i style={{ width: out * 20 + "%" }} />
          </i>
          <span>← {numberLabel(back)}</span>
          <i>
            <i style={{ width: back * 20 + "%" }} />
          </i>
        </button>
      ))}
    </div>
  );
}
