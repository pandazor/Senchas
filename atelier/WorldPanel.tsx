import { ProposalScars } from "./InheritancePanel";
import { Observatory } from "./Observatory";
import { Archives } from "./Archives";
import type { Launch } from "./Journey";
import { durTitles } from "./horizonModel";
import { routes } from "./courtModel";
import { Dynasties, Decision } from "./Dynasties";
import { paths as crownPaths } from "./dynastyModel";
import { Crown } from "lucide-react";
import { FeudDecision } from "./FeudBoard";
import { pathsOfDur } from "./feudModel";
import { milestones } from "./centuries";
import { Sagas, SagaDecision, Director } from "./Sagas";
import { ScrollText, Scale } from "lucide-react";
import { Plots } from "./Plots";
import { Creation, PlotDecision } from "./PlotSettings";
import { Drama } from "lucide-react";
import { Collectives, Council } from "./Collectives";
import { Generations } from "./Generations";
import { History } from "./History";
import { Landmark, History as ClockHistory, Network } from "lucide-react";
import { snapshot, personName, elapsedYears } from "./society";
import { useState } from "react";
import {
  FastForward,
  GitBranch,
  Orbit,
  Play,
  Plus,
  ChevronRight,
  MapPin,
  Users,
  Radio,
  BookOpen,
} from "lucide-react";
import { type Book, type Props, who, freshScene } from "./model";
import { dateLabel } from "./story";
import { Library, Combo, Text, Modal, NumberBox, matches } from "./ui";
import { Tick, TimeField, items } from "./Time";
import {
  NewRun,
  People,
  Signals,
  Places,
  names,
  type Desk,
} from "./WorldForms";
import {
  type Incident,
  type World,
  dayAt,
  units,
  slots,
  span,
  policiesWorld,
  goal,
  modesWorld,
  moment,
} from "./worldModel";
import {
  worldTrack,
  advance,
  decide,
  detect,
  branchWorld,
  relayChain,
  intervene,
  obligations,
  where,
} from "./world";
import { canAddDays, installUncertain } from "./uncertain";
import { accept } from "./inference";
import { transcribe } from "./round";
import { Proposal, ModelButton } from "./WorldAI";
import "./world.css";

const policies = {
  A: "Tu arbitres chaque initiative.",
  B: "Seules les décisions majeures demandent ton accord.",
  C: "Même les décisions majeures peuvent aboutir.",
};
type Open = (id: string) => void;
const stamp = (b: Book, w: World, t = w.tick) =>
  [
    dateLabel({ ...b, clock: w.clock as Book["clock"] }, dayAt(w, t)),
    moment(w, Math.min(t, slots(w) - 1)).label,
  ]
    .filter(Boolean)
    .join(" · ");
export function WorldPanel({
  book,
  edit,
  open,
  demo,
  heirs,
  shadows,
  memoirs,
  journey,
}: Props & {
  journey: Launch;
  memoirs?: () => void;
  shadows?: () => void;
  heirs?: () => void;
  open: Open;
  demo?: () => void;
}) {
  const [war, setWar] = useState(2);
  const [crown, setCrown] = useState(0);
  const [route, setRoute] = useState(0);
  const [policy, setPolicy] = useState(0);
  const [query, filter] = useState(""),
    [selected, select] = useState(journey.path || ""),
    [adding, add] = useState(false);
  const w = book.worlds.find((v) => v.path === selected) || book.worlds[0];
  const choose = (k: string) => {
    select(k);
    add(false);
  };
  const create = () => add(true);
  const desk: Desk = {
    w,
    book,
    change: (fn, key) =>
      edit(
        (b) =>
          fn(
            b.worlds.find((v) => v.path === w.path)!,
            b,
          ),
        key,
      ),
  };
  const extend = canAddDays(book);
  return (
    <>
      <Library title="Simulations" query={query} set={filter} create={create}>
        <button onClick={create} className="block">
          <Plus />
          Nouvelle simulation
        </button>
        {book.worlds
          .filter((v) => matches(worldTrack(book, v).name, query))
          .map((v) => (
            <button
              key={v.path}
              onClick={() => choose(v.path)}
              className={"item" + (w === v ? " active" : "")}
            >
              <Orbit />
              <span>
                {worldTrack(book, v).name}
                <small>
                  {stamp(book, v)} · {v.log.length}{" "}
                  {v.log.length === 1 ? "fait" : "faits"}
                </small>
              </span>
            </button>
          ))}
        <hr />
        <button className="subtle block" disabled={!demo} onClick={demo}>
          Essayer Les jours incertains
        </button>
        <button className="subtle block" disabled={!heirs} onClick={heirs}>
          Essayer Les héritiers de Dûr
        </button>
        <button className="subtle block" disabled={!shadows} onClick={shadows}>
          Essayer Les ombres de Dûr
        </button>
        <button className="subtle block" disabled={!memoirs} onClick={memoirs}>
          Essayer Les mémoires de Dûr
        </button>
        <label className="millennium">
          Dûr · première décision
          <select
            value={policy}
            onChange={(e) => setPolicy(Number(e.target.value))}
          >
            {milestones.map((k, i) => (
              <option value={i} key={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
        <small className="demoHint">
          {durTitles[policy]} · B · climat équilibré
        </small>
        <button
          className="block"
          disabled={!journey.policy}
          onClick={() => journey.policy?.(policy)}
        >
          Simuler 1 000 ans à Dûr
        </button>
        <small className="demoHint">
          Les cicatrices de Dûr · chaque exemple ouvre un projet indépendant.
        </small>
        <label className="millennium">
          Les guerres de la couronne de Dûr
          <select value={war} onChange={(e) => setWar(+e.target.value)}>
            {routes.map((r, i) => (
              <option value={i} key={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <small className="demoHint">
          {
            [
              "Deux rives se disputent l’éducation d’un héritier.",
              "Une adoption cachée risque de diviser le conseil.",
              "Iris a le titre, Soren l’armée, Lyra les archives. À qui donner votre voix ?",
            ][war]
          }{" "}
          · B · climat équilibré
        </small>
        <button
          className="block"
          disabled={!journey.policy}
          onClick={() => journey.policy?.(2, undefined, undefined, war)}
        >
          Ouvrir les guerres · 1 000 ans
        </button>
        <label className="millennium">
          Les dynasties de Dûr
          <select value={crown} onChange={(e) => setCrown(+e.target.value)}>
            {crownPaths.map((name, i) => (
              <option value={i} key={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <small className="demoHint">
          {
            [
              "Deux époux, deux maisons et un héritier commun.",
              "Une adoption secrète et une archive à rouvrir.",
              "Un testament sépare fortune, titre et commandement.",
            ][crown]
          }{" "}
          · Mode B
        </small>
        <button
          className="block"
          disabled={!journey.policy}
          onClick={() => journey.policy?.(2, undefined, crown)}
        >
          Ouvrir les dynasties · 1 000 ans
        </button>
        <label className="millennium">
          Les vendettas de Dûr
          <select value={route} onChange={(e) => setRoute(+e.target.value)}>
            {pathsOfDur.map((name, i) => (
              <option value={i} key={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <small className="demoHint">
          Même fermeture du port, trois héritages. Climat équilibré · B par
          défaut.
        </small>
        <button
          className="block"
          disabled={!journey.policy}
          onClick={() => journey.policy?.(2, route)}
        >
          Ouvrir les vendettas · 1 000 ans
        </button>
      </Library>
      <div className="workspace world">
        {!w ? (
          <div className="content">
            <section className="wIntro storyStack">
              <span className="eyebrow">
                <Orbit /> Vie du monde
              </span>
              <h1>Entre deux rencontres</h1>
              <p>
                Choisissez les objectifs de vos personnages, puis avancez le
                temps. En mode B, la simulation s’arrête pour vous laisser
                trancher les décisions majeures.
              </p>
              <button className="primary" onClick={create}>
                <Plus />
                Créer une simulation
              </button>
              {extend && (
                <>
                  <button
                    className="primary"
                    onClick={() => edit(installUncertain)}
                  >
                    Ajouter Les jours incertains
                  </button>
                  <small>
                    Ajoute six personnages et un parcours indépendant au jour
                    10. Les parcours existants sont conservés.
                  </small>
                </>
              )}
              <div className="worldDemos">
                <h2>Découvrir Dûr</h2>
                <small>
                  Chaque exemple ouvre une copie indépendante. Vous décidez
                  quand le temps avance.
                </small>
                <div>
                  {(
                    [
                      [
                        demo,
                        "Ouvrir une copie de Dûr",
                        "Les jours incertains",
                        "Suivez les conversations et les rumeurs autour du reçu.",
                      ],
                      [
                        heirs,
                        "Simuler 30 ans à Dûr",
                        "Les héritiers de Dûr",
                        "Arbitrez les décisions des familles et préparez les successions.",
                      ],
                      [
                        shadows,
                        "Simuler 100 ans à Dûr",
                        "Les ombres de Dûr",
                        "Observez les intrigues qui naissent et se transmettent.",
                      ],
                      [
                        memoirs,
                        "Simuler 300 ans à Dûr",
                        "Les mémoires de Dûr",
                        "Suivez les croisements de plusieurs intrigues en une saga.",
                      ],
                    ] as const
                  ).map(([action, label, title, description]) => (
                    <button
                      key={title}
                      aria-label={label}
                      disabled={!action}
                      onClick={action}
                    >
                      <strong>{title}</strong>
                      <small>{description}</small>
                      <span>
                        {label} <ChevronRight />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>
        ) : (
          <Run
            key={w.path}
            desk={desk}
            select={choose}
            open={open}
            journey={journey}
            extend={
              extend
                ? () =>
                    edit((b) => {
                      installUncertain(b);
                      choose(b.worlds.at(-1)!.path);
                    })
                : undefined
            }
          />
        )}
      </div>
      {adding && (
        <Modal title="Vie du monde" close={() => add(false)}>
          <NewRun book={book} edit={edit} select={choose} />
        </Modal>
      )}
    </>
  );
}
function Run({
  desk,
  select,
  open,
  journey,
  extend,
}: {
  desk: Desk;
  select: Open;
  open: Open;
  journey: Launch;
  extend?: () => void;
}) {
  const { w, book, change } = desk;
  const [tab, go] = useState(
      w.dynasty?.court !== undefined ? "Dynasties" : "Journal",
    ),
    [person, choose] = useState(""),
    [text, write] = useState("");
  const [untilDate, setUntil] = useState<number>();
  const until = untilDate ?? w.end;
  const play = (end: number, seek = false) =>
    journey.start({ end, path: w.path, seek });
  const [arbitrating, arbitrate] = useState(false);
  const [fork, rewind] = useState<number>(),
    [name, setName] = useState("");
  const [ia, setAI] = useState<(typeof modesWorld)[number]>("Classique");
  const [proposal, offer] = useState<Incident | "initiative">();
  const [notice, info] = useState("");
  const paths = worldTrack(book, w);
  const live = snapshot(w);
  const alive = (id: string) =>
    !live.lives.some((p) => p.who === id && p.died !== undefined);
  const total = slots(w),
    done = w.tick >= total,
    busy = journey.busy || !!journey.saving,
    pending = w.pending;
  const actor =
    w.people.find((p) => p.who === person && alive(p.who)) ||
    w.people.find((p) => alive(p.who));
  const remaining = total - w.tick,
    range = Math.min(total, span(w.clock, w.start, until) * units(w));
  const run = (n: number, next = false) => {
    info("");
    if (tab !== "Dynasties" || w.dynasty?.court === undefined) go("Journal");
    if (next && n > 1536) {
      play(total, true);
      return;
    }
    change((d, b) => advance(b, d, n, next));
  };
  function split(tick: number, asBook = false) {
    arbitrate(asBook);
    if (busy) return;
    rewind(tick);
    setName(paths.name + " · Variante " + book.worlds.length);
  }
  function convert(e: Incident, type: string) {
    change((d, b) => {
      const m = b.meetings.find((k) => k.id === e.meeting);
      if (type === "Scène") {
        if (m && !e.private && transcribe(b, m, m.events)) return;
        const s = freshScene();
        s.title = e.what;
        s.body = e.act + " · " + e.result;
        for (const l of e.lines)
          s.lines.push({
            id: crypto.randomUUID(),
            speaker: b.cards.some((c) => c.id === l.speaker) ? l.speaker : "",
            line: l.text,
            fact: "",
          });
        s.participants = b.cards
          .filter((c) => [e.actor, e.target].includes(c.id))
          .map((c) => c.id);
        b.scenes.unshift(s);
      } else if (type === "Intrigue") {
        const p = d.people.find(
          (p) => p.who === (e.affair?.delegate || e.actor),
        );
        if (p) {
          const g = goal("Élucider · " + e.what);
          g.since = e.at;
          g.why = "Suite de " + stamp(book, w, e.tick);
          p.goals.push(g);
        }
      } else
        accept(
          b,
          e.actor,
          e.what,
          "Calme",
          type === "Lore" ? "Lore" : "Souvenir",
          e.at,
        );
    });
    info(
      {
        Scène: "Brouillon ajouté aux scènes.",
        Intrigue: "Objectif ajouté au personnage.",
        Lore: "Témoignage ajouté au Lore.",
        Souvenir: "Souvenir privé ajouté à la fiche.",
      }[type] || "",
    );
  }
  return (
    <>
      <div className="bar row wrap">
        <div className="fill">
          <span className="eyebrow">Vie du monde · {w.pace}</span>
          <h1>{paths.name}</h1>
        </div>
        <button onClick={() => split(w.tick)} disabled={busy}>
          <GitBranch />
          Variante
        </button>
        {extend && (
          <button onClick={extend}>Ajouter Les jours incertains</button>
        )}
      </div>
      <div className="content">
        <div
          className={
            "wLayout" +
            (["Histoire", "Intrigues", "Sagas", "Observatoire"].includes(tab)
              ? " isHistory"
              : "")
          }
        >
          <section className="wControl storyStack">
            <div className="row wrap">
              <h2 className="fill">
                {busy ? "Dernier point validé · " : ""}
                {stamp(book, w)}
                {w.society.generations
                  ? " · " + elapsedYears(w) + " ans écoulés"
                  : ""}
              </h2>
              <span className={"wTag" + (pending ? " gold" : "")} role="status">
                {pending
                  ? "À arbitrer"
                  : done
                    ? "Terminé"
                    : busy
                      ? "En cours"
                      : "En pause"}
              </span>
            </div>
            <progress max={total} value={w.tick} aria-label="Temps écoulé" />
            <div className="row">
              <small className="fill">
                {dateLabel(book, w.start)} → {dateLabel(book, w.end)}
              </small>
              <small>
                {w.tick.toLocaleString("fr")} / {total.toLocaleString("fr")}
              </small>
            </div>
            {w.plots.enabled && (
              <div className="row wrap plotShortcut">
                <button onClick={() => go("Intrigues")}>
                  <Drama />
                  Intrigues ·{" "}
                  {
                    w.log.filter((e) => e.plot?.start && e.kind !== "Auteur")
                      .length
                  }
                </button>
                <small>
                  Liberté {w.mode} · Création {w.plots.creation} ·{" "}
                  {w.plots.density}
                </small>
              </div>
            )}
            {w.saga.enabled && (
              <Director
                desk={desk}
                locked={busy || !!pending}
                go={() => go("Sagas")}
              />
            )}
            <div className="row wrap wActions">
              <button
                disabled={busy || !!pending || done}
                onClick={() => run(1)}
              >
                <ChevronRight />
                {w.pace === "Détaillé"
                  ? "Une heure"
                  : w.pace === "Quotidien"
                    ? "Une période"
                    : "Une unité"}
              </button>
              {w.society.houses.length > 0 && w.clock !== "Année" && (
                <button
                  disabled={busy || !!pending || done}
                  onClick={() => {
                    go("Journal");
                    play(
                      Math.min(
                        total,
                        w.tick +
                          units(w) *
                            (w.clock === "Date" ? 365 : w.society.yearDays),
                      ),
                    );
                  }}
                >
                  Un an
                </button>
              )}
              {units(w) > 1 && (
                <button
                  disabled={busy || !!pending || done}
                  onClick={() => run(units(w))}
                >
                  {w.clock === "Année" ? "Un an" : "Un jour"}
                </button>
              )}
              <button
                disabled={busy || !!pending || done}
                onClick={() => run(remaining, true)}
              >
                <FastForward />
                Prochain événement
              </button>
              {busy ? (
                <small>
                  {journey.saving
                    ? "Enregistrement du point de sécurité…"
                    : "Calcul en cours · commandes en haut de la fenêtre"}
                </small>
              ) : (
                <button
                  className="primary"
                  disabled={!!pending || done || range <= w.tick}
                  onClick={() => {
                    go("Journal");
                    info("");
                    play(range);
                  }}
                >
                  <Play />
                  Simuler jusqu’au {dateLabel(book, until).toLowerCase()}
                </button>
              )}
            </div>
            {pending && (
              <div className="wDecision storyStack">
                <span className="eyebrow">
                  {pending.major ? "Décision majeure" : "Proposition"} ·{" "}
                  {pending.affair || pending.saga
                    ? personName(live, pending.actor, book)
                    : who(book, pending.actor)}
                </span>
                <h3>
                  {pending.act} · {pending.what}
                </h3>
                {pending.target && (
                  <div>
                    Avec{" "}
                    {pending.affair || pending.saga
                      ? personName(live, pending.target, book)
                      : who(book, pending.target)}
                  </div>
                )}
                <small>{pending.why}</small>
                {pending.feud && (
                  <aside className="shelfNotice">
                    <strong>
                      {pending.feud.title} · {pending.feud.action}
                    </strong>
                    <p>
                      {pending.feud.outcome} {pending.feud.clauses.join(" · ")}
                    </p>
                    <small>
                      Ressentiment proposé ·{" "}
                      {pending.feud.sides
                        .map(
                          (s) =>
                            personName(live, s.house) +
                            " " +
                            s.resentment +
                            " %",
                        )
                        .join(" / ")}
                      . Refuser annule cette initiative.
                    </small>
                  </aside>
                )}
                {pending.feud && pending.feud.action !== "Ouverture" && (
                  <FeudDecision key={pending.feud.root} desk={desk} />
                )}
                {pending.court && (
                  <aside>
                    <b>
                      {pending.court.stage} ·{" "}
                      {pending.private ? "Secret" : "Public"}
                    </b>
                    <p>{pending.court.motive}</p>
                    {pending.court.evidence && (
                      <small>{pending.court.evidence}</small>
                    )}
                  </aside>
                )}
                {pending.dyn && (
                  <Decision key={pending.id} desk={desk} s={live} />
                )}
                {pending.scars && <ProposalScars rows={pending.scars} />}
                {pending.saga ? (
                  <SagaDecision desk={desk} e={pending} />
                ) : pending.plot ? (
                  <PlotDecision desk={desk} e={pending} />
                ) : (
                  pending.affair &&
                  (!pending.feud || pending.feud.action === "Ouverture") && (
                    <Council desk={desk} e={pending} pending />
                  )
                )}
                <div className="row wrap">
                  <button
                    className="primary"
                    disabled={
                      busy ||
                      (!!pending.plot?.hire &&
                        (!pending.affair?.child?.name.trim() ||
                          !pending.plot.hire.skill.trim()))
                    }
                    onClick={() => change((d, b) => decide(b, d, true))}
                  >
                    Autoriser
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => change((d, b) => decide(b, d, false))}
                  >
                    Refuser
                  </button>
                </div>
              </div>
            )}
          </section>
          <div className="wMain storyStack">
            <div className="row wrap wNav">
              {(
                [
                  ["Journal", BookOpen],
                  ["Personnages", Users],
                  ["Lieux", MapPin],
                  ["Rumeurs", Radio],
                  ["Organisations", Landmark],
                  ["Générations", Network],
                  ["Dynasties", Crown],
                  ["Histoire", ClockHistory],
                  ["Intrigues", Drama],
                  ["Sagas", ScrollText],
                  ["Mémoire", BookOpen],
                  ["Observatoire", Scale],
                ] as const
              ).map(([k, Icon]) => (
                <button
                  key={String(k)}
                  aria-pressed={tab === k}
                  disabled={
                    (!!pending || busy) &&
                    k !== "Journal" &&
                    k !== "Histoire" &&
                    k !== "Intrigues" &&
                    k !== "Sagas" &&
                    k !== "Mémoire" &&
                    k !== "Dynasties" &&
                    k !== "Observatoire"
                  }
                  onClick={() => go(String(k))}
                >
                  <Icon />
                  {String(k)}
                </button>
              ))}
            </div>
            {notice && <p role="status">{notice}</p>}
            {tab === "Dynasties" ? (
              <Dynasties
                open={open}
                desk={desk}
                locked={busy || !!pending}
                split={(tick) => split(tick, true)}
              />
            ) : tab === "Observatoire" ? (
              <Observatory
                open={open}
                desk={desk}
                locked={busy || !!pending}
                select={select}
              />
            ) : tab === "Mémoire" ? (
              <Archives desk={desk} />
            ) : tab === "Sagas" ? (
              <Sagas
                desk={desk}
                locked={busy || !!pending}
                split={split}
                open={open}
              />
            ) : tab === "Intrigues" ? (
              <Plots
                desk={desk}
                open={open}
                split={split}
                locked={busy || !!pending}
              />
            ) : tab === "Histoire" ? (
              <History desk={desk} split={split} open={open} />
            ) : tab === "Organisations" && !pending ? (
              <Collectives desk={desk} />
            ) : tab === "Générations" && !pending ? (
              <Generations desk={desk} />
            ) : tab === "Personnages" && !pending ? (
              <People desk={desk} selected={person} select={choose} />
            ) : tab === "Lieux" && !pending ? (
              <Places {...desk} />
            ) : tab === "Rumeurs" && !pending ? (
              <Signals {...desk} />
            ) : (
              <Journal
                desk={desk}
                split={split}
                open={open}
                convert={convert}
                locked={busy || !!pending}
                enhance={ia !== "Classique" ? offer : undefined}
              />
            )}
          </div>
          <div className="wSide storyStack">
            <div className="wBox storyStack">
              <h3>
                {w.society.houses.length
                  ? "Liberté des participants"
                  : "Liberté des personnages"}
              </h3>
              <div className="row wModes">
                {policiesWorld.map((k, i) => (
                  <button
                    key={k}
                    aria-pressed={w.mode === k}
                    disabled={busy}
                    onClick={() => change((d) => (d.mode = k))}
                  >
                    <b>{k}</b>
                    {["Guidé", "Équilibré", "Libre"][i]}
                  </button>
                ))}
              </div>
              <p>
                {policies[w.mode]}{" "}
                <small>Les protections individuelles restent actives.</small>
              </p>
              {w.saga.enabled && w.plots.enabled && (
                <button
                  disabled={busy || !!pending}
                  title="Appliquer le même mode aux participants, aux créations et à la direction narrative"
                  onClick={() =>
                    change((d) => {
                      const mode =
                        d.mode === "C" &&
                        d.plots.creation === "C" &&
                        d.saga.director === "C"
                          ? "B"
                          : "C";
                      d.mode = d.plots.creation = d.saga.director = mode;
                    })
                  }
                >
                  {w.mode === "C" &&
                  w.plots.creation === "C" &&
                  w.saga.director === "C"
                    ? "Revenir au mode B partout"
                    : "Passer en C pour les trois réglages"}
                </button>
              )}
              {w.era && (
                <button onClick={() => go("Observatoire")}>
                  <Scale />
                  Climat {w.era.climate.toLowerCase()} · Observatoire
                </button>
              )}
              {w.plots.enabled && (
                <Creation desk={desk} locked={busy || !!pending} />
              )}
              <details>
                <summary>Temps et réglages</summary>
                <fieldset className="storyStack" disabled={busy || !!pending}>
                  <TimeField
                    required
                    label="Simuler jusqu’au"
                    book={book}
                    value={until}
                    set={(v) =>
                      setUntil(Math.max(dayAt(w), Math.min(w.end, v ?? w.end)))
                    }
                  />
                  <TimeField
                    required
                    label="Fin du parcours"
                    book={book}
                    value={w.end}
                    set={(v) => {
                      if (
                        v !== undefined &&
                        span(w.clock, w.start, v) * units(w) >=
                          Math.max(w.tick, 1)
                      ) {
                        change((d) => (d.end = v));
                        setUntil(undefined);
                      }
                    }}
                  />
                  <NumberBox
                    label="Graine du hasard"
                    value={w.seed}
                    min={1}
                    max={9999999}
                    set={(v) => change((d) => (d.seed = v))}
                  />
                  <small>
                    Une même graine permet de rejouer les mêmes choix à
                    conditions identiques. Une autre graine change les tirages à
                    venir.
                  </small>
                  <Tick
                    label="Pause après un événement majeur"
                    value={w.pauseMajor}
                    set={(v) => change((d) => (d.pauseMajor = v))}
                  />
                </fieldset>
              </details>
            </div>
            <div className="wBox storyStack">
              <div className="row">
                <h3 className="fill">Sur place</h3>
                <small>
                  {w.people.filter((p) => p.enabled && alive(p.who)).length}{" "}
                  actifs
                </small>
              </div>
              {w.people
                .filter((p) => p.enabled && alive(p.who))
                .map((p) => (
                  <button
                    className="wPerson"
                    key={p.who}
                    disabled={busy || !!pending}
                    onClick={() => {
                      choose(p.who);
                      go("Personnages");
                    }}
                  >
                    <span>{who(book, p.who)}</span>
                    <small>
                      {w.places.find((l) => l.id === where(w, p.who))?.name ||
                        "Absent"}
                    </small>
                  </button>
                ))}
            </div>
            <details className="wBox">
              <summary>Intervenir dans le récit</summary>
              <fieldset
                className="storyStack"
                disabled={busy || !!pending || done || !actor}
              >
                <Combo
                  label="Témoin"
                  value={actor?.who || ""}
                  options={names(book, w).filter(([id]) => alive(id))}
                  set={choose}
                />
                <Text
                  label="Événement vécu"
                  value={text}
                  set={write}
                  multi
                  placeholder="Le juge demande à voir le registre."
                />
                <small>
                  Le témoin en gardera un souvenir privé. Le texte peut aussi
                  déclencher un objectif.
                </small>
                <button
                  disabled={!text.trim()}
                  onClick={() => {
                    if (!actor) return;
                    change((d, b) => intervene(b, d, actor.who, text.trim()));
                    write("");
                    go("Journal");
                  }}
                >
                  Inscrire l’événement
                </button>
              </fieldset>
            </details>
            <div className="wBox storyStack">
              <Combo
                label="Mise en voix"
                value={ia}
                options={items(modesWorld)}
                set={(v) => setAI(v as typeof ia)}
              />
              <small>
                {ia === "Classique"
                  ? "Tout se déroule localement, sans IA."
                  : "Les échanges publics peuvent être réécrits à la demande. Les variantes restent à valider."}
              </small>
              {ia !== "Classique" && <ModelButton />}
              {ia === "Immersion" && (
                <button
                  disabled={busy || !!pending || done}
                  onClick={() => offer("initiative")}
                >
                  Suggérer une initiative
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
      {fork !== undefined && (
        <Modal title="Créer une variante" close={() => rewind(undefined)}>
          <p>
            Reprendre à {stamp(book, w, fork)}{" "}
            {arbitrating
              ? "dans un projet séparé, en B, avant la décision"
              : "avec les réglages actuels"}
            . Le parcours d’origine reste disponible.
          </p>
          <Text label="Nom de la variante" value={name} set={setName} />
          <button
            className="primary"
            disabled={!name.trim() || (arbitrating && !journey.arbitrate)}
            onClick={() => {
              if (arbitrating) journey.arbitrate?.(w.path, fork, name.trim());
              else
                change((d, b) =>
                  select(branchWorld(b, d, fork, name.trim()).path),
                );
              rewind(undefined);
            }}
          >
            Créer la variante
          </button>
        </Modal>
      )}
      {proposal && (
        <Proposal
          desk={desk}
          incident={proposal === "initiative" ? undefined : proposal}
          close={() => offer(undefined)}
        />
      )}
    </>
  );
}
function Journal({
  desk,
  split,
  open,
  convert,
  locked,
  enhance,
}: {
  desk: Desk;
  split: (n: number) => void;
  open: Open;
  convert: (e: Incident, t: string) => void;
  locked: boolean;
  enhance?: (e: Incident) => void;
}) {
  const { w, book } = desk;
  const [whoFilter, person] = useState(""),
    [whereFilter, location] = useState(""),
    [group, faction] = useState(""),
    [count, limit] = useState(15),
    [major, focus] = useState(false);
  const state = snapshot(w);
  const nameOf = (id: string) =>
    state.houses.some((h) => h.id === id) ||
    state.lives.some((l) => l.who === id)
      ? personName(state, id)
      : who(book, id);
  const groups = book.cards.filter(
    (c) => c.story.members.length || state.houses.some((h) => h.id === c.id),
  );
  const list = w.log
    .slice()
    .reverse()
    .filter(
      (e) =>
        (!major || e.major) &&
        (!whoFilter ||
          [e.actor, e.target].includes(whoFilter) ||
          e.affair?.witnesses.includes(whoFilter)) &&
        (!whereFilter || whereFilter === e.place) &&
        (!group ||
          [e.actor, e.target].includes(group) ||
          groups
            .find((g) => g.id === group)
            ?.story.members.some(
              (m) =>
                [e.actor, e.target].includes(m.who) &&
                (m.start ?? -Infinity) <= e.at &&
                (m.end ?? Infinity) >= e.at,
            )),
    );
  const alert = detect(book, w);
  const paths = worldTrack(book, w);
  const delta = paths.rows.filter(
    (r) => r.kind === "Sentiment" && !w.base.includes(r.id),
  );
  return (
    <>
      <div className="wStats">
        {[
          ["Faits", list.length],
          ["Conversations", list.filter((e) => e.meeting).length],
          ["Relais", list.filter((e) => e.news).length],
          ["Décisions majeures", list.filter((e) => e.major).length],
        ].map(([k, n]) => (
          <div key={k}>
            <b>{n}</b>
            <small>{k}</small>
          </div>
        ))}
      </div>
      <details className="wBox" open={alert.length > 0 || undefined}>
        <summary>
          Bilan du parcours ·{" "}
          {alert.length
            ? alert.length +
              (alert.length > 1 ? " points" : " point") +
              " à vérifier"
            : "aucune alerte"}
        </summary>
        <div className="storyStack">
          {alert.map((v, i) => (
            <div key={i}>{v}</div>
          ))}
          {obligations(book, w).map((r) => (
            <p key={r.id}>
              {who(book, r.who)} · {r.duty} · {r.text}
              {r.due !== undefined ? " · avant " + dateLabel(book, r.due) : ""}
            </p>
          ))}
          <small>
            {delta.length} variations de sentiments. Retrouve les souvenirs et
            leurs effets dans Essai libre → Évolution en choisissant ce
            parcours.
          </small>
          {delta
            .slice(-5)
            .reverse()
            .map((r) => (
              <small key={r.id}>
                {who(book, r.who)} → {who(book, r.other || "")} · {r.axis}{" "}
                {(r.delta / 200).toLocaleString("fr", {
                  signDisplay: "always",
                })}{" "}
                · {r.text}
              </small>
            ))}
        </div>
      </details>
      <details className="wFilters">
        <summary>
          Filtrer le journal{" "}
          {list.length !== w.log.length
            ? "· " + list.length + " sur " + w.log.length
            : ""}
        </summary>
        <div className="wGrid">
          <Combo
            label="Participant"
            value={whoFilter}
            set={person}
            blank="Tous"
            options={names(book, w)}
          />
          <Combo
            label="Lieu"
            value={whereFilter}
            set={location}
            blank="Tous"
            options={w.places.map((p) => [p.id, p.name])}
          />
          <Combo
            label="Groupe"
            value={group}
            set={faction}
            blank="Tous"
            options={groups.map((g) => [g.id, g.name])}
          />
          <Tick label="Faits majeurs" value={major} set={focus} />
        </div>
      </details>
      {!list.length && (
        <div className="wBox storyStack">
          <h2>
            {w.log.length
              ? "Aucun résultat"
              : w.society.generations && w.source === "dur"
                ? "À qui reviendra le reçu de Dûr ?"
                : "Avant le premier événement"}
          </h2>
          <p>
            {w.log.length
              ? "Élargis les filtres pour retrouver les autres événements."
              : w.source === "dur" && slots(w) === 365000
                ? "La huitième caisse manque toujours. Observez ce que la première décision du dispensaire change au fil des générations. B suspend le temps pour les arbitrages. Pour une traversée autonome, passez les trois réglages en C. Ouvrez l’Observatoire pour suivre les conflits et comparer les départs."
                : w.source === "dur" && slots(w) === 109500
                  ? "Sept caisses reçues, huit expédiées. Parmi les sept pièces, un testament circule déjà. Ouvre Sagas pour suivre les transmissions. Pour parcourir les trois siècles sans arrêt, règle la liberté, la création et la direction sur C."
                  : w.society.generations &&
                      w.source === "dur" &&
                      slots(w) === 36500
                    ? "Huit caisses ont quitté le quai. Dagna n’en a signé que sept. Dans cent ans, qui aura intérêt à ce que le reçu existe encore ? Suis les projets des six organisations dans Intrigues. Pour laisser passer le siècle sans arbitrage, choisis C pour les participants et pour la création de personnages."
                    : w.society.generations && w.source === "dur"
                      ? "Dagna a signé pour sept caisses. Nélo en a expédié huit. Sur trente ans, six organisations vont se disputer la preuve. À qui Dagna confiera-t-elle le reçu ? Ouvre Organisations pour préparer les conseils et Histoire pour suivre les héritiers. Le mode B te laisse arbitrer les grands choix."
                      : w.society.houses.length > 0
                        ? "Les mandats des organisations sont prêts. Avance le temps pour réunir les conseils. Le mode B suspend le récit aux décisions majeures. Retrouve la carte et les variantes dans Histoire."
                        : w.source === "dur"
                          ? "Nélo a promis à Dagna de retrouver la huitième caisse avant la fin du jour 14. Huit personnes se croisent entre le quai, la douane, le dispensaire et la taverne. La suite dépend de leurs initiatives."
                          : "Les personnages suivent leur routine. Prépare leurs objectifs ou avance jusqu’à leur prochaine rencontre."}
          </p>
        </div>
      )}
      {list.slice(0, count).map((e) => {
        const m = book.meetings.find((m) => m.id === e.meeting);
        const place = w.places.find((p) => p.id === e.place);
        const present = book.cards.some((c) => c.id === e.actor);
        return (
          <article
            className={"wEntry storyStack" + (e.major ? " important" : "")}
            key={e.id}
          >
            <div className="row wrap">
              <small className="fill">
                {stamp(book, w, e.tick)} · {place?.name || "À distance"}
              </small>
              <span className="wTag">
                {e.kind} · {e.result}
              </span>
            </div>
            <h3>
              {nameOf(e.actor)}
              {e.target ? " → " + nameOf(e.target) : ""} · {e.act}
            </h3>
            <p>{e.what}</p>
            {e.affair && !e.saga && !e.plot && (
              <>
                <Council desk={desk} e={e} />
                {m && (
                  <button disabled={locked} onClick={() => open(m.id)}>
                    Continuer le conseil à la table ronde
                  </button>
                )}
              </>
            )}
            {e.next && <small>Nouvel objectif · {e.next.title}</small>}
            {e.news && (
              <div className="wChain">
                {who(book, relayChain(w, e)[0].actor)}
                {relayChain(w, e).map((v) => (
                  <span key={v.id}>
                    {" "}
                    → {who(book, v.target)} ({v.news?.certainty}/5)
                  </span>
                ))}
              </div>
            )}
            {e.lines.length > 0 && (
              <details>
                <summary>
                  Dialogue · {e.lines.length} répliques {e.model ? "· IA" : ""}
                </summary>
                {e.lines.map((l, i) => (
                  <p key={i}>
                    <b>{nameOf(l.speaker)}</b> · {l.text}
                  </p>
                ))}
                <div className="row wrap">
                  {m && (
                    <button disabled={locked} onClick={() => open(m.id)}>
                      Continuer à la table ronde
                    </button>
                  )}
                  {enhance &&
                    !e.private &&
                    !e.news &&
                    m?.events.length === 2 && (
                      <button disabled={locked} onClick={() => enhance(e)}>
                        Rejouer les voix
                      </button>
                    )}
                </div>
              </details>
            )}
            <details>
              <summary>Pourquoi est-ce arrivé ?</summary>
              <p>{e.why}</p>
              <small>
                Score {e.score} ·{" "}
                {e.approved
                  ? "Autorisé par l’auteur"
                  : e.kind === "Auteur"
                    ? "Intervention"
                    : "Autonome"}
              </small>
              {e.parent && (
                <p>
                  En réponse à · {w.log.find((v) => v.id === e.parent)?.what}
                </p>
              )}
              {e.alternatives.length > 0 && (
                <p>
                  Autres initiatives envisagées · {e.alternatives.join(" / ")}
                </p>
              )}
            </details>
            <details>
              <summary>Reprendre ou utiliser dans le récit</summary>
              <div className="storyStack">
                <button disabled={locked} onClick={() => split(e.tick)}>
                  <GitBranch />
                  Variante juste avant cet événement
                </button>
                <small>
                  {e.private ? "Cet événement est privé. " : ""}Scène, Lore et
                  souvenir rejoignent le projet commun. L’intrigue ajoute un
                  objectif à ce parcours uniquement.
                </small>
                <div className="row wrap">
                  {["Scène", "Lore", "Souvenir", "Intrigue"].map((t) => (
                    <button
                      key={t}
                      disabled={
                        locked ||
                        !present ||
                        (t === "Intrigue" &&
                          !w.people.some(
                            (p) => p.who === (e.affair?.delegate || e.actor),
                          ))
                      }
                      onClick={() => convert(e, t)}
                    >
                      <Plus />
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </details>
          </article>
        );
      })}
      {list.length > count && (
        <button onClick={() => limit(count + 20)}>
          Afficher les événements précédents
        </button>
      )}
    </>
  );
}
