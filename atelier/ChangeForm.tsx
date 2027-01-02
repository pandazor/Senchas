import { useState } from "react";
import {
  type Book,
  type Change,
  type Card,
  emotions,
  memoryKinds,
  habits,
  traits,
  duties,
  sentiments,
} from "./model";
import { items, Tick, TimeField } from "./Time";
import { Combo, Text } from "./ui";

export function Scale({
  label,
  value,
  set,
}: {
  label: string;
  value: number;
  set: (v: number) => void;
}) {
  return (
    <label className="evoScale">
      <span>
        {label} <b>{value} / 5</b>
      </span>
      <input
        type="range"
        min="0"
        max="5"
        value={value}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  );
}
export const numberLabel = (n: number) =>
  n.toLocaleString("fr-FR", { maximumFractionDigits: 3 });
export const shift = (n: number) => (n > 0 ? "+" : "") + numberLabel(n / 200);

export function ChangeForm({
  book,
  c,
  row,
  save,
  close,
}: {
  book: Book;
  c: Card;
  row: Change;
  save: (v: Change) => void;
  close: () => void;
}) {
  const [r, set] = useState(row);
  const change = (v: Partial<Change>) => set((prev) => ({ ...prev, ...v }));
  const memory = r.kind === "Souvenir",
    trait = r.kind === "Trait",
    feeling = r.kind === "Sentiment",
    duty = r.kind === "Engagement",
    habit = r.kind === "Habitude";
  const required = feeling || duty || habit;
  const axes = trait
    ? traits
    : [
        ...new Set([
          ...sentiments,
          ...c.mind.extra,
          ...(r.axis ? [r.axis] : []),
        ]),
      ];
  const bad =
    (r.occurred ?? r.at) > r.at || (r.due !== undefined && r.due < r.at);
  const valid =
    !bad &&
    (!required || !!r.other) &&
    !!r.text.trim() &&
    (!trait || !c.mind.locked.some((k) => k === r.axis)) &&
    (!(feeling || trait) || !!r.delta);
  return (
    <article className="storyStack evoForm">
      <div className="row wrap">
        <h3 className="fill">
          {r.kind} · {c.name}
        </h3>
        <button onClick={close}>Annuler</button>
      </div>
      <div className="evoGrid">
        <TimeField
          book={book}
          label={memory ? "Appris le" : "À partir de"}
          required
          value={r.at}
          set={(at) => change({ at: at! })}
        />
        {memory && (
          <TimeField
            book={book}
            label="Événement vécu le"
            value={r.occurred}
            set={(occurred) => change({ occurred })}
          />
        )}
        <Combo
          label={required ? "Avec qui ?" : "Autre personnage"}
          value={r.other || ""}
          blank={required ? "Choisir un personnage" : "Sans destinataire"}
          options={book.cards
            .filter((x) => x.agent && x.id !== c.id)
            .map((x) => [x.id, x.name])}
          set={(other) => change({ other: other || undefined })}
        />
        {memory && (
          <Combo
            label="Type de mémoire"
            value={r.memory}
            options={items(memoryKinds)}
            set={(memory) => change({ memory: memory as Change["memory"] })}
          />
        )}
        {duty && (
          <>
            <Combo
              label="Nature de l’engagement"
              value={r.duty}
              options={items(duties)}
              set={(duty) => change({ duty: duty as Change["duty"] })}
            />
            <TimeField
              book={book}
              label="Échéance"
              value={r.due}
              set={(due) => change({ due })}
            />
          </>
        )}
        {habit && (
          <Combo
            label="Habitude"
            value={r.habit}
            options={items(habits)}
            set={(habit) => change({ habit: habit as Change["habit"] })}
          />
        )}
        {(feeling || trait) && (
          <>
            <Combo
              label={trait ? "Trait" : "Sentiment"}
              value={r.axis || ""}
              options={items(axes)}
              set={(axis) => change({ axis: axis as Change["axis"] })}
            />
            {trait ? (
              <Combo
                label="Variation"
                value={String(r.delta)}
                options={[
                  ["1", "+1"],
                  ["-1", "−1"],
                ]}
                set={(v) => change({ delta: Number(v) })}
              />
            ) : (
              <label>
                Variation sur 5 · {shift(r.delta)}
                <input
                  type="range"
                  min="-1000"
                  max="1000"
                  value={r.delta}
                  onChange={(e) => change({ delta: +e.target.value })}
                />
              </label>
            )}
          </>
        )}
        {(memory || duty || habit) && (
          <Combo
            label="Droit de parole"
            value={r.share}
            options={[
              ["Privé", "Privé · jamais transmis"],
              ["Duo", "En tête-à-tête avec ce personnage"],
              ["Confident", "Confident seulement"],
              ["Public", "Public"],
            ]}
            set={(share) => change({ share: share as Change["share"] })}
          />
        )}
        <Combo
          label="Émotion associée"
          value={r.emotion}
          options={items(emotions)}
          set={(emotion) => change({ emotion: emotion as Change["emotion"] })}
        />
        <Scale
          label="Intensité"
          value={r.intensity}
          set={(intensity) => change({ intensity })}
        />
        <Scale
          label="Importance"
          value={r.importance}
          set={(importance) => change({ importance })}
        />
        {memory && (
          <Scale
            label="Certitude"
            value={r.confidence}
            set={(confidence) => change({ confidence })}
          />
        )}
      </div>
      {memory && (
        <div className="row wrap">
          <Tick
            label="Fondateur · indélébile"
            value={r.fixed}
            set={(fixed) => change({ fixed })}
          />
          {!r.fixed && (
            <Tick
              label="S’estompe avec le temps"
              value={r.fade}
              set={(fade) => change({ fade })}
            />
          )}
        </div>
      )}
      <Text
        label={memory ? "Ce que je retiens" : "Description"}
        multi
        value={r.text}
        set={(text) => change({ text })}
      />
      <Text
        label="Origine"
        value={r.source}
        set={(source) => change({ source })}
      />
      <Text
        label="Interprétation ou motif"
        value={r.reason}
        set={(reason) => change({ reason })}
      />
      {r.quote && <blockquote>{r.quote}</blockquote>}
      {bad && (
        <small className="alert">
          La date d’apprentissage doit suivre le fait et précéder l’échéance.
        </small>
      )}
      {trait && c.mind.locked.some((k) => k === r.axis) && (
        <small>Ce trait est verrouillé dans Profil.</small>
      )}
      {required && !r.other && <small>Choisissez un second personnage.</small>}
      <button className="primary" disabled={!valid} onClick={() => save(r)}>
        Enregistrer{" "}
        {r.status === "À revoir" ? "la proposition" : "la modification"}
      </button>
    </article>
  );
}
