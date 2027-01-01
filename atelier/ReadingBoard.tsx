import { useState } from "react";
import { Combo, Text } from "./ui";
import { currentMark, getGoal, groups, mapRows } from "./edition";
import {
  gauges,
  intents,
  type Goal,
  type Reading,
  type Profile,
} from "./editionModel";
import type { ChangeBook } from "./WritingRoom";
import type { Manuscript } from "./manuscriptModel";

type Props = { m: Manuscript; change: ChangeBook; target: string };
export function ScoreBars({
  a,
  b,
  label = "Intention",
  other = "Lecture",
}: {
  a?: number[];
  b?: number[];
  label?: string;
  other?: string;
}) {
  return (
    <div className="edScores">
      <small>Ressenti sur 100</small>
      <small>{label}</small>
      <small>{other}</small>
      {gauges.map((g, i) => (
        <div className="edScore" key={g}>
          <span>{g}</span>
          {[a, b].map((nums, k) => (
            <span key={k}>
              {nums ? (
                <>
                  <meter value={nums[i]} min="0" max="100" />
                  {nums[i]}
                </>
              ) : (
                "—"
              )}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
function Sliders({
  values,
  set,
}: {
  values: number[];
  set: (n: number[]) => void;
}) {
  return (
    <div className="nvPile">
      {gauges.map((g, i) => (
        <label className="edRange" key={g}>
          {g}
          <input
            type="range"
            min="0"
            max="100"
            value={values[i]}
            onChange={(ev) =>
              set(values.map((v, k) => (k === i ? +ev.target.value : v)))
            }
          />
          <span>{values[i]}</span>
        </label>
      ))}
    </div>
  );
}
export function Intentions({ m, change, target }: Props) {
  const goal = getGoal(m, target),
    stored = m.edition.goals.some((g) => g.target === target);
  const patch = (part: Partial<Goal>, key: string) =>
    change((d) => {
      const g = d.edition.goals.find((x) => x.target === target);
      if (g) Object.assign(g, part);
      else d.edition.goals.push({ ...goal, ...part });
    }, target + key);
  const mark = currentMark(m, target);
  const samples = m.edition.readings.filter(
    (r) => r.target === target && r.side === "lecture" && r.stamp === mark,
  );
  const last = samples.at(-1);
  return (
    <>
      <div className="litPair">
        <div className="nvLine nvPile">
          <h3>Quel effet cherchez-vous ?</h3>
          <small>
            {stored
              ? "Objectifs conservés pour ce passage."
              : "Valeurs de départ. Ajustez un curseur ou enregistrez ces objectifs."}
          </small>
          <Sliders
            values={goal.values}
            set={(values) => patch({ values }, "gauge")}
          />
          <Text
            label="Personnage ou sujet de référence"
            value={goal.subject}
            set={(subject) => patch({ subject }, "subject")}
            placeholder="Par exemple, la méfiance envers Nélo"
          />
          {!stored && (
            <button onClick={() => patch({}, "init")}>
              Enregistrer les intentions
            </button>
          )}
        </div>
        <div className="nvPile">
          <h3>À la fin de la lecture</h3>
          {intents.map((label, i) => (
            <Text
              key={label}
              label={label}
              value={goal.ideas[i]}
              set={(v) =>
                patch(
                  { ideas: goal.ideas.map((s, k) => (i === k ? v : s)) },
                  "idea" + i,
                )
              }
            />
          ))}
          <label>
            <input
              type="checkbox"
              checked={goal.share}
              onChange={() => patch({ share: !goal.share }, "share")}
            />{" "}
            Partager avec l’assistant de réécriture
          </label>
          <small>
            Les intentions restent invisibles au lecteur. Les valeurs sont
            subjectives. Un ennui de 100 signifie un ennui maximal.
          </small>
        </div>
      </div>
      {last && (
        <div className="nvLine nvPile">
          <h3>Dernière impression · {last.profile.name}</h3>
          <ScoreBars a={stored ? goal.values : undefined} b={last.notes} />
        </div>
      )}
    </>
  );
}
export function ReadingMap({
  m,
  jump,
}: {
  m: Manuscript;
  jump: (id: string) => void;
}) {
  const [metric, set] = useState(4),
    [profile, pick] = useState("");
  const rows = mapRows(m, profile),
    n = rows.length;
  const goals = rows.map(
    (r) => m.edition.goals.find((x) => x.target === r.id)?.values[metric],
  );
  const scores = rows.map((r) => r.avg?.[metric]);
  const w = Math.max(n * 28, 590);
  const x = (i: number) => ((i + 0.5) * w) / n;
  const y = (v: number) => 151 - v * 1.35;
  const chart = [goals, scores];
  const dormant = rows.flatMap((r, i) =>
    i + 6 < n
      ? r.threads
          .filter((t) => !t.payoff)
          .map((t) => ({ title: t.title, index: i }))
      : [],
  );
  const [chapter, highlight] = useState(-1);
  const hover = rows[chapter];
  return (
    <>
      <div className="row wrap">
        <div className="fill">
          <h3>Le rythme du roman</h3>
          <small>
            {scores.filter((x) => x != null).length} / {n} chapitres évalués ·
            dernière lecture valide de chaque profil par passage
          </small>
        </div>
        <Combo
          label="Indicateur"
          options={gauges.map((g, i) => [String(i), g])}
          value={String(metric)}
          set={(v) => set(+v)}
        />
        <Combo
          label="Filtrer les lecteurs"
          options={m.edition.profiles.map((p) => [p.id, p.name])}
          blank="Tous les profils"
          value={profile}
          set={pick}
        />
      </div>
      <div className="edGraph">
        <div className="edLegend">
          <span>● Ressenti moyen</span>
          <span>┄ Intention du chapitre</span>
          <span>Échelle 0–100</span>
        </div>
        <div className="edOverflow">
          <svg
            viewBox={`0 0 ${w} 183`}
            style={{ minWidth: w }}
            role="img"
            aria-label={"Évolution par chapitre · " + gauges[metric]}
          >
            {[0, 25, 50, 75, 100].map((v) => (
              <line
                key={v}
                x1={0}
                x2={w}
                y1={y(v)}
                y2={y(v)}
                stroke="#2e3c50"
              />
            ))}
            {rows.map((r, i) => (
              <g key={r.id}>
                {i > 0 && r.tome !== rows[i - 1].tome && (
                  <line
                    x1={x(i) - w / n / 2}
                    x2={x(i) - w / n / 2}
                    y1="0"
                    y2="175"
                    stroke="#617089"
                  />
                )}
                <text
                  x={x(i)}
                  y="176"
                  textAnchor="middle"
                  fill="#b9c9dd"
                  fontSize="12"
                >
                  {i + 1}
                </text>
              </g>
            ))}
            {chart.map((serie, k) =>
              serie.map((v, i) => {
                const prev = serie[i - 1],
                  color = k ? "#73d6c1" : "#efc581";
                return v == null ? null : (
                  <g key={k + "." + i}>
                    {prev != null && (
                      <line
                        x1={x(i - 1)}
                        x2={x(i)}
                        y1={y(prev)}
                        y2={y(v)}
                        stroke={color}
                        strokeWidth="2"
                        strokeDasharray={k ? "" : "4 4"}
                      />
                    )}
                    <circle cx={x(i)} cy={y(v)} r={k ? 4 : 3} fill={color}>
                      <title>
                        {rows[i].title} · {k ? "Ressenti" : "Intention"} {v}
                      </title>
                    </circle>
                  </g>
                );
              }),
            )}
            {rows.map((r, i) => (
              <rect
                key={r.id}
                x={(i * w) / n}
                width={w / n}
                height="180"
                y={0}
                fill={chapter === i ? "#ffffff0d" : "transparent"}
                style={{ cursor: "pointer" }}
                onMouseEnter={() => highlight(i)}
                onClick={() => jump(r.id)}
              >
                <title>{r.title}</title>
              </rect>
            ))}
          </svg>
        </div>
        <small>
          {hover
            ? hover.title +
              " · Ressenti " +
              (scores[chapter] ?? "—") +
              " / Intention " +
              (goals[chapter] ?? "—")
            : "Cliquez sur une colonne ou un chapitre pour ouvrir ses lectures."}
        </small>
      </div>
      {dormant.length > 0 && (
        <div className="row wrap">
          <strong className="nvWarning">
            Fils en suspens depuis plus de six chapitres
          </strong>
          {dormant.map((t, i) => (
            <button key={i} onClick={() => jump(rows[t.index].id)}>
              {t.title} · chapitre {t.index + 1}
            </button>
          ))}
        </div>
      )}
      <small>
        Les pointillés suivent vos objectifs. Une case vide indique une lecture
        ou une intention manquante. Les chiffres proviennent des profils ou des
        notes saisies à la main.
        {rows.some((row) =>
          row.readings.some((r) => r.model === "Exemple rédigé pour l’atelier"),
        ) &&
          " Cette carte inclut des avis et des notes d’exemple rédigés pour Dûr."}
      </small>
      <div className="edIndex">
        {rows.map((r, i) => (
          <div key={r.id}>
            {(!i || r.tome !== rows[i - 1].tome) && (
              <h3>{r.tome || "Manuscrit"}</h3>
            )}
            <button className="edIndexRow" onClick={() => jump(r.id)}>
              <span>{i + 1}</span>
              <strong>{r.title}</strong>
              <span>
                {scores[i] ?? "—"} / {goals[i] ?? "—"}
              </span>
              <span>
                {[
                  r.cards.length
                    ? r.cards.length +
                      (r.cards.length > 1 ? " fiches" : " fiche")
                    : "",
                  r.reveals.length
                    ? "Révélation · " + r.reveals.join(" · ")
                    : "",
                  ...r.threads.map(
                    (t) =>
                      t.title +
                      (t.payoff
                        ? " → " +
                          (rows.findIndex((g) =>
                            g.pages.some((p) => p.id === t.payoff),
                          ) + 1 || "?")
                        : " · sans résolution"),
                  ),
                  r.readings.some((v) => v.mystere === "ouvert")
                    ? "Mystère ouvert"
                    : "",
                ]
                  .filter(Boolean)
                  .join("  ·  ") || "Consulter"}
              </span>
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
export function ProfilePicker({
  m,
  change,
  profile,
  pick,
}: {
  m: Manuscript;
  change: ChangeBook;
  profile: Profile;
  pick: (v: string) => void;
}) {
  return (
    <div className="nvPile">
      <div className="row wrap">
        <div className="fill">
          <Combo
            label="Profil de lecture"
            value={profile.id}
            options={m.edition.profiles.map((r) => [r.id, r.name])}
            set={pick}
          />
        </div>
        <button
          onClick={() => {
            const id = crypto.randomUUID();
            change((d) =>
              d.edition.profiles.push({ id, name: "Mon lecteur", angle: "" }),
            );
            pick(id);
          }}
        >
          Créer un profil
        </button>
      </div>
      <small>
        {profile.angle || "Définissez la sensibilité de ce lecteur."}
      </small>
      <details open={profile.id.startsWith("profil-") ? undefined : true}>
        <summary>Personnaliser ce profil</summary>
        <div className="nvPile">
          <Text
            label="Nom du lecteur"
            value={profile.name}
            set={(v) => {
              change((d) => {
                d.edition.profiles.find((r) => r.id === profile.id)!.name = v;
              }, profile.id + "name");
            }}
          />
          <Text
            label="Regard du lecteur"
            multi
            value={profile.angle}
            set={(v) => {
              change((d) => {
                d.edition.profiles.find((r) => r.id === profile.id)!.angle = v;
              }, profile.id + "angle");
            }}
          />
          <small>
            Le nom et le regard sont transmis au modèle. Évitez les indices et
            les informations confidentielles.
          </small>
        </div>
      </details>
    </div>
  );
}
export function ReadingPanel({
  m,
  change,
  target,
  profile,
  plan,
  pin,
}: {
  profile: Profile;
  plan: (profiles: Profile[], all: boolean) => void;
  pin: (r: Reading) => void;
} & Props) {
  const [manual, write] = useState(""),
    [values, set] = useState(gauges.map(() => 50)),
    [all, scope] = useState(false),
    [panel, multiple] = useState(false);
  const e = m.edition,
    mark = currentMark(m, target),
    manualProfile = { ...profile };
  const [state, mystery] = useState<Reading["mystere"]>("incertain");
  const reports = e.readings
    .filter((r) => r.target === target && r.side === "lecture")
    .reverse();
  const selected = panel ? e.profiles : [profile];
  const count =
    selected.length * (all && e.mode === "C" ? groups(m).length : 1);
  return (
    <>
      <div className="litPair">
        <div className="nvPile">
          <h3>Demander une impression</h3>
          <p>
            Le lecteur voit son profil et la prose jusqu’au point choisi. Les
            impressions restent indépendantes. Les extraits sont limités à 12
            000 caractères, plus 2 900 de rappel.
          </p>
          {e.mode !== "A" ? (
            <>
              <label>
                <input
                  type="checkbox"
                  checked={panel}
                  onChange={() => multiple(!panel)}
                />{" "}
                Tous les profils
              </label>
              {e.mode === "C" && (
                <label>
                  <input
                    type="checkbox"
                    checked={all}
                    onChange={() => scope(!all)}
                  />{" "}
                  Parcourir tous les chapitres
                </label>
              )}
              <button
                className="primary"
                disabled={!!e.queue.length}
                onClick={() => plan(selected, all && e.mode === "C")}
              >
                Préparer la lecture · {count} envoi{count > 1 ? "s" : ""}
              </button>
            </>
          ) : (
            <small>En mode A, saisissez l’avis d’un lecteur.</small>
          )}
          <details open={e.mode === "A"}>
            <summary>Saisir une lecture à la main</summary>
            <div className="nvPile">
              <Text
                multi
                label="Retour du lecteur"
                set={write}
                value={manual}
              />
              <Sliders values={values} set={set} />
              <Combo
                label="Mystère"
                value={state}
                options={["ouvert", "résolu", "absent", "incertain"].map(
                  (x) => [x, x],
                )}
                set={(v) => mystery(v as Reading["mystere"])}
              />
              <button
                disabled={!manual.trim()}
                onClick={() => {
                  change((d) =>
                    d.edition.readings.push({
                      id: crypto.randomUUID(),
                      target,
                      profile: manualProfile,
                      stamp: mark,
                      model: "Saisie manuelle",
                      time: Date.now(),
                      side: "lecture",
                      pair: "",
                      draft: "",
                      avis: manual,
                      notes: values,
                      mystere: state,
                    }),
                  );
                  write("");
                }}
              >
                Consigner la lecture
              </button>
            </div>
          </details>
        </div>
        <div className="nvPile">
          <h3>Impressions · {reports.length}</h3>
          {!reports.length && (
            <p>
              Aucun retour pour cette sélection. Vous pouvez aussi créer une
              fiche depuis le Lecteur virtuel.
            </p>
          )}
          {reports.map((r) => (
            <article key={r.id} className="nvLine nvPile">
              <strong>
                {r.profile.name} ·{" "}
                {r.stamp === mark ? "Mystère " + r.mystere : "À relire"}
              </strong>
              <small>{r.model}</small>
              <p>{r.avis}</p>
              <details>
                <summary>Objectifs et ressenti</summary>
                <ScoreBars
                  a={e.goals.find((x) => x.target === target)?.values}
                  b={r.notes}
                />
              </details>
              <button disabled={r.stamp !== mark} onClick={() => pin(r)}>
                Créer une fiche de révision
              </button>
            </article>
          ))}
        </div>
      </div>
    </>
  );
}
