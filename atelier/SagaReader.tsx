import { NovelSource } from "./novelSource";
import { useContext, useState } from "react";
import { BookOpen, Feather, GitBranch } from "lucide-react";
import { type Desk } from "./WorldForms";
import { type Incident, type World, dayAt } from "./worldModel";
import { type Dossier, period } from "./plotsCore";
import { type State, personName, valid, visibleEvents } from "./society";
import { causalIndex, chronicleOf } from "./sagaHistory";
import { Tell, chapter } from "./Chronicle";
import { Combo, NumberBox, Text } from "./ui";
import { Tick } from "./Time";

export const stamp = (w: World, t: number) =>
  "An " + (1 + Math.floor(t / period(w))) + " · " + w.clock + " " + dayAt(w, t);
export function Lines({
  w,
  all,
  events,
  select,
  selected,
  from,
  until,
}: {
  w: World;
  all: Dossier[];
  events: Incident[];
  select: (id: string) => void;
  selected: string;
  from: number;
  until: number;
}) {
  const start = Math.min(...all.map((d) => d.events[0].tick), until),
    end = Math.max(...all.map((d) => d.last.tick), start + 1);
  const left = Math.max(from, start - Math.ceil((end - start) / 25)),
    right = Math.min(
      until - 1,
      Math.max(left + 1, end + Math.ceil((end - start) / 25)),
    );
  const x = (t: number) =>
    3 +
    (94 * (Math.min(right, Math.max(left, t)) - left)) /
      Math.max(1, right - left);
  const diamonds = events.filter(
    (e) =>
      e.saga?.stage === "Décision" &&
      e.kind !== "Auteur" &&
      e.tick >= left &&
      e.tick <= right,
  );
  return (
    <div className="storyStack">
      <div className="row wrap">
        <span className="eyebrow fill">Chronologie parallèle</span>
        <small>● Étape · ◆ Croisement · ┄ Sommeil</small>
      </div>
      <div className="sagaLines">
        <div className="sagaLane">
          <small>Intrigues</small>
          <div className="row">
            <small className="fill">{stamp(w, left)}</small>
            <small>{stamp(w, right)}</small>
          </div>
        </div>
        {all.map((d, i) => (
          <div className="sagaLane" key={d.id}>
            <button
              className="sagaLabel"
              onClick={() => select(d.last.id)}
              title={d.plan.title}
            >
              <small>
                {d.plan.kind} · {d.last.plot.status}
              </small>
              <span>{d.plan.title}</span>
            </button>
            <div className={"sagaPath hue" + (i % 4)}>
              {d.events.map((e, j) => {
                const next = d.events[j + 1];
                if (
                  e.tick > right ||
                  (e.tick < left && (!next || next.tick < left))
                )
                  return null;
                return (
                  <div key={e.id}>
                    {next && (
                      <i
                        className={e.plot.status === "Dormante" ? "sleep" : ""}
                        style={{
                          left: x(e.tick) + "%",
                          width: x(next.tick) - x(e.tick) + "%",
                        }}
                      />
                    )}
                    {e.tick >= left && (
                      <button
                        title={
                          stamp(w, e.tick) + " · " + e.act + " · " + e.what
                        }
                        aria-label={d.plan.title + " · " + e.act + " · " + e.at}
                        aria-pressed={e.id === selected}
                        onClick={() => select(e.id)}
                        style={{ left: x(e.tick) + "%" }}
                      />
                    )}
                  </div>
                );
              })}
              {diamonds
                .filter((e) => e.saga!.plots.includes(d.id))
                .map((e) => (
                  <button
                    key={e.id}
                    className="sagaDiamond"
                    title={stamp(w, e.tick) + " · " + e.what}
                    aria-label={e.act + " · " + d.plan.title}
                    aria-pressed={e.id === selected}
                    onClick={() => select(e.id)}
                    style={{ left: x(e.tick) + "%" }}
                  />
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Trace({
  desk: { w },
  events,
  e,
  author,
  open,
  locked,
  split,
  select,
}: {
  desk: Desk;
  events: Incident[];
  e: Incident;
  author: boolean;
  open: (id: string) => void;
  locked: boolean;
  split: (tick: number) => void;
  select: (id: string) => void;
}) {
  const index = causalIndex(events);
  const plans =
    e.saga?.plots
      .map(
        (id) =>
          events.find((k) => k.plot?.id === id && k.plot.start)?.plot?.start
            ?.title,
      )
      .filter(Boolean) || [];
  return (
    <section className="sagaFocus storyStack">
      <div className="row wrap">
        <span className="eyebrow fill">
          {stamp(w, e.tick)} · {e.act}
        </span>
        <span className="wTag">{e.result}</span>
      </div>
      <h2>{e.what}</h2>
      {author && plans.length > 0 && <b>{plans.join(" × ")}</b>}
      {author && <small>{e.why}</small>}
      {e.lines.map((l) => (
        <p key={l.speaker}>« {l.text} »</p>
      ))}
      {author && e.saga && (
        <small>
          {e.saga.reasons.join(" · ")}{" "}
          {e.saga.risk.length > 0 &&
            " · Variation du risque par intrigue " +
              e.saga.risk.map((n) => (n > 0 ? "+" : "") + n).join(" / ")}
        </small>
      )}
      {author &&
        e.legacies?.map((l, i) => (
          <p key={i}>
            {l.choice} · {l.subject} · {l.version}
          </p>
        ))}
      <div className="wGrid">
        {(
          [
            ["Pourquoi en est-on arrivé là ?", index.before],
            ["Quelles en ont été les conséquences ?", index.after],
          ] as const
        ).map(([title, map]) => (
          <div key={title} className="storyStack">
            <h3>{title}</h3>
            {map.get(e.id)?.length ? (
              map.get(e.id)!.map((k) => (
                <button
                  key={k.id}
                  className="sagaLink"
                  onClick={() => select(k.id)}
                >
                  <small>
                    {stamp(w, k.tick)} · {k.act}
                  </small>
                  {k.what}
                </button>
              ))
            ) : (
              <small>Aucun lien établi dans cette vue.</small>
            )}
          </div>
        ))}
      </div>
      {author && (
        <div className="row wrap">
          {e.meeting && (
            <button disabled={locked} onClick={() => open(e.meeting!)}>
              Revoir l’aparté
            </button>
          )}
          <button disabled={locked} onClick={() => split(e.tick)}>
            <GitBranch />
            Variante avant ce fait
          </button>
        </div>
      )}
    </section>
  );
}

export function Compose({
  desk: { w, change },
  all,
  locked,
}: {
  desk: Desk;
  all: Dossier[];
  locked: boolean;
}) {
  const [title, name] = useState(""),
    [ids, set] = useState<string[]>([]),
    [weight, rank] = useState(3);
  return (
    <details className="wBox">
      <summary>
        Composer un fil narratif · {w.saga.threads.length} personnels
      </summary>
      <div className="storyStack">
        <div className="wGrid">
          <Text label="Titre du fil" value={title} set={name} />
          <NumberBox
            label="Importance sur 5"
            value={weight}
            set={rank}
            max={5}
          />
        </div>
        <div className="sagaChecks">
          {all.map((d) => (
            <Tick
              key={d.id}
              label={d.plan.title}
              value={ids.includes(d.id)}
              set={(on) =>
                set(on ? [...ids, d.id] : ids.filter((k) => k !== d.id))
              }
            />
          ))}
        </div>
        <button
          disabled={locked || !title.trim() || !ids.length}
          onClick={() => {
            change((d) =>
              d.saga.threads.push({
                id: crypto.randomUUID(),
                title,
                importance: weight,
                plots: ids,
                since: w.tick,
              }),
            );
            name("");
            set([]);
          }}
        >
          Enregistrer ce fil
        </button>
        {w.saga.threads.map((t) => (
          <div key={t.id} className="row wrap">
            <span className="fill">
              {t.title} · {t.plots.length} intrigues
            </span>
            <button
              disabled={locked}
              onClick={() =>
                change((d) => {
                  d.saga.threads = d.saga.threads.filter((x) => x.id !== t.id);
                })
              }
            >
              Retirer le fil
            </button>
          </div>
        ))}
      </div>
    </details>
  );
}

export function Legacies({
  desk: { w, book },
  state,
  select,
}: {
  desk: Desk;
  state: State;
  select: (id: string) => void;
}) {
  const [family, set] = useState(""),
    [focus, show] = useState("");
  const all = w.log.flatMap((e) =>
    valid(e) ? e.legacies?.map((l) => ({ e, l })) || [] : [],
  );
  const rows = all.filter(
    ({ l }) =>
      (!focus || l.root === focus) &&
      (!family || [l.from, l.to].includes(family)),
  );
  return (
    <div className="storyStack">
      <h2>De main en main</h2>
      <p>
        Un héritier peut refuser une obligation tout en conservant la pièce. Les
        versions ci-dessous appartiennent à ceux qui les ont reçues.
      </p>
      <div className="wGrid">
        <Combo
          label="Dépositaire"
          options={state.lives.map((l) => [l.who, l.name])}
          blank="Tous"
          value={family}
          set={set}
        />
        <Combo
          label="Transmission"
          options={all
            .filter((x) => x.l.generation === 1)
            .map(({ e, l }) => [l.root, stamp(w, e.tick) + " · " + l.subject])}
          blank="Toutes"
          value={focus}
          set={show}
        />
      </div>
      {!rows.length && <p>Aucun legs dans cette sélection.</p>}
      <div className="sagaBooks">
        {rows.map(({ e, l }, i) => (
          <article className="wBox storyStack" key={e.id + i}>
            <span className="eyebrow">
              {stamp(w, e.tick)} · Relais {l.generation}
            </span>
            <h3>
              {personName(state, l.from, book)} →{" "}
              {l.to ? personName(state, l.to, book) : "Sans héritier"}
            </h3>
            <b>
              {l.choice} · {l.subject}
            </b>
            <p>{l.version}</p>
            <small>
              Dette {l.debts} · Réputation {l.reputation} · {l.objects.length}{" "}
              pièces
            </small>
            <div className="row wrap">
              <button
                onClick={() => {
                  set("");
                  show(l.root);
                }}
              >
                Suivre cette transmission
              </button>
              <button onClick={() => select(e.id)}>Examiner la cause</button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
export function Tomes({
  desk,
  state,
  events,
  author,
  locked,
  select,
}: {
  desk: Desk;
  state: State;
  events: Incident[];
  author: boolean;
  locked: boolean;
  select: (id: string) => void;
}) {
  const { w, change } = desk,
    [writing, write] = useState(false);
  const adapt = useContext(NovelSource);
  const info = chronicleOf(w, state, events, author, desk.book);
  const summary = (list: Incident[], privateView: boolean) =>
    chronicleOf(w, state, list, privateView, desk.book)
      .tomes.map(
        (t) =>
          "Tome " +
          (t.century + 1) +
          "\n" +
          t.chapters
            .map(
              (c) =>
                "À partir de l’an " +
                (c.year + 1) +
                " · " +
                c.title +
                "\n" +
                c.scenes
                  .map(
                    (e) =>
                      stamp(w, e.tick) +
                      " · " +
                      e.act +
                      " · " +
                      e.what +
                      " (" +
                      e.result +
                      ")",
                  )
                  .join("\n"),
            )
            .join("\n\n"),
      )
      .join("\n\n");
  const published = summary(visibleEvents(w, w.tick, "Publique", ""), false);
  return (
    <div className="storyStack">
      <h2>Des archives au roman</h2>
      <p>
        Les acteurs les plus présents ·{" "}
        {info.leaders.join(", ") || "Aucun pour le moment"}
      </p>
      <small>
        {info.births} naissances · {info.succession} successions ·{" "}
        {info.betrayals} trahisons · {info.houses.join(", ")}
      </small>
      {author && (
        <details>
          <summary>Récits sans héritier · {info.buried.length}</summary>
          {info.buried.map((k, i) => (
            <p key={i}>{k}</p>
          ))}
        </details>
      )}
      <div className="row wrap">
        <button
          className="primary"
          disabled={!published || locked}
          onClick={() => write(true)}
        >
          <Feather />
          Raconter la saga publique
        </button>
        <button disabled={!published || locked} onClick={() => adapt(w.path)}>
          <BookOpen />
          Préparer un manuscrit
        </button>
        {author && (
          <button
            disabled={!events.length || locked}
            onClick={() =>
              change((_, b) =>
                chapter(b, "Saga · " + b.title, summary(events, true)),
              )
            }
          >
            <BookOpen />
            Conserver cette version privée
          </button>
        )}
      </div>
      {writing && (
        <Tell desk={desk} summary={published} close={() => write(false)} />
      )}
      <div className="sagaBooks">
        {info.tomes.map((t) => (
          <article className="wBox storyStack" key={t.century}>
            <span className="eyebrow">
              Tome {t.century + 1} · à partir de l’an {t.century * 100 + 1}
            </span>
            {t.chapters.map((c) => (
              <div className="storyStack" key={c.year}>
                <h3>
                  Années {c.year + 1} à{" "}
                  {Math.min(c.year + 25, Math.ceil(w.tick / period(w)))} ·{" "}
                  {c.title}
                </h3>
                {c.scenes.map((e) => (
                  <button
                    className="sagaLink"
                    key={e.id}
                    onClick={() => select(e.id)}
                  >
                    <small>
                      {stamp(w, e.tick)} · {e.act} · {e.result}
                    </small>
                    {e.what}
                  </button>
                ))}
              </div>
            ))}
          </article>
        ))}
      </div>
    </div>
  );
}
