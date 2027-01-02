import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { emotions, type Book } from "./model";
import { type Page } from "./manuscriptModel";
import {
  adaptWorld,
  appendPage,
  checks,
  passages,
  readerFacts,
  role,
  roster,
  stageMeeting,
  stageEvent,
  sourceEvents,
} from "./manuscriptCore";
import { characterSheet } from "./characterSheet";
import { frameOf } from "./writing";
import { TimeField } from "./Time";
import { timeOf } from "./society";
import { dateLabel } from "./story";
import { Combo, Text, Modal } from "./ui";
import { pairs, type ChangeBook, type ChangePage } from "./WritingRoom";

type Props = {
  b: Book;
  p: Page;
  patch: ChangePage;
  keep: (text: string) => void;
};
function Profiles({ b, p }: { b: Book; p: Page }) {
  return (
    <>
      {p.cast.map((r) => {
        const c = b.cards.find((x) => x.id === r.who);
        if (!c)
          return <p key={r.who}>{r.name} · personnage issu des archives</p>;
        const info = characterSheet(b, c, frameOf(p));
        return (
          <details key={r.who}>
            <summary>{c.name}</summary>
            {info.sections
              .filter((s) => !s.optional)
              .map((s) => (
                <div key={s.title}>
                  <h4>{s.title}</h4>
                  {s.rows.map((v, i) => (
                    <p key={i}>
                      {v.rubrique} · {v.texte}
                    </p>
                  ))}
                </div>
              ))}
          </details>
        );
      })}
    </>
  );
}
export function SceneDesk({ b, p, patch, keep }: Props) {
  const [show, expand] = useState(false);
  const w = b.worlds.find((x) => x.path === p.path);
  const options = [...roster(b, w)].filter(
    ([k]) => !p.cast.some((r) => r.who === k),
  );
  const notes = (
    key:
      | "place"
      | "hour"
      | "weather"
      | "ambiance"
      | "goal"
      | "tension"
      | "ending"
      | "notes"
      | "threads"
      | "hidden"
      | "reveals"
      | "needs"
      | "summary",
    label: string,
    multi = false,
  ) => (
    <Text
      key={key}
      label={label}
      multi={multi}
      value={p[key]}
      set={(v) => patch((d) => (d[key] = v), key)}
    />
  );
  const list = checks(b, p);
  const extracted = passages(b, p);
  return (
    <section className="nvSide nvPile">
      <div className="eyebrow">Dans les coulisses</div>
      <details open>
        <summary>Cadre et point de vue</summary>
        <div className="nvPile">
          <Combo
            label="Chronologie"
            options={b.tracks.map((t) => [t.id, t.name])}
            value={p.path || "main"}
            set={(v) =>
              patch((d) => {
                d.path = v;
                d.tick = undefined;
              })
            }
          />
          <div className="nvPair">
            <TimeField
              book={b}
              label="Date du récit"
              value={p.at}
              set={(v) =>
                patch((d) => {
                  d.at = v;
                  d.tick =
                    w && v !== undefined
                      ? Math.max(0, timeOf(w, v))
                      : undefined;
                })
              }
            />
            {notes("hour", "Heure")}
          </div>
          {notes("place", "Lieu")}
          <Combo
            label="Point de vue"
            blank="Narrateur extérieur"
            value={p.pov}
            options={p.cast.map((x) => [x.who, x.name])}
            set={(v) => patch((d) => (d.pov = v))}
          />
          <Combo
            label="Voix narrative"
            options={pairs(["Première personne", "Troisième personne"])}
            value={p.person}
            set={(v) => patch((d) => (d.person = v as Page["person"]))}
          />
        </div>
      </details>
      <details>
        <summary>Personnages · {p.cast.length}</summary>
        <div className="nvPile">
          <Combo
            label="Ajouter un personnage"
            blank="Choisir…"
            value=""
            options={options}
            set={(v) => {
              const r = options.find((x) => x[0] === v);
              if (r) patch((d) => d.cast.push(role(...r)));
            }}
          />
          {p.cast.map((r, i) => (
            <details key={r.who}>
              <summary>
                {r.name} · {r.emotion}
              </summary>
              <div className="nvPile">
                {(["goal", "state", "privateGoal"] as const).map((k, j) => (
                  <Text
                    key={k}
                    label={["Objectif", "État physique", "Intention privée"][j]}
                    value={r[k]}
                    set={(v) => patch((d) => (d.cast[i][k] = v), r.who + k)}
                  />
                ))}
                <Combo
                  label="Émotion"
                  value={r.emotion}
                  options={pairs(emotions)}
                  set={(v) => patch((d) => (d.cast[i].emotion = v))}
                />
                <button
                  onClick={() =>
                    patch((d) => {
                      if (d.pov === r.who) d.pov = "";
                      d.cast.splice(i, 1);
                    })
                  }
                >
                  <Trash2 />
                  Retirer de la scène
                </button>
              </div>
            </details>
          ))}
          <label>
            <input
              type="checkbox"
              checked={show}
              onChange={(e) => expand(e.target.checked)}
            />
            Voix et souvenirs partageables
          </label>
          {show && <Profiles b={b} p={p} />}
        </div>
      </details>
      <details>
        <summary>Mise en scène</summary>
        <div className="nvPile">
          {notes("weather", "Météo")}
          {notes("ambiance", "Ambiance")}
          {notes("goal", "Objectif de la scène", true)}
          {notes("tension", "Tension", true)}
          {notes("ending", "Issue attendue", true)}
        </div>
      </details>
      <details>
        <summary>
          Mémoire du lecteur {list.length ? " · ⚠ " + list.length : ""}
        </summary>
        <div className="nvPile">
          <small>
            Avant cette scène ·{" "}
            {readerFacts(b.manuscript, p).join(" · ") || "aucun indice déclaré"}
          </small>
          <small>Un indice ou une expression exacte par ligne.</small>
          {notes("needs", "Doit déjà connaître", true)}
          {notes("reveals", "Découvre ici", true)}
          {notes("hidden", "Garder secret", true)}
          {notes("threads", "Fils d’intrigue", true)}
          {list.map((t) => (
            <small className="nvWarning" key={t}>
              {t}
            </small>
          ))}
        </div>
      </details>
      <details>
        <summary>
          Sources et notes{" "}
          {extracted.length ? " · " + extracted.length + " extraits" : ""}
        </summary>
        <div className="nvPile">
          <p>
            {p.source ||
              "Scène originale. Ajoutez une scène depuis une rencontre ou un journal avec le bouton Sources."}
          </p>
          {extracted.map((item, i) => (
            <div className="nvLine" key={i}>
              <strong>{item.name}</strong>
              <p>{item.text}</p>
              <button
                disabled={p.status === "Validée"}
                onClick={() => keep(item.text)}
              >
                <Plus />
                Insérer
              </button>
            </div>
          ))}
          {notes("notes", "Notes privées de l’auteur", true)}
          {notes("summary", "Résumé partageable pour la suite", true)}
        </div>
      </details>
    </section>
  );
}
export function Sources({
  b,
  parent,
  change,
  go,
  close,
  initial,
}: {
  initial?: string;
  b: Book;
  parent: string;
  change: ChangeBook;
  go: (k: string) => void;
  close: () => void;
}) {
  const [path, pick] = useState(initial || b.worlds[0]?.path || ""),
    [query, search] = useState("");
  const w = b.worlds.find((w) => w.path === path);
  const events = w ? sourceEvents(w) : [];
  const results = w
    ? events.map((e) => ({
        id: e.id,
        title: dateLabel(b, e.at) + " · " + e.act + " · " + e.what,
      }))
    : b.meetings.map((m) => ({ id: m.id, title: m.title + " · " + m.place }));
  const filtered = results.filter((s) =>
    s.title.toLowerCase().includes(query.toLowerCase()),
  );
  function add(id = "") {
    let k = "";
    change((d) => {
      if (w && !id) {
        k = adaptWorld(d, b, w);
        return;
      }
      const p = appendPage(d, "Scène", parent);
      k = p.id;
      if (w)
        stageEvent(
          p,
          w,
          events.find((e) => e.id === id)!,
          roster(b, w),
        );
      else
        stageMeeting(
          p,
          b.meetings.find((m) => m.id === id)!,
        );
    });
    go(k);
    close();
  }
  return (
    <Modal title="Sources du récit" close={close}>
      <div className="nvPile">
        <Combo
          label="Source"
          blank="Tables rondes"
          value={path}
          set={pick}
          options={b.worlds.map((w) => [
            w.path,
            b.tracks.find((t) => t.id === w.path)?.name || w.path,
          ])}
        />
        {w && (
          <>
            <small>
              Ajouter un plan par siècle, jusqu’à douze chapitres par tome et
              trois temps forts par chapitre. Seuls les faits publics sont
              utilisés. La simulation et le texte existant sont conservés.
            </small>
            <button
              className="primary"
              disabled={!events.length}
              onClick={() => add()}
            >
              Adapter la saga publique
            </button>
          </>
        )}
        <Text
          label="Chercher une rencontre ou un événement"
          value={query}
          set={search}
        />
        <small>
          {filtered.length} résultats · Choisir une source crée une scène avec
          sa distribution. Les répliques publiques restent à sélectionner dans «
          Sources et notes ».
        </small>
        {filtered.slice(0, 50).map((s) => (
          <button key={s.id} onClick={() => add(s.id)}>
            {s.title}
          </button>
        ))}
        {filtered.length > 50 && (
          <small>
            Affichage limité aux 50 premiers résultats. Affinez votre recherche.
          </small>
        )}
      </div>
    </Modal>
  );
}
