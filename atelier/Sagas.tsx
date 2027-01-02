import { useState } from "react";
import {
  ScrollText,
  Diamond,
  LibraryBig,
  Archive,
  Network,
  GitFork,
} from "lucide-react";
import { type Desk } from "./WorldForms";
import { type Incident, type World, slots } from "./worldModel";
import { Combo, NumberBox, Text } from "./ui";
import { items, Tick } from "./Time";
import { crossings } from "./sagaModel";
import { snapshot, visibleEvents, personName } from "./society";
import { type View, historicalViews } from "./societyModel";
import { dossiers, period } from "./plotsCore";
import { matchesFor } from "./sagasCore";
import { threads, generations, participants } from "./sagaHistory";
import { where } from "./world";
import { objectsAt } from "./relics";
import { Trace, Lines, Legacies, Tomes, Compose, stamp } from "./SagaReader";
import { SagaObjects } from "./SagaObjects";
import "./sagas.css";

export function Director({
  desk: { w, change },
  go,
  locked,
}: {
  desk: Desk;
  go: () => void;
  locked: boolean;
}) {
  return (
    <div className="row wrap sagaControl">
      <button onClick={go}>
        <ScrollText />
        Sagas ·{" "}
        {
          w.log.filter(
            (e) => e.saga?.stage === "Décision" && e.kind !== "Auteur",
          ).length
        }
      </button>
      <label className="fill">
        Direction narrative
        <select
          disabled={locked}
          value={w.saga.director}
          onChange={(e) =>
            change((d) => {
              d.saga.director = e.target.value as World["saga"]["director"];
            })
          }
        >
          <option value="A">A · Simulation pure</option>
          <option value="B">B · Suggestions à valider</option>
          <option value="C">C · Direction autonome</option>
        </select>
      </label>
    </div>
  );
}
export function SagaDecision({
  desk: { w, change },
  e,
}: {
  desk: Desk;
  e: Incident;
}) {
  const z = e.saga!,
    ds = dossiers(w);
  return (
    <div className="storyStack">
      {z.stage === "Occasion" ? (
        <>
          <h3>Occasion de croisement</h3>
          {z.plots.map((id) => (
            <span key={id}>{ds.find((d) => d.id === id)?.plan.title}</span>
          ))}
          <Combo
            label="Nature du rapprochement"
            options={items(crossings)}
            value={z.relation}
            set={(v) =>
              change((d) => {
                d.pending!.act = v;
                d.pending!.saga!.relation = v as typeof z.relation;
              })
            }
          />
          <Text
            label="Note de mise en scène · auteur"
            value={e.why}
            set={(v) => change((d) => (d.pending!.why = v), "saga-note")}
          />
          <small>
            Autoriser crée une occasion. Avance ensuite d’une unité pour
            connaître le choix des intéressés. Les motifs et ta note restent
            privés.
          </small>
        </>
      ) : (
        <p>
          {z.stage === "Objet"
            ? "Cette découverte ajoutera une trace datée."
            : "Les protagonistes ont fait leur choix."}
        </p>
      )}
    </div>
  );
}
const tabs = [
  ["Frise", Network],
  ["Croisements", Diamond],
  ["Pièces", Archive],
  ["Héritages", GitFork],
  ["Tomes", LibraryBig],
] as const;
export function Sagas({
  desk,
  locked,
  split,
  open,
}: {
  desk: Desk;
  locked: boolean;
  split: (n: number) => void;
  open: (s: string) => void;
}) {
  const { w, book, change } = desk;
  const [tab, go] = useState("Frise"),
    [view, show] = useState<View>("Réelle"),
    [pov, as] = useState(""),
    [selected, select] = useState("");
  const [actor, pick] = useState(""),
    [generation, limit] = useState(""),
    [object, trace] = useState(""),
    [theme, filter] = useState(""),
    [plot, focus] = useState("");
  const [since, start] = useState(1),
    [through, end] = useState(0),
    [offset, page] = useState(0);
  const year = period(w),
    max = Math.max(1, Math.ceil(w.tick / year)),
    s = snapshot(w);
  const who: [string, string][] = [
    ...s.lives.map((p) => [p.who, p.name] as [string, string]),
    ...s.houses.map((h) => [h.id, h.name] as [string, string]),
  ];
  for (const a of w.people)
    if (!who.some(([id]) => id === a.who))
      who.push([
        a.who,
        book.cards.find((c) => c.id === a.who)?.name || "Personnage",
      ]);
  const omni = view === "Réelle" || view === "Secrète",
    observer = pov || who[0]?.[0] || "";
  const events = visibleEvents(w, w.tick, view, observer).filter(
    (e) => e.kind !== "Auteur",
  );
  const seen = new Set(events.map((e) => e.id)),
    all = dossiers(w);
  // A public event may be a resolution of a secret plan. It never gives access to its original brief.
  const ds = all.flatMap((d) => {
    const steps = d.events.filter((e) => seen.has(e.id));
    if (!steps.length || (!omni && !seen.has(d.events[0].id))) return [];
    return [{ ...d, events: steps, last: steps.at(-1)! }];
  });
  const visibleIds = new Set(ds.map((d) => d.id));
  const themes = omni ? threads(w, ds) : [],
    gen = generations(s),
    objects = omni ? objectsAt(w) : [],
    from = (since - 1) * year,
    until = Math.min(w.tick, (through || max) * year);
  const history = events.filter((e) => e.tick >= from && e.tick < until);
  const linked = history.filter((e) => e.saga?.stage === "Décision");
  const hits = ds
    .filter((d) => {
      const keys = participants(d);
      return (
        (!actor || keys.includes(actor)) &&
        (!plot || plot === d.id) &&
        (!theme || themes.find((t) => t.id === theme)?.plots.includes(d.id)) &&
        (!generation || keys.some((k) => gen.get(k) === +generation)) &&
        (!object ||
          linked.some(
            (e) => e.saga!.object === object && e.saga!.plots.includes(d.id),
          ) ||
          objects
            .find((o) => o.id === object)
            ?.subjects.some((k) => keys.includes(k))) &&
        d.events[0].tick < until &&
        d.last.tick >= from
      );
    })
    .sort((a, b) => b.last.tick - a.last.tick);
  const first = Math.min(
      offset,
      Math.max(0, Math.floor((hits.length - 1) / 8) * 8),
    ),
    shown = hits.slice(first, first + 8);
  const chosen = events.find((e) => e.id === selected);
  const crossings = linked
    .filter(
      (e) =>
        (!actor && !generation && !object && !theme && !plot) ||
        e.saga!.plots.some((k) => hits.some((d) => d.id === k)),
    )
    .reverse();
  const current =
    chosen ||
    crossings.find((e) =>
      e.saga!.plots.some((k) => shown.some((d) => d.id === k)),
    ) ||
    shown[0]?.last;
  const peek = (id: string) => {
    select(id);
    go("Frise");
  };
  const candidates =
    view === "Réelle" && tab === "Croisements" && w.tick < slots(w)
      ? matchesFor(book, w, s, all, where)
      : [];
  const reset = () => {
    pick("");
    limit("");
    trace("");
    filter("");
    focus("");
    page(0);
    start(1);
    end(0);
    select("");
  };
  return (
    <div className="saga storyStack">
      <div className="plotHeader">
        <div>
          <span className="eyebrow">Vie du monde · Sagas</span>
          <h2>Les fils du récit</h2>
        </div>
        <Combo
          label="Lecture de la saga"
          options={items(historicalViews)}
          value={view}
          set={(v) => {
            show(v as View);
            reset();
            go("Frise");
          }}
        />
        {view === "Point de vue" && (
          <Combo
            label="Témoin de la saga"
            options={who}
            value={observer}
            set={(k) => {
              as(k);
              reset();
            }}
          />
        )}
      </div>
      {omni && (
        <details className="wBox" open={!w.saga.enabled || undefined}>
          <summary>
            Direction narrative ·{" "}
            {w.saga.enabled ? w.saga.director : "inactive"}
          </summary>
          <fieldset className="storyStack" disabled={locked}>
            <Tick
              label="Activer les sagas"
              value={w.saga.enabled}
              set={(v) =>
                change((d) => {
                  d.saga.enabled = v;
                  if (v) d.plots.enabled = true;
                })
              }
            />
            <p>
              En A, observe les liens existants. En B, accepte, modifie ou
              refuse les occasions proposées. En C, les occasions se présentent
              seules. Les participants peuvent toujours refuser un accord.
            </p>
            <small>
              La liberté des participants et la création de personnages gardent
              leurs propres règles. Pour traverser toute la période sans
              arbitrage, choisis C pour les trois réglages et retire les pauses
              sur événement majeur.
            </small>
            {!w.plots.enabled && (
              <small>
                Les rapprochements demandent des intrigues actives. Activer les
                sagas active aussi les intrigues.
              </small>
            )}
            <NumberBox
              label="Années entre deux occasions"
              min={1}
              max={50}
              value={w.saga.spacing}
              set={(n) => change((d) => (d.saga.spacing = n))}
            />
          </fieldset>
        </details>
      )}
      <div className="row wrap sagaNav">
        {tabs.map(([name, Icon]) =>
          !omni && ["Pièces", "Héritages"].includes(name) ? null : (
            <button
              key={name}
              aria-pressed={name === tab}
              onClick={() => go(name)}
            >
              <Icon />
              {name}
            </button>
          ),
        )}
      </div>
      {tab === "Pièces" && omni ? (
        <SagaObjects desk={desk} locked={locked || !w.saga.enabled} />
      ) : tab === "Héritages" && omni ? (
        <Legacies desk={desk} state={s} select={peek} />
      ) : tab === "Tomes" ? (
        <Tomes
          desk={desk}
          state={s}
          events={history}
          author={omni}
          locked={locked}
          select={peek}
        />
      ) : (
        <>
          <div className="wStats">
            {[
              [hits.length, "Intrigues"],
              [crossings.length, "Croisements"],
              [
                history.filter((e) => e.act === "Succession").length,
                "Successions",
              ],
              [max, "Années entamées"],
            ].map(([n, k]) => (
              <div key={k}>
                <b>{n}</b>
                <small>{k}</small>
              </div>
            ))}
          </div>
          {omni && themes.some((t) => t.id.startsWith("saga-")) && (
            <div className="storyStack">
              <Combo
                label="Explorer une saga"
                value={theme.startsWith("saga-") ? theme : ""}
                blank="Toutes les sagas"
                options={themes
                  .filter((t) => t.id.startsWith("saga-"))
                  .map((t) => [
                    t.id,
                    t.title + " · " + t.plots.length + " intrigues",
                  ])}
                set={(v) => {
                  reset();
                  filter(v);
                }}
              />
              <small>
                Un reçu transmis, un même événement déclencheur ou un croisement
                relie ces intrigues. Sélectionne une étape ou un losange pour en
                suivre les causes.
              </small>
            </div>
          )}
          <details className="wBox">
            <summary>Filtrer les intrigues et la période</summary>
            <div
              className="sagaFields"
              onChange={() => {
                page(0);
                select("");
              }}
            >
              <Combo
                label="Personnage ou maison"
                value={actor}
                set={pick}
                options={who}
                blank="Tous"
              />
              <Combo
                label="Génération"
                value={generation}
                set={limit}
                blank="Toutes"
                options={items(
                  [...new Set(gen.values())].sort((a, b) => a - b).map(String),
                )}
              />
              <Combo
                label="Intrigue suivie"
                value={plot}
                set={focus}
                options={ds.map((d) => [d.id, d.plan.title])}
                blank="Toutes"
              />
              {omni && (
                <>
                  <Combo
                    label="Fil ou thème"
                    value={theme}
                    set={filter}
                    options={themes.map((t) => [
                      t.id,
                      t.title + " · " + t.importance + "/5",
                    ])}
                    blank="Tous"
                  />
                  <Combo
                    label="Pièce liée"
                    value={object}
                    set={trace}
                    options={objects.map((o) => [o.id, o.title])}
                    blank="Toutes"
                  />
                </>
              )}
              <NumberBox
                label="De l’année"
                value={since}
                set={(n) => start(n)}
                min={1}
                max={through || max}
              />
              <NumberBox
                label="À l’année"
                value={through || max}
                set={(n) => end(n)}
                min={since}
                max={max}
              />
              <button onClick={reset}>Tout afficher</button>
            </div>
          </details>
          {tab === "Croisements" ? (
            <>
              {view === "Réelle" && w.tick < slots(w) && (
                <section className="wBox storyStack">
                  <h3>Rapprochements possibles · auteur</h3>
                  {!candidates.length && (
                    <p>
                      Il faut deux intrigues indépendantes et un point commun.
                      Les rapprochements déjà tentés sont écartés.
                    </p>
                  )}
                  {candidates.map((p) => (
                    <article key={p.x.id + p.y.id}>
                      <b>
                        {p.x.plan.title} × {p.y.plan.title}
                      </b>
                      <p>{p.reasons.join(" · ")}</p>
                      <small>
                        {p.channel || "Aucun contact plausible pour le moment"}
                      </small>
                    </article>
                  ))}
                </section>
              )}
              <div className="sagaBooks">
                {crossings.map((e) => (
                  <button
                    className="sagaLink"
                    key={e.id}
                    onClick={() => peek(e.id)}
                  >
                    <small>
                      ◆ {stamp(w, e.tick)} · {e.act}
                    </small>
                    {e.what}
                    <small>
                      {e
                        .saga!.plots.filter((id) => visibleIds.has(id))
                        .map((k) => ds.find((d) => d.id === k)?.plan.title)
                        .join(" × ")}
                    </small>
                  </button>
                ))}
              </div>
              {!crossings.length && (
                <p>Aucun croisement visible dans cette période.</p>
              )}
            </>
          ) : (
            <>
              {shown.length ? (
                <>
                  <Lines
                    w={w}
                    all={shown}
                    events={history}
                    selected={current?.id || ""}
                    select={select}
                    from={from}
                    until={until}
                  />
                  {hits.length > 8 && (
                    <div className="row wrap">
                      <button
                        disabled={first === 0}
                        onClick={() => {
                          page(first - 8);
                          select("");
                        }}
                      >
                        Plus récentes
                      </button>
                      <small>
                        {first + 1} à {first + shown.length} sur {hits.length}
                      </small>
                      <button
                        disabled={first + 8 >= hits.length}
                        onClick={() => {
                          page(first + 8);
                          select("");
                        }}
                      >
                        Plus anciennes
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <section className="wBox storyStack">
                  <h3>
                    {w.tick
                      ? "Aucune intrigue visible ici"
                      : "Avant le premier croisement"}
                  </h3>
                  <p>
                    {!w.tick && omni
                      ? "Avance le temps pour voir apparaître les fils du récit. Consulte les pièces et leurs détenteurs avant de lancer la simulation."
                      : "Essaie une autre période ou un autre point de vue."}
                  </p>
                  {!w.tick && omni && (
                    <div className="sagaBooks">
                      {w.plots.drives.map((d) => (
                        <div className="sagaSeed" key={d.id}>
                          <small>
                            {personName(s, d.owner, book)} · {d.motive}
                          </small>
                          <p>{d.title}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
              {current && (
                <Trace
                  desk={desk}
                  events={events}
                  e={current}
                  author={omni}
                  select={select}
                  split={split}
                  open={open}
                  locked={locked}
                />
              )}
              {omni && <Compose desk={desk} all={ds} locked={locked} />}
            </>
          )}
        </>
      )}
      {w.tick >= slots(w) && (
        <small>
          Ce parcours est terminé. Une variante permet de repartir avant un
          tournant.
        </small>
      )}
    </div>
  );
}
