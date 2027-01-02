import { useState } from "react";
import {
  type Props,
  type Frame,
  type Card,
  type Change,
  type Meeting,
  traits,
  axes,
  sentiments,
  sensibilities,
  outcomes,
  who,
} from "./model";
import {
  minor,
  trackOf,
  atDate,
  createChange,
  resolveDuty,
  judgment,
  temper,
  recollections,
  projectSpeaker,
} from "./evolutionCore";
import { Combo } from "./ui";
import { items, Tick, FrameControls } from "./Time";
import { dateLabel } from "./story";
import { ChangeForm, Scale, shift, numberLabel } from "./ChangeForm";
import { Feelings } from "./Feelings";
import { Diary } from "./Diary";
import "./evolution.css";

type View = Props & {
  c: Card;
  frame: Frame;
  target?: string;
  choose?: (id: string) => void;
  meeting?: string;
};
const presets = {
  Équilibré: [3, 3, 3, 3, 3, 3, 3, 3],
  Rancunier: [5, 1, 4, 3, 4, 2, 5, 1],
  Conciliant: [1, 5, 2, 4, 3, 4, 3, 4],
  Sentimental: [3, 4, 4, 5, 5, 2, 4, 3],
  "Enquêteur sceptique": [2, 2, 2, 2, 2, 4, 5, 5],
};
function Mind({ c, edit, book, frame, target }: View) {
  const current = projectSpeaker(book, c, frame, target);
  const patch = (v: Partial<Card["mind"]>) =>
    edit((b) => Object.assign(b.cards.find((x) => x.id === c.id)!.mind, v));
  return (
    <div className="storyStack">
      <Combo
        label="Sensibilités"
        blank="Appliquer un profil…"
        value=""
        options={items(Object.keys(presets))}
        set={(key) => {
          if (key)
            patch({
              temper: Object.fromEntries(
                sensibilities.map((k, i) => [
                  k,
                  presets[key as keyof typeof presets][i],
                ]),
              ),
            });
        }}
      />
      <div className="evoGrid">
        {sensibilities.map((k) => (
          <Scale
            key={k}
            label={k}
            value={temper(c, k)}
            set={(v) => patch({ temper: { ...c.mind.temper, [k]: v } })}
          />
        ))}
      </div>
      <small>
        La résilience raccourcit les humeurs. La rancune prolonge la colère.
        L’indulgence adoucit la rancœur après des excuses, sans restaurer la
        confiance. Les sensibilités et verrous de la fiche s’appliquent à tous
        les parcours.
      </small>
      <h3>Sentiments supplémentaires</h3>
      <div className="evoGrid">
        {axes.slice(sentiments.length).map((k) => (
          <Tick
            key={k}
            label={k}
            value={c.mind.extra.includes(k)}
            set={(v) =>
              patch({
                extra: v
                  ? [...c.mind.extra, k]
                  : c.mind.extra.filter((x) => x !== k),
              })
            }
          />
        ))}
      </div>
      <h3>Verrouiller des traits</h3>
      <small>
        Une case cochée maintient le trait à sa valeur d’origine. Un changement
        de personnalité reste soumis à validation.
      </small>
      <div className="evoGrid">
        {traits.map((k) => (
          <Tick
            key={k}
            label={k + " · " + current.traits[k] + "/5"}
            value={c.mind.locked.includes(k)}
            set={(v) =>
              patch({
                locked: v
                  ? [...c.mind.locked, k]
                  : c.mind.locked.filter((x) => x !== k),
              })
            }
          />
        ))}
      </div>
    </div>
  );
}
const tabs = ["Bilan", "Mémoire", "Relations", "Journal", "Profil"] as const;
const manual = [
  "Souvenir",
  "Sentiment",
  "Engagement",
  "Habitude",
  "Humeur",
  "Trait",
] as const;
export function Evolution(view: View) {
  const { book: b, c, frame: f, edit, meeting } = view;
  const track = trackOf(b, f),
    now = atDate(b, f);
  const [selected, select] = useState(""),
    [tab, show] = useState<(typeof tabs)[number]>(
      meeting ? "Bilan" : "Mémoire",
    ),
    [draft, change] = useState<Change>(),
    [filter, filterBy] = useState(""),
    [source, inspect] = useState(""),
    [refused, toggle] = useState(false),
    [limit, more] = useState(24);
  const target = view.target || selected;
  const other =
    b.cards.find((x) => x.agent && x.id === target && x.id !== c.id) ||
    b.cards.find((x) => x.agent && x.id !== c.id);
  const mine = track.rows.filter(
    (r) =>
      r.at <= now &&
      (r.who === c.id || (r.other === c.id && r.kind === "Engagement")),
  );
  const scope = meeting
    ? track.rows.filter((r) => r.meeting === meeting && r.at <= now)
    : mine.filter((r) => r.who === c.id);
  const pending = scope.filter((r) => r.status === "À revoir");
  const small = pending.filter(minor);
  const ledger = mine
    .filter((r) => r.status === "Retenu" && (!filter || r.kind === filter))
    .reverse()
    .sort((a, b) => b.at - a.at);
  const rows = source
    ? track.rows.filter((r) => r.id === source && r.at <= now)
    : tab === "Mémoire"
      ? ledger
      : refused
        ? scope.filter((r) => r.status === "Refusé")
        : pending;
  const recall = new Map(recollections(b, c, f).map((x) => [x.r.id, x]));
  const locked = (r: Change) =>
    r.kind === "Trait" &&
    b.cards.find((x) => x.id === r.who)?.mind.locked.some((k) => k === r.axis);
  const apply = (ids: string[], status: Change["status"]) => {
    const keys = new Set(ids);
    edit((book) => {
      for (const r of trackOf(book, f).rows)
        if (keys.has(r.id)) r.status = status;
    });
    inspect("");
  };
  function insert(r: Change) {
    edit((book) => {
      const list = trackOf(book, f).rows;
      const i = list.findIndex((x) => x.id === r.id);
      if (i === -1) list.push(r);
      else list[i] = r;
    });
    change(undefined);
    inspect("");
    filterBy("");
    if (r.status === "À revoir") {
      show("Bilan");
      toggle(false);
    }
  }
  function manualEntry(kind: Change["kind"]) {
    change(
      createChange(c.id, now, kind, {
        source: "Auteur",
        meeting,
        other: other?.id,
        axis:
          kind === "Trait"
            ? "Méfiance"
            : kind === "Sentiment"
              ? "Confiance"
              : undefined,
        delta: kind === "Trait" ? 1 : kind === "Sentiment" ? 20 : 0,
        share: kind === "Habitude" ? "Duo" : "Privé",
      }),
    );
  }
  function follow(r: Change, kind: "Issue" | "Rappel", text: string) {
    insert(
      createChange(r.who, now, kind, {
        text,
        ref: r.id,
        other: r.other,
        source: r.text,
        meeting: r.meeting,
        status: "Retenu",
      }),
    );
  }
  const mind = judgment(b, c, f, other?.id);
  const held = scope.filter((r) => r.status === "Retenu").length;
  return (
    <section className="evolution storyStack">
      <div className="row wrap evoHeading">
        <div className="fill">
          <div className="eyebrow">
            {track.name} · {dateLabel(b, now)}
          </div>
          <h2>{c.name}</h2>
        </div>
        <div>
          <b>{mind || "Calme"}</b>
          <small>Humeur{other ? " avec " + other.name : ""}</small>
        </div>
      </div>
      <div className="row wrap evoTabs">
        {tabs.map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              show(t);
              inspect("");
              change(undefined);
              more(24);
              toggle(false);
            }}
          >
            {t}
            {t === "Bilan" && pending.length ? " · " + pending.length : ""}
          </button>
        ))}
      </div>
      {draft ? (
        <ChangeForm
          book={b}
          key={draft.id}
          row={draft}
          c={b.cards.find((x) => x.id === draft.who)!}
          save={insert}
          close={() => change(undefined)}
        />
      ) : source || tab === "Bilan" || tab === "Mémoire" ? (
        <>
          {source ? (
            <button onClick={() => inspect("")}>← Retour</button>
          ) : tab === "Bilan" ? (
            <>
              <small>
                {meeting
                  ? "Toutes les propositions de cette rencontre."
                  : "Propositions pour ce personnage."}{" "}
                La réplique originale reste visible pour l’auteur. Seul un effet
                retenu modifie le parcours. {held} effet(s) retenu(s) à
                retrouver dans Mémoire.
              </small>
              <div className="row wrap">
                <button
                  disabled={refused || !small.length}
                  onClick={() =>
                    apply(
                      small.map((r) => r.id),
                      "Retenu",
                    )
                  }
                >
                  Retenir les effets mineurs · {small.length}
                </button>
                <button onClick={() => toggle(!refused)}>
                  {refused ? "À revoir" : "Voir les refus"}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="evoGrid">
                <Combo
                  label="Filtrer la mémoire"
                  blank="Tout le parcours"
                  options={items([
                    ...new Set(
                      mine
                        .filter((r) => r.status === "Retenu")
                        .map((r) => r.kind),
                    ),
                  ])}
                  value={filter}
                  set={filterBy}
                />
                <Combo
                  label="Nouvelle proposition"
                  blank="+ Ajouter…"
                  value=""
                  options={items(manual)}
                  set={(k) => {
                    if (k) manualEntry(k as Change["kind"]);
                  }}
                />
              </div>
              <small>
                Ce journal est réservé à l’auteur. Les souvenirs privés
                influencent l’humeur sans être cités. Les dates suivent le temps
                du récit.
              </small>
            </>
          )}
          {!rows.length && (
            <p className="evoEmpty">
              {tab === "Bilan"
                ? refused
                  ? "Aucun refus."
                  : "Tout est à jour."
                : "Aucun événement retenu pour cette période. Ajoutez un souvenir ou lancez une rencontre."}
            </p>
          )}
          {rows.slice(0, limit).map((r) => {
            const info = recall.get(r.id),
              approved = r.status === "Retenu";
            const decision =
              r.kind === "Engagement" && approved ? resolveDuty(b, f, r) : "";
            return (
              <article
                key={r.id}
                className={
                  "storyStack evoEntry" + (approved ? " approved" : "")
                }
              >
                <div className="row wrap">
                  <strong className="fill">
                    {r.kind === "Engagement"
                      ? r.duty
                      : r.kind === "Souvenir"
                        ? "Mémoire " + r.memory.toLocaleLowerCase()
                        : r.kind === "Habitude"
                          ? r.habit
                          : r.kind}{" "}
                    · {dateLabel(b, r.at)}
                  </strong>
                  {r.status === "À revoir" && minor(r) && <small>Mineur</small>}
                  {r.axis && (
                    <b className={r.delta < 0 ? "alert" : "gain"}>
                      {r.axis}{" "}
                      {r.kind === "Trait"
                        ? r.delta > 0
                          ? "+1"
                          : "−1"
                        : shift(r.delta)}
                    </b>
                  )}
                  {r.kind === "Confiance" && (
                    <b>{numberLabel(r.delta / 200)} / 5</b>
                  )}
                  {decision && (
                    <b className={decision === "En retard" ? "alert" : "gain"}>
                      {decision}
                    </b>
                  )}
                </div>
                <small>
                  {who(b, r.who)}
                  {r.other ? " → " + who(b, r.other) : ""} · {r.emotion} ·{" "}
                  {r.share}
                  {r.due !== undefined
                    ? " · Échéance " + dateLabel(b, r.due)
                    : ""}
                  {r.occurred !== undefined
                    ? " · Fait du " + dateLabel(b, r.occurred)
                    : ""}
                </small>
                <p>{r.text}</p>
                {info && (
                  <div className="row wrap">
                    <meter
                      min="0"
                      max="100"
                      value={info.clarity}
                      aria-label="Netteté"
                    />
                    <small>
                      {r.fixed
                        ? "Fondateur"
                        : info.clarity
                          ? "Netteté " + info.clarity + " %"
                          : "Estompé"}{" "}
                      · Certitude {r.confidence}/5 · Dernier rappel{" "}
                      {dateLabel(b, info.last)}
                    </small>
                  </div>
                )}
                {(r.source || r.quote || r.reason) && (
                  <details open={!!source}>
                    <summary>Origine et interprétation</summary>
                    <p>{r.source}</p>
                    {r.quote && <blockquote>{r.quote}</blockquote>}
                    <small>{r.reason}</small>
                  </details>
                )}
                {locked(r) && <small>Trait verrouillé dans Profil.</small>}
                <div className="row wrap">
                  {!approved && (
                    <button
                      className="primary"
                      disabled={locked(r)}
                      onClick={() => apply([r.id], "Retenu")}
                    >
                      {r.status === "Refusé" ? "Rétablir" : "Retenir"}
                    </button>
                  )}
                  {!["Issue", "Rappel", "Confiance"].includes(r.kind) && (
                    <button onClick={() => change(r)}>Modifier</button>
                  )}
                  {approved &&
                    r.kind === "Souvenir" &&
                    info &&
                    info.last < now && (
                      <button
                        onClick={() => follow(r, "Rappel", "Souvenir ravivé")}
                      >
                        Raviver
                      </button>
                    )}
                  {decision && (
                    <Combo
                      label="Résolution"
                      blank="Décider…"
                      value=""
                      options={items(outcomes)}
                      set={(v) => {
                        if (v) follow(r, "Issue", v);
                      }}
                    />
                  )}
                  {r.status !== "Refusé" && (
                    <button
                      className="subtle"
                      onClick={() => apply([r.id], "Refusé")}
                    >
                      {approved ? "Annuler l’effet" : "Refuser"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
          {rows.length > limit && (
            <button onClick={() => more(limit + 24)}>
              Voir la suite · {rows.length - limit}
            </button>
          )}
        </>
      ) : tab === "Relations" ? (
        <Feelings
          {...view}
          target={other?.id}
          choose={view.choose || select}
          inspect={(r) => inspect(r.id)}
        />
      ) : tab === "Profil" ? (
        <Mind {...view} target={other?.id} />
      ) : (
        <Diary
          key={now + c.id + track.id}
          book={b}
          c={c}
          frame={f}
          save={insert}
        />
      )}
    </section>
  );
}

export function CharacterEvolution({ book, c, edit }: Props & { c: Card }) {
  const [frame, set] = useState<Frame>({});
  return (
    <div className="storyStack">
      <FrameControls {...{ book, frame, set }} />
      <Evolution
        key={(frame.path || "main") + c.id}
        {...{ book, c, edit, frame }}
      />
    </div>
  );
}
export function RoundEvolution({ book, m, edit }: Props & { m: Meeting }) {
  const [focus, choose] = useState("");
  const frame = m.frame || {},
    people = book.cards.filter((x) => m.seats.some((s) => s.who === x.id)),
    c = people.find((x) => x.id === focus) || people[0];
  const n = trackOf(book, frame).rows.filter(
    (r) => r.meeting === m.id && r.status === "À revoir",
  ).length;
  return c ? (
    <details className="evoReview">
      <summary>Évolution · {n} à revoir</summary>
      <Combo
        label="Observer le parcours de"
        value={c.id}
        set={choose}
        options={people.map((x) => [x.id, x.name])}
      />
      <Evolution key={c.id} {...{ book, m, edit, frame, c }} meeting={m.id} />
    </details>
  ) : null;
}
