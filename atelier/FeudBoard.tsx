import { useMemo, useState } from "react";
import { affairs, caseKey, proposeCase, optionsFor } from "./feuds";
import { attitudes, terms, steps, type Initiative } from "./feudModel";
import {
  type State,
  personName,
  valid,
  elapsedYears,
  roster,
  age,
  rule,
  citizen,
} from "./society";
import { type Incident, slots, shift, span } from "./worldModel";
import type { Desk } from "./WorldForms";
import { drive } from "./plotModel";
import { eligible, reunion } from "./inheritance";
import { makeSaga } from "./historyBook";
import "./feuds.css";

const meters = {
  resentment: "Ressentiment",
  revenge: "Désir de vengeance",
  trust: "Confiance",
  talk: "Dialogue",
  reliability: "Fidélité du récit",
  influence: "Influence",
} as const;
const filters = [
  "Toutes",
  "En cours",
  "Résolues",
  "Guerres relancées",
] as const;
export function FeudBoard({
  desk: { w, book, change },
  state: s,
  locked,
  open,
  jump,
  tick,
  root,
  group,
}: {
  desk: Desk;
  state: State;
  locked: boolean;
  open: (id: string) => void;
  jump: (e: Incident) => void;
  tick: number;
  root: string;
  group: string;
}) {
  const [chosen, pick] = useState(""),
    [filter, show] = useState<(typeof filters)[number]>("Toutes"),
    [term, ask] = useState<(typeof terms)[number]>("Excuses publiques"),
    [note, set] = useState(""),
    [attitude, prefer] = useState<(typeof attitudes)[number]>("Libre");
  const view = useMemo(() => {
    const v = affairs(w, tick);
    const wars = w.log.filter(
      (e) =>
        e.tick < tick &&
        !e.private &&
        valid(e) &&
        e.history?.stage === "Guerre" &&
        e.history.feud,
    );
    const causes = new Set(wars.map((e) => e.history!.feud));
    return { v, wars, causes };
  }, [w, tick]);
  const { v, wars, causes } = view;
  const name = (key: string) => personName(s, key, book);
  const ended = w.tick >= slots(w);
  const futureEnd = shift(
    w.clock,
    w.end,
    w.clock === "Année" ? 1 : w.clock === "Date" ? 365 : w.society.yearDays,
  );
  if (!w.era?.feuds)
    return (
      <article className="ohFocus">
        <h3>Transmettre les affaires familiales</h3>
        <p>
          Les prochains conflits pourront donner lieu à des enquêtes, des pactes
          et des représailles. Le journal existant restera intact. Créez une
          variante depuis le menu Projet pour comparer les avenirs.
        </p>
        {ended && (
          <p>
            La simulation est terminée. L’activation ajoute un an au calendrier.
            Vous pourrez avancer ensuite avec « Un an » ou choisir une autre fin
            dans « Temps et réglages ».
          </p>
        )}
        <label>
          Attitude des maisons
          <select
            value={attitude}
            onChange={(e) => prefer(e.target.value as typeof attitude)}
          >
            {attitudes.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <button
          disabled={
            locked ||
            (ended && !span(w.clock, w.start, futureEnd)) ||
            !w.era?.scars?.upheavals
          }
          onClick={() =>
            change((d, b) => {
              if (!d.era) return;
              if (ended) d.end = futureEnd;
              if (b.format < 16) b.format = 16;
              d.era.feuds = attitude;
              d.mode = d.plots.creation = d.saga.director = "B";
            })
          }
        >
          {ended
            ? "Prolonger d’un an et activer les affaires en B"
            : "Activer les affaires en mode B"}
        </button>
        {!w.era?.scars?.upheavals && (
          <p>Activez « Bouleversements personnels » dans les réglages.</p>
        )}
      </article>
    );
  const list = [...v.latest.values()]
    .map((e) => e.feud!)
    .filter(
      (f) =>
        (!group || f.sides.some((t) => t.house === group)) &&
        (!root || root === f.root),
    )
    .sort((a, b) => b.year - a.year);
  const subset = list.filter(
    (f) =>
      filter === "Toutes" ||
      (filter === "Guerres relancées"
        ? causes.has(f.root)
        : f.closed === (filter === "Résolues")),
  );
  const f = subset.find((x) => x.root === chosen) ?? subset[0];
  const select = (k: string) => {
    pick(k);
    set("");
  };
  const chain = f
    ? w.log.filter(
        (e) =>
          e.tick < tick &&
          valid(e) &&
          !e.private &&
          (e.feud?.root === f.root ||
            e.history?.feud === f.root ||
            e.history?.war === f.root),
      )
    : [];
  const guests =
    f?.sides.map((t) => {
      const h = s.houses.find(
        (h) => h.id === t.house && h.enabled && !h.shield,
      );
      if (!h) return "";
      const members = roster(s, h).map((m) => m.who);
      return (
        [t.who, h.leader, ...members].find((k) => {
          if (!members.includes(k) && k !== h.leader) return false;
          const p = citizen(s, k);
          return (
            p &&
            !p.protected &&
            age(w, p, tick) >= rule(w, p).adult &&
            eligible(book, s, k)
          );
        }) || ""
      );
    }) ?? [];
  const canMeet = guests.every(Boolean) && new Set(guests).size === 2;
  const war = f && v.wars.has(caseKey(f.sides[0].house, f.sides[1].house));
  const proposal = (action: Initiative) =>
    change((d) => {
      if (!proposeCase(d, f.root, action, term))
        set(
          "Cette initiative est bloquée par les règles des maisons ou du monde.",
        );
      else set("Proposition à examiner en haut de la simulation.");
    });
  const invite = () =>
    change((d, b) => {
      const id = reunion(b, d, guests, f.title);
      const table = b.meetings.find((m) => m.id === id);
      if (id && table) {
        table.topic =
          f.title + " · Que demande chaque maison pour régler cette affaire ?";
        open(id);
      }
    });
  const plot = () =>
    change((d) => {
      const source = f.sides[f.turn].house,
        target = f.sides[1 - f.turn].house;
      const plan = drive(
        source,
        f.closed ? "Héritage" : "Vengeance",
        "Familiale",
      );
      Object.assign(plan, { target, title: f.title, since: d.tick });
      d.plots.enabled = true;
      d.plots.drives.push(plan);
      set("Projet familial ajouté aux motivations d’intrigue.");
    });
  const source = f && v.roots.get(f.root);
  const predecessor = source?.history?.feud;
  const descendants = chain.filter(
    (e) => e.history?.stage === "Guerre" && e.history.feud === f.root && e.feud,
  );
  const related = [
    ...(predecessor ? [predecessor] : []),
    ...descendants.map((e) => e.id),
  ];
  const canPlot =
    f &&
    !w.plots.forbidden.includes("Familiale") &&
    !f.sides.some(
      (t) =>
        w.plots.protected.includes(t.house) ||
        s.houses.find((h) => h.id === t.house)?.shield,
    ) &&
    !w.plots.drives.some((p) => p.title === f.title && p.kind === "Familiale");
  return (
    <section className="feudBoard storyStack">
      <div className="row wrap">
        <span className="eyebrow fill">
          Affaires · {w.era.feuds} · mode {w.mode}
        </span>
        <small>
          {list.length} affaires · {list.filter((x) => x.closed).length}{" "}
          résolues ·{" "}
          {
            wars.filter((e) => list.some((x) => x.root === e.history!.feud))
              .length
          }{" "}
          guerres relancées
        </small>
      </div>
      <div className="row wrap">
        {filters.map((x) => (
          <button
            key={x}
            aria-pressed={x === filter}
            onClick={() => {
              show(x);
              select("");
            }}
          >
            {x}
          </button>
        ))}
      </div>
      {!f ? (
        <p>
          Aucune affaire à cette date avec ces filtres. Les conflits publics
          entre maisons alimentent ce registre.
        </p>
      ) : (
        <>
          <label>
            Affaire familiale
            <select value={f.root} onChange={(e) => select(e.target.value)}>
              {subset.map((x) => (
                <option key={x.root} value={x.root}>
                  An {x.since + 1} · {x.title} · {x.action}
                </option>
              ))}
            </select>
          </label>
          <div className="ohFocus">
            <span className="eyebrow">
              An {f.year + 1} · {f.action}{" "}
              {f.reopened ? "· affaire rouverte" : ""}
            </span>
            <h3>
              {f.closed
                ? "Affaire close"
                : war
                  ? "Guerre en cours"
                  : f.level === 6
                    ? "Après-guerre"
                    : steps[f.level]}
            </h3>
            <p>{f.outcome}</p>
            {!!f.clauses.length && (
              <p>
                Conditions{" "}
                {f.clauses.includes("Pacte secret") ||
                f.clauses.includes("Rencontre secrète")
                  ? "confidentielles "
                  : ""}
                · {f.clauses.join(" · ")}
              </p>
            )}
            {!f.closed && !war && (
              <small>
                Prochain examen à partir de l’an {f.due + 1} ·{" "}
                {name(
                  f.sides[
                    ["Proposition", "Contre-offre"].includes(f.action)
                      ? 1 - f.turn
                      : f.turn
                  ].house,
                )}
              </small>
            )}
            {f.proof && <blockquote>Document retrouvé · {f.proof}</blockquote>}
            {f.sealed && <p>Les archives ont été dissimulées.</p>}
            {source && (
              <details>
                <summary>Dossier d’origine · réservé à l’auteur</summary>
                <p>{source.what}</p>
                {source.history?.hidden && <p>{source.history.hidden}</p>}
              </details>
            )}
          </div>
          <div className="feudSides">
            {f.sides.map((t) => (
              <article className="ohRow" key={t.house}>
                <span className="eyebrow">
                  {name(t.house)} ·{" "}
                  {t.generation
                    ? "Relève " + t.generation
                    : "Première génération"}
                </span>
                <h3>
                  {t.who ? name(t.who) : "Conseil familial"} · {t.stance}
                </h3>
                <small>
                  {t.witness
                    ? "Témoin d’origine · " + name(t.witness)
                    : "Récit collectif"}{" "}
                  · au dernier examen
                </small>
                <blockquote>« {t.story} »</blockquote>
                {Object.entries(meters).map(([k, label]) => {
                  const n = t[k as keyof typeof meters];
                  return (
                    <div className="feudMeter" key={k}>
                      <span>{label}</span>
                      <meter
                        className={
                          k === "resentment" || k === "revenge"
                            ? "feudDanger"
                            : ""
                        }
                        aria-label={label}
                        min={0}
                        max={100}
                        value={n}
                      />
                      <b>{n} %</b>
                    </div>
                  );
                })}
              </article>
            ))}
          </div>
          <article className="ohRow">
            <h3>Intervenir</h3>
            {locked ? (
              <p>
                Revenez à aujourd’hui et terminez toute décision en attente pour
                intervenir.
              </p>
            ) : ended ? (
              <p>
                La simulation est terminée. Pour changer le cours des
                événements, repartez d’une sauvegarde antérieure ou prolongez le
                parcours.
              </p>
            ) : war ? (
              <p>
                La guerre doit prendre fin avant toute négociation familiale.
              </p>
            ) : (
              <>
                {optionsFor(f).some(
                  (a) => a === "Négocier" || a === "Contre-proposer",
                ) && (
                  <label>
                    Condition à proposer
                    <select
                      value={term}
                      onChange={(e) => ask(e.target.value as typeof term)}
                    >
                      {terms.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                )}
                <div className="row wrap">
                  {optionsFor(f).map((a) => (
                    <button
                      key={a}
                      disabled={a === "Honorer" && elapsedYears(w) < f.due}
                      onClick={() => proposal(a)}
                    >
                      {a}
                    </button>
                  ))}
                </div>
                {f.action === "Accord" && elapsedYears(w) < f.due && (
                  <p>
                    Le pacte ne pourra être honoré qu’à partir de l’an{" "}
                    {f.due + 1}.
                  </p>
                )}
                <small>
                  Chaque initiative manuelle attend votre décision, même en mode
                  C.
                </small>
              </>
            )}
            <div className="row wrap">
              <button disabled={locked || !canMeet} onClick={invite}>
                Réunir les délégations
              </button>
              <button disabled={locked || !canPlot || ended} onClick={plot}>
                Préparer une intrigue
              </button>
              <button
                disabled={locked}
                onClick={() =>
                  change((d, b) =>
                    set(
                      makeSaga(b, d, f.title, chain) +
                        " scènes publiques ajoutées au manuscrit.",
                    ),
                  )
                }
              >
                Créer une saga au manuscrit
              </button>
            </div>
            <small>
              {canMeet
                ? "Délégations · " + guests.map(name).join(" et ")
                : "La rencontre exige un adulte disponible dans chaque maison."}
            </small>
            {note && <p role="status">{note}</p>}
          </article>
          {!!related.length && (
            <div className="row wrap">
              <span>Affaires liées</span>
              {related.map((k) => {
                const linked = v.latest.get(k)?.feud;
                return (
                  linked && (
                    <button
                      key={k}
                      disabled={!!root}
                      onClick={() => {
                        show("Toutes");
                        select(k);
                      }}
                    >
                      {predecessor === k ? "Origine" : "Reprise de la guerre"} ·
                      an {linked.since + 1}
                    </button>
                  )
                );
              })}
            </div>
          )}
          <h3>Du premier grief au dernier accord</h3>
          <div className="feudLog">
            {chain.map((e) => (
              <button key={e.id} onClick={() => jump(e)}>
                <b>
                  An {elapsedYears(w, e.tick) + 1} ·{" "}
                  {e.feud?.action ?? e.history?.stage}
                </b>
                <span>{e.what}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

// A diplomatic refusal and an author's veto have different consequences.
// Replacing a proposal never commits it. The world still waits for approval.
export function FeudDecision({ desk: { w, change } }: { desk: Desk }) {
  const [term, ask] = useState<(typeof terms)[number]>("Excuses publiques");
  const [note, set] = useState("");
  const f = w.pending?.feud;
  const last = f && affairs(w).latest.get(f.root)?.feud;
  if (!last) return null;
  const choices = optionsFor(last);
  const replace = (action: Initiative) =>
    change((d) => {
      const proposal = d.pending;
      delete d.pending;
      if (proposeCase(d, last.root, action, term))
        set("Projet modifié. Autorisez-le pour l’inscrire au journal.");
      else {
        d.pending = proposal;
        set("Action indisponible. La proposition initiale est conservée.");
      }
    });
  return (
    <details className="feudDecision">
      <summary>Orienter la décision des maisons</summary>
      <p>
        Choisissez la réaction à soumettre. Le refus d’une maison peut nourrir
        la rancune. Le veto de l’auteur annule l’action.
      </p>
      {choices.some((a) => a === "Négocier" || a === "Contre-proposer") && (
        <label>
          Nouvelle condition
          <select
            value={term}
            onChange={(e) => ask(e.target.value as typeof term)}
          >
            {terms.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      )}
      <div className="row wrap">
        {choices.map((a) => (
          <button
            key={a}
            disabled={a === "Honorer" && elapsedYears(w) < last.due}
            onClick={() => replace(a)}
          >
            {a === "Refuser" ? "Refus de la maison" : a}
          </button>
        ))}
      </div>
      {note && <small role="status">{note}</small>}
    </details>
  );
}
