import { useState } from "react";
import { GitBranch } from "lucide-react";
import type { Desk } from "./WorldForms";
import { Combo } from "./ui";
import { items, Tick } from "./Time";
import { dayAt, type Incident } from "./worldModel";
import { dateLabel } from "./story";
import { historicalViews, type View } from "./societyModel";
import {
  archiveTexts,
  elapsedYears,
  personName,
  snapshot,
  visibleEvents,
  visibleLinks,
  type State,
} from "./society";
import { Council } from "./Collectives";

const conflict = [
  "Guerre",
  "Paix",
  "Insurrection",
  "Embargo",
  "Espionnage",
  "Scission",
  "Absorption",
];
const tracks = [
  "Organisations",
  "Personnages",
  "Conflits",
  "Générations",
  "Archives",
];
const band = (e: Incident) =>
  conflict.includes(e.act)
    ? 2
    : e.kind === "Génération"
      ? 3
      : e.kind === "Archives"
        ? 4
        : e.affair
          ? 0
          : 1;
const colors = ["#e9bd7a", "#73cbbd", "#ee9985", "#a3adef", "#cf9ad2"];
function MapAt({ s, view, pov }: { s: State; view: View; pov: string }) {
  const all = visibleLinks(s, view, pov);
  const [filter, focus] = useState("");
  const key = s.houses.some((h) => h.id === filter) ? filter : "";
  const links = all.filter((l) => !key || [l.from, l.to].includes(key));
  const rows = s.houses.map((h, i) => {
    const theta = (i * 2 * Math.PI) / s.houses.length - Math.PI / 2;
    if (s.houses.length > 6)
      return { h, x: i % 2 === 0 ? 135 : 625, y: 45 + Math.floor(i / 2) * 85 };
    return {
      h,
      x: 380 + (s.houses.length > 1 ? Math.cos(theta) * 246 : 0),
      y: 175 + (s.houses.length > 1 ? Math.sin(theta) * 125 : 0),
    };
  });
  if (!rows.length) return null;
  return (
    <details className="wBox storyStack" open>
      <summary>Carte des pouvoirs · {links.length} liens</summary>
      <Combo
        label="Centrer les relations sur"
        value={key}
        blank="Toutes les organisations"
        set={focus}
        options={s.houses.map((h) => [h.id, h.name])}
      />
      {rows.length <= 12 && (
        <svg
          className="powerMap"
          viewBox={rows.length <= 6 ? "0 0 760 350" : "0 0 760 545"}
          role="img"
          aria-label="Réseau des organisations à cette date"
        >
          {links.map((l, i) => {
            const a = rows.find((p) => p.h.id === l.from),
              b = rows.find((p) => p.h.id === l.to);
            if (!a || !b) return null;
            const bend = ((i % 5) - 2) * 18;
            return (
              <path
                key={i}
                d={[
                  "M",
                  a.x,
                  a.y,
                  "Q",
                  (a.x + b.x) / 2 + bend,
                  (a.y + b.y) / 2 - bend,
                  b.x,
                  b.y,
                ].join(" ")}
                fill="none"
                stroke={
                  conflict.includes(l.kind)
                    ? colors[2]
                    : l.hidden
                      ? colors[4]
                      : colors[1]
                }
                strokeWidth="2"
                opacity=".8"
                strokeDasharray={l.hidden ? "6 4" : ""}
              >
                <title>{a.h.name + " → " + b.h.name + " · " + l.kind}</title>
              </path>
            );
          })}
          {rows.map(({ h, x, y }) => (
            <g
              key={h.id}
              transform={"translate(" + x + " " + y + ")"}
              opacity={
                !key ||
                key === h.id ||
                links.some((l) => [l.from, l.to].includes(h.id))
                  ? 1
                  : 0.5
              }
            >
              <rect
                x="-107"
                y="-25"
                width="214"
                height="50"
                rx="8"
                fill="#192434"
                stroke={h.id === key ? colors[0] : "#53637d"}
              />
              <text textAnchor="middle" fill="#fff" y="-3">
                {h.name.length > 26 ? h.name.slice(0, 24) + "…" : h.name}
              </text>
              <text textAnchor="middle" fill={colors[0]} y="15">
                {h.enabled
                  ? personName(s, h.leader).slice(0, 28)
                  : "En retrait"}
              </text>
            </g>
          ))}
        </svg>
      )}
      <div className="mapEdges">
        {links.map((l, i) => (
          <div key={i}>
            <span
              style={{
                color: conflict.includes(l.kind)
                  ? colors[2]
                  : l.hidden
                    ? colors[4]
                    : colors[1],
              }}
            >
              {l.kind}
              {l.hidden ? " · secret" : ""}
            </span>{" "}
            {personName(s, l.from)} → {personName(s, l.to)}
          </div>
        ))}
      </div>
      {!links.length && <small>Aucun lien visible à cette date.</small>}
    </details>
  );
}
export function History({
  desk,
  split,
  open,
}: {
  desk: Desk;
  split: (n: number) => void;
  open: (k: string) => void;
}) {
  const { w, book } = desk;
  const [cursor, seek] = useState(w.tick),
    [view, set] = useState<View>("Publique"),
    [person, choose] = useState(""),
    [lane, focus] = useState(""),
    [major, toggle] = useState(false),
    [selected, select] = useState(""),
    [count, limit] = useState(12),
    [reports, include] = useState(false),
    [turns, keyEvents] = useState(false);
  const t = Math.min(w.tick, cursor),
    s = snapshot(w, t);
  const choices = [
    ...s.lives.map((l) => [l.who, l.name] as [string, string]),
    ...s.houses.map((h) => [h.id, h.name] as [string, string]),
  ];
  for (const a of w.people)
    if (
      !choices.some(([k]) => k === a.who) &&
      !w.society.promotions.some((p) => p.card === a.who)
    )
      choices.push([
        a.who,
        book.cards.find((c) => c.id === a.who)?.name || "Personnage",
      ]);
  const pov = choices.some(([id]) => id === person)
    ? person
    : choices[0]?.[0] || "";
  const list = visibleEvents(w, w.tick, view, pov).filter(
    (e) =>
      (reports || e.act !== "Bilan") &&
      (e.result !== "Refus" || view === "Réelle") &&
      (!major || e.major) &&
      (!turns || !!e.affair?.mandate || e.kind === "Génération") &&
      (!lane || tracks[band(e)] === lane),
  );
  const visible = list.filter((e) => e.tick < t).reverse();
  const e = visible.find((e) => e.id === selected) || visible[0];
  const omniscient = view === "Réelle" || view === "Secrète";
  const prior = visibleEvents(w, t, view, pov).find(
    (a) => a.id === e?.parent && (a.result !== "Refus" || view === "Réelle"),
  );
  const go = (n: number) => {
    seek(n);
    select("");
  };
  const jump = (ev: Incident) => {
    seek(ev.tick + 1);
    select(ev.id);
  };
  const name = (id: string) =>
    book.cards.find((c) => c.id === id)?.name || personName(s, id);
  const stamp = (n: number) => dateLabel(book, dayAt(w, n));
  const tally = (act: string) =>
    visible.filter((x) => x.act === act && x.result === "Réussite").length;
  return (
    <div className="storyStack">
      <section className="wBox storyStack">
        <div className="row wrap">
          <h2 className="fill">Histoire · {stamp(Math.max(0, t - 1))}</h2>
          <span className="wTag">{elapsedYears(w, t)} ans écoulés</span>
          <button onClick={() => go(w.tick)}>Aujourd’hui</button>
        </div>
        <div className="wGrid">
          <Combo
            label="Lecture de l’histoire"
            options={items(historicalViews)}
            value={view}
            set={(k) => set(k as View)}
          />
          {view === "Point de vue" && (
            <Combo
              label="Regard de"
              value={pov}
              options={choices}
              set={choose}
            />
          )}
          <Combo
            label="Filtrer la fresque"
            value={lane}
            options={items(tracks)}
            blank="Toutes les pistes"
            set={focus}
          />
          <Tick
            label="Mandats et lignées uniquement"
            value={turns}
            set={keyEvents}
          />
          <Tick
            label="Inclure les bilans annuels"
            value={reports}
            set={include}
          />
          <Tick label="Événements majeurs" value={major} set={toggle} />
        </div>
        {w.society.generations && (
          <div className="wStats">
            {["Naissance", "Adoption", "Succession", "Décès"].map((k) => (
              <div key={k}>
                <b>{tally(k)}</b>
                {k === "Décès" ? k : k + "s"}
              </div>
            ))}
          </div>
        )}
        <div className="fresco">
          {tracks.map((label, i) => {
            const groups = new Map<number, Incident[]>();
            for (const a of list)
              if (band(a) === i) {
                const n = Math.floor((a.tick / Math.max(1, w.tick)) * 58);
                const group = groups.get(n) || [];
                group.push(a);
                groups.set(n, group);
              }
            return (
              <div className="frescoLane" key={label}>
                <small style={{ color: colors[i] }}>{label}</small>
                <div>
                  {[...groups].map(([n, group]) => {
                    const a = group.at(-1)!;
                    return (
                      <button
                        key={n}
                        title={
                          stamp(a.tick) +
                          " · " +
                          a.what +
                          " (" +
                          group.length +
                          ")"
                        }
                        onClick={() => jump(a)}
                        aria-label={label + " · " + stamp(a.tick)}
                        style={{
                          left: (n / 58) * 98 + "%",
                          background: colors[i],
                          height: Math.min(24, 7 + group.length * 2),
                          opacity: a.tick < t ? 1 : 0.35,
                        }}
                      />
                    );
                  })}
                  <i style={{ left: (100 * t) / Math.max(1, w.tick) + "%" }} />
                </div>
              </div>
            );
          })}
          <div className="frescoLane">
            <small>Revenir au</small>
            <input
              type="range"
              min="0"
              max={w.tick}
              value={t}
              aria-label="Date de la fresque"
              onChange={(ev) => go(Number(ev.target.value))}
            />
          </div>
        </div>
        <div className="row">
          <small className="fill">
            {stamp(0)} · {visible.length} faits visibles
          </small>
          <small>{stamp(w.tick - 1 < 0 ? 0 : w.tick - 1)}</small>
        </div>
      </section>
      <div className="historyGrid">
        <div className="storyStack">
          {e ? (
            <section className="wEntry important storyStack">
              <span className="eyebrow">
                {w.society.generations
                  ? "An " + (elapsedYears(w, e.tick) + 1) + " · "
                  : ""}
                {stamp(e.tick)} · {e.act} · {e.result}
              </span>
              <h2>{e.what}</h2>
              <p>
                {name(e.actor)}
                {e.target ? " → " + name(e.target) : ""}
              </p>
              {omniscient && (
                <>
                  <small>{e.why}</small>
                  {e.affair && (
                    <>
                      {!e.plot && !e.saga && <Council desk={desk} e={e} />}
                      <small>
                        Témoins ·{" "}
                        {e.affair.witnesses.map(name).join(", ") || "aucun"}
                      </small>
                    </>
                  )}
                  {e.meeting && (
                    <button onClick={() => open(e.meeting!)}>
                      Revoir la rencontre
                    </button>
                  )}
                </>
              )}
              {!omniscient &&
                e.affair?.outcome &&
                e.result === "Réussite" &&
                e.kind === "Génération" && <p>{e.affair.outcome}</p>}
              {prior && (
                <button
                  onClick={() => {
                    focus("");
                    toggle(false);
                    include(true);
                    keyEvents(false);
                    jump(prior);
                  }}
                >
                  Remonter au fait précédent · {prior.what}
                </button>
              )}
              <button onClick={() => split(e.tick)}>
                <GitBranch />
                Créer une variante avant ce fait
              </button>
            </section>
          ) : (
            <p className="wBox">
              Aucun événement visible à cette date. Avance la simulation ou
              élargis le filtre.
            </p>
          )}
          <div className="wBox storyStack">
            <h3>Chronique</h3>
            {visible.slice(0, count).map((a) => (
              <button
                className="chronicle"
                aria-pressed={a.id === e?.id}
                key={a.id}
                onClick={() => jump(a)}
              >
                <small style={{ color: colors[band(a)] }}>
                  {stamp(a.tick)} · {a.act}
                </small>
                {a.what}
              </button>
            ))}
            {count < visible.length && (
              <button onClick={() => limit(count + 24)}>
                Voir les faits plus anciens
              </button>
            )}
          </div>
        </div>
        <div className="storyStack">
          <MapAt s={s} view={view} pov={pov} />
          {view === "Point de vue" && (
            <section className="wBox storyStack">
              <h3>Archives accessibles</h3>
              {archiveTexts(w, t, pov).map((text, i) => (
                <p key={i}>{text}</p>
              ))}
            </section>
          )}
          {omniscient &&
            s.houses.map((h) => (
              <details key={h.id} className="wBox storyStack">
                <summary>
                  {h.name} · {h.population.toLocaleString("fr")} personnes
                </summary>
                <p>
                  {h.system} · {personName(s, h.leader)}
                </p>
                <small>
                  {Object.entries(h.stock)
                    .map(([k, n]) => k + " " + n)
                    .join(" · ")}
                </small>
                {h.records.map((r) => (
                  <div key={r.id}>
                    <b>{r.title}</b>
                    <p>
                      {r.lost ? "Document perdu" : r.historical || r.public}
                    </p>
                    {r.truth && <small>Note d’auteur · {r.truth}</small>}
                  </div>
                ))}
              </details>
            ))}
        </div>
      </div>
    </div>
  );
}
