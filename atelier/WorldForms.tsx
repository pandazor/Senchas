import { enableHistory } from "./horizonModel";
import { useState } from "react";
import { Plus } from "lucide-react";
import { type Book, type Edit, id, newCard, who } from "./model";
import {
  type Actor,
  type Goal,
  type World,
  goal,
  place,
  profile,
  periods,
  acts,
  families,
  skills,
  policiesWorld,
  circulation,
  paces,
  span,
  shift,
  dayAt,
  moment,
} from "./worldModel";
import { createWorld, addSignal, aims, completed, where } from "./world";
import { items, Tick, TimeField } from "./Time";
import { Combo, NumberBox, Text, Remove } from "./ui";
import { Scale } from "./ChangeForm";
import { atDate } from "./evolutionCore";
export type Desk = {
  book: Book;
  w: World;
  change: (fn: (draft: World, b: Book) => void, key?: string) => void;
};
export function NewRun({
  book,
  edit,
  select,
}: {
  book: Book;
  edit: Edit;
  select: (id: string) => void;
}) {
  const [plots, enable] = useState(true);
  const [title, name] = useState("Entre deux chapitres");
  const [path, base] = useState("main");
  const [start, from] = useState(atDate(book));
  const [end, to] = useState(
    shift(book.clock, start, book.clock === "Chapitre" ? 4 : 20),
  );
  const [pace, set] = useState<World["pace"]>(
    ["Jour", "Date"].includes(book.clock) ? "Quotidien" : "Narratif",
  );
  const range = span(book.clock, start, end);
  const daily = ["Jour", "Date"].includes(book.clock);
  const [first, write] = useState("");
  const needs = !book.cards.some((c) => c.agent);
  function submit() {
    edit((b) => {
      if (needs) b.cards.push(newCard(first.trim()));
      const next = createWorld(b, title, start, end, path);
      enableHistory(b, next);
      next.pace = pace;
      next.plots.enabled = plots;
      next.saga.enabled = plots;
      select(next.path);
    });
  }
  return (
    <div className="storyStack">
      <h2>Nouvelle simulation</h2>
      <p>
        Les souvenirs et sentiments retenus au départ sont copiés dans un
        parcours indépendant. Les personnages actifs y participent. Tu peux
        modifier la distribution avant de lancer le temps.
      </p>
      <Tick
        label="Intrigues autonomes · créations sur proposition"
        value={plots}
        set={enable}
      />
      <Text label="Nom de la simulation" value={title} set={name} />
      {needs && <Text label="Premier personnage" value={first} set={write} />}
      <Combo
        label="Parcours de départ"
        value={path}
        set={(v) => {
          base(v);
          const n = atDate(book, { path: v });
          from(n);
          to(shift(book.clock, n, 20));
        }}
        options={book.tracks.map((t) => [t.id, t.name])}
      />
      <div className="wGrid">
        <TimeField
          required
          book={book}
          label={"Début · " + book.clock}
          value={start}
          set={(n) => from(n ?? start)}
        />
        <TimeField
          required
          book={book}
          label="Fin incluse"
          value={end}
          set={(n) => to(n ?? end)}
        />
      </div>
      {daily && (
        <div className="row wrap">
          {[1, 5, 10].map((n) => (
            <button
              key={n}
              onClick={() => to(shift(book.clock, start, 365 * n - 1))}
            >
              {n === 1 ? "365 jours" : 365 * n + " jours"}
            </button>
          ))}
        </div>
      )}
      <Combo
        label="Précision du temps"
        value={pace}
        set={(v) => set(v as World["pace"])}
        options={items(daily ? paces : ["Narratif"])}
      />
      <small>
        {pace === "Narratif"
          ? "Une décision par unité du récit."
          : pace === "Quotidien"
            ? "Quatre périodes par jour."
            : "Une période par heure."}{" "}
        Les périodes silencieuses sont ignorées dans le journal.{" "}
        {range ? range.toLocaleString("fr") + " unités." : "Vérifie les dates."}
      </small>
      <button
        className="primary"
        disabled={!title.trim() || !range || (needs && !first.trim())}
        onClick={submit}
      >
        Créer le parcours
      </button>
    </div>
  );
}
type Choices = [string, string][];
export const names = (b: Book, w: World, exclude = ""): Choices =>
  w.people.filter((p) => p.who !== exclude).map((p) => [p.who, who(b, p.who)]);
const addresses = (w: World): Choices => w.places.map((p) => [p.id, p.name]);
function Many({
  options,
  value,
  set,
  title,
}: {
  options: Choices;
  value: string[];
  set: (v: string[]) => void;
  title: string;
}) {
  return (
    <details>
      <summary>
        {title} · {value.length}
      </summary>
      <div className="row wrap">
        {options.map(([k, n]) => (
          <Tick
            key={k}
            label={n}
            value={value.includes(k)}
            set={(v) => set(v ? [...value, k] : value.filter((x) => x !== k))}
          />
        ))}
      </div>
    </details>
  );
}
export function GoalEditor({
  book,
  w,
  g,
  modify,
  remove,
  except,
  template = false,
}: {
  book: Book;
  w: World;
  g: Goal;
  modify: (v: Partial<Goal>) => void;
  remove: () => void;
  except?: string;
  template?: boolean;
}) {
  const participants = names(book, w, except);
  return (
    <details className="wBox">
      <summary>
        {g.title || "Sans titre"} · {g.action} {g.major ? "· majeur" : ""}
      </summary>
      <div className="storyStack">
        <Text
          label={template ? "Nom de l’action" : "Objectif"}
          value={g.title}
          set={(title) => modify({ title })}
        />
        <div className="wGrid">
          <label>
            Action
            <select
              value={g.action}
              onChange={(e) => modify({ action: e.target.value })}
            >
              {Object.entries(families).map(([k, v]) => (
                <optgroup label={k} key={k}>
                  {v.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <Combo
            label="Destinataire"
            value={g.target}
            options={participants}
            blank="Seul"
            set={(target) => modify({ target })}
          />
          <Combo
            label="Lieu requis"
            value={g.location}
            options={addresses(w)}
            blank="Tout lieu accessible"
            set={(location) => modify({ location })}
          />
          <NumberBox
            label="Réussite de base (%)"
            max={100}
            value={g.chance}
            set={(chance) => modify({ chance })}
          />
        </div>
        <Text label="Motivation" value={g.why} set={(why) => modify({ why })} />
        <div className="wGrid">
          <Scale
            label="Importance"
            value={g.importance}
            set={(importance) => modify({ importance })}
          />
          <Scale
            label="Urgence"
            value={g.urgency}
            set={(urgency) => modify({ urgency })}
          />
          <TimeField
            book={book}
            label="À partir de"
            value={g.since}
            set={(since) => modify({ since })}
          />
          <TimeField
            book={book}
            label="Échéance"
            value={g.due}
            set={(due) => modify({ due })}
          />
        </div>
        <div className="row wrap">
          <Tick
            label="Secret"
            value={g.secret}
            set={(secret) => modify({ secret })}
          />
          <Tick
            label="Décision majeure"
            value={g.major}
            set={(major) => modify({ major })}
          />
          <Tick
            label="Persévérer après un échec"
            value={g.fixed}
            set={(fixed) => modify({ fixed })}
          />
        </div>
        {g.target && (
          <details>
            <summary>Répliques de la rencontre</summary>
            <div className="storyStack">
              <Text
                label="Ouverture"
                value={g.opening}
                set={(opening) => modify({ opening })}
              />
              <Text
                label="Réponse en cas de réussite"
                value={g.positive}
                set={(positive) => modify({ positive })}
              />
              <Text
                label="Réponse en cas d’échec"
                value={g.negative}
                set={(negative) => modify({ negative })}
              />
            </div>
          </details>
        )}
        <details>
          <summary>Conditions et conséquences</summary>
          <div className="storyStack">
            <small>
              Un personnage persévérant réessaie avec un délai croissant, même
              après l’échéance. Un veto met fin à sa tentative. Saisis le nom
              exact d’une action, d’un objectif réussi ou d’une intervention.
              Sans condition, l’objectif est disponible dès sa date de début.
            </small>
            {(
              ["requires", "stop", "success", "abandon", "sacrifice"] as const
            ).map((key, i) => (
              <Text
                key={key}
                label={
                  [
                    "Déclencher après",
                    "Abandonner après",
                    "Conséquence de la réussite",
                    "Motif d’abandon",
                    "Sacrifice consenti",
                  ][i]
                }
                value={g[key]}
                set={(v) => modify({ [key]: v })}
              />
            ))}
            <Many
              title="Soutiens"
              value={g.helpers}
              options={participants}
              set={(helpers) => modify({ helpers })}
            />
            <Many
              title="Rivaux"
              value={g.rivals}
              options={participants}
              set={(rivals) => modify({ rivals })}
            />
          </div>
        </details>
        <button className="danger" onClick={remove}>
          Retirer {template ? "ce modèle" : "cet objectif"}
        </button>
      </div>
    </details>
  );
}
export function People({
  desk,
  selected,
  select,
}: {
  desk: Desk;
  selected: string;
  select: (v: string) => void;
}) {
  const { w, book, change } = desk;
  const p = w.people.find((a) => a.who === selected) || w.people[0];
  const [name, set] = useState("");
  function patch(fn: (a: Actor) => void) {
    change((d) => fn(d.people.find((x) => x.who === p.who)!));
  }
  const period = moment(w).part;
  const extras = book.cards.filter(
    (c) => c.agent && !w.people.some((a) => a.who === c.id),
  );
  return (
    <div className="storyStack">
      <div className="row wrap">
        <div className="fill">
          <Combo
            label="Personnage"
            value={p?.who || ""}
            options={names(book, w)}
            set={select}
          />
        </div>
        {extras.length > 0 && (
          <Combo
            label="Inviter un agent"
            options={extras.map((c) => [c.id, c.name])}
            blank="Choisir…"
            value=""
            set={(k) => {
              if (k) {
                change((d) => d.people.push(profile(k)));
                select(k);
              }
            }}
          />
        )}
      </div>
      <details>
        <summary>Créer un personnage</summary>
        <div className="row wrap">
          <Text label="Nom" value={name} set={set} />
          <button
            disabled={!name.trim()}
            onClick={() => {
              const c = newCard(name.trim());
              change((d, b) => {
                b.cards.push(c);
                d.people.push(profile(c.id));
              });
              select(c.id);
              set("");
            }}
          >
            Créer et inviter
          </button>
        </div>
      </details>
      {p && (
        <div className="storyStack" key={p.who}>
          <div className="row wrap">
            <Combo
              label="Liberté individuelle"
              value={p.mode}
              set={(mode) => patch((a) => (a.mode = mode as Actor["mode"]))}
              options={items(policiesWorld)}
              blank="Selon le parcours"
            />
            <Tick
              label="Participe"
              value={p.enabled}
              set={(v) => patch((a) => (a.enabled = v))}
            />
            <Tick
              label="Protéger des actes majeurs"
              value={p.protected}
              set={(v) => patch((a) => (a.protected = v))}
            />
          </div>
          <details className="wBox">
            <summary>Tempérament et emploi du temps</summary>
            <div className="storyStack">
              <div className="wGrid">
                {skills.map((s) => (
                  <Scale
                    key={s}
                    label={s}
                    value={p.skills[s] ?? 3}
                    set={(n) => patch((a) => (a.skills[s] = n))}
                  />
                ))}
              </div>
              {periods.map((t, i) => (
                <div key={t} className="wGrid">
                  <Combo
                    label={t + (period === i ? " · en cours" : "")}
                    value={p.schedule[i]}
                    blank="Lieu par défaut"
                    options={addresses(w)}
                    set={(v) => patch((a) => (a.schedule[i] = v))}
                  />
                  <Combo
                    label={"Activité · " + t}
                    options={items(
                      acts.filter((s) =>
                        [
                          "Travailler",
                          "Étudier",
                          "Se reposer",
                          "Prier",
                          "Visiter",
                          "Vérifier",
                          "Négocier",
                          "Surveiller",
                          "Boire",
                          "Réfléchir",
                        ].includes(s),
                      ),
                    )}
                    value={p.activities[i]}
                    set={(v) => patch((a) => (a.activities[i] = v))}
                  />
                </div>
              ))}
              <small>
                Position actuelle ·{" "}
                {w.places.find((l) => l.id === where(w, p.who))?.name ||
                  "absent, en trajet ou accès fermé"}
                . Le premier lieu sert de point de rendez-vous par défaut.
              </small>
            </div>
          </details>
          <div className="row wrap">
            <h2 className="fill">Objectifs</h2>
            <button
              onClick={() =>
                patch((a) => a.goals.push(goal("Nouvel objectif")))
              }
            >
              <Plus />
              Objectif
            </button>
          </div>
          {w.actions.length > 0 && (
            <Combo
              label="Appliquer un modèle"
              value=""
              blank="Choisir…"
              options={w.actions.map((a) => [a.id, a.title])}
              set={(v) => {
                const template = w.actions.find((a) => a.id === v);
                if (template)
                  patch((a) =>
                    a.goals.push({
                      ...structuredClone(template),
                      target: template.target === p.who ? "" : template.target,
                      id: id(),
                    }),
                  );
              }}
            />
          )}
          {aims(w, p).map((g, i) => {
            const e = completed(w, g);
            return e || i >= p.goals.length ? (
              <small key={g.id}>
                {g.title} · {e?.result || "Né d’une rencontre"}
              </small>
            ) : (
              <GoalEditor
                key={g.id}
                book={book}
                w={w}
                except={p.who}
                g={g}
                remove={() => patch((a) => a.goals.splice(i, 1))}
                modify={(v) => patch((a) => Object.assign(a.goals[i], v))}
              />
            );
          })}
          {!p.goals.length && (
            <p>
              Sans objectif, les habitudes et les occasions de rencontre guident
              les initiatives.
            </p>
          )}
        </div>
      )}
      <details>
        <summary>
          Catalogue · {acts.length} actions et {w.actions.length} modèles
        </summary>
        <div className="storyStack">
          <small>
            Enregistre une action avec ses conditions puis applique-la à
            plusieurs personnages.
          </small>
          {w.actions.map((g, i) => (
            <GoalEditor
              template
              key={g.id}
              g={g}
              w={w}
              book={book}
              modify={(v) => change((d) => Object.assign(d.actions[i], v))}
              remove={() => change((d) => d.actions.splice(i, 1))}
            />
          ))}
          <button
            onClick={() =>
              change((d) => d.actions.push(goal("Nouvelle action")))
            }
          >
            Ajouter un modèle
          </button>
        </div>
      </details>
    </div>
  );
}
export function Places({ book, w, change }: Desk) {
  return (
    <div className="storyStack">
      <div className="row wrap">
        <h2 className="fill">Lieux et accès</h2>
        <button
          onClick={() => change((d) => d.places.push(place("Nouveau lieu")))}
        >
          <Plus />
          Lieu
        </button>
      </div>
      <small>
        Indique les heures de 0 à 24. Pour ouvrir de nuit, choisis une fermeture
        avant l’ouverture. Une liste d’accès vide autorise tout le monde.
      </small>
      {w.places.map((p, i) => (
        <details key={p.id} className="wBox">
          <summary>
            {p.name} · {p.open} h – {p.close} h
          </summary>
          <div className="storyStack">
            <Text
              label="Nom du lieu"
              value={p.name}
              set={(v) => change((d) => (d.places[i].name = v))}
            />
            <Text
              label="Description"
              value={p.description}
              set={(v) => change((d) => (d.places[i].description = v))}
            />
            <div className="wGrid">
              {(["open", "close", "travel"] as const).map((k, j) => (
                <NumberBox
                  key={k}
                  min={j === 1 ? 1 : 0}
                  max={j === 1 ? 24 : 23}
                  label={["Ouverture", "Fermeture", "Trajet en heures"][j]}
                  value={p[k]}
                  set={(v) => change((d) => (d.places[i][k] = v))}
                />
              ))}
            </div>
            <Many
              title="Accès réservé"
              value={p.allowed}
              options={names(book, w)}
              set={(v) => change((d) => (d.places[i].allowed = v))}
            />
            {i > 0 && !w.log.some((e) => e.place === p.id) && (
              <button
                onClick={() =>
                  change((d) => {
                    d.places.splice(i, 1);
                    for (const a of d.people)
                      a.schedule = a.schedule.map((l) => (l === p.id ? "" : l));
                  })
                }
              >
                Retirer ce lieu
              </button>
            )}
          </div>
        </details>
      ))}
    </div>
  );
}
export function Signals({ book, w, change }: Desk) {
  const people = names(book, w);
  return (
    <div className="storyStack">
      <div className="row wrap">
        <h2 className="fill">Informations en circulation</h2>
        <button
          disabled={!people.length}
          onClick={() =>
            change((d) => {
              const s = addSignal(d, people[0][0], "");
              s.rule = "Jamais";
            })
          }
        >
          <Plus />
          Information
        </button>
      </div>
      <small>
        Seuls les sujets ajoutés ici peuvent circuler spontanément. Les secrets
        du Lore restent en dehors de la simulation. Une information déjà relayée
        conserve sa provenance.
      </small>
      {w.signals.map((s, i) => {
        const path = w.log.filter((e) => e.news?.root === s.id);
        return (
          <details key={s.id} className="wBox">
            <summary>
              {s.text || "Nouvelle information"} · {s.rule} · {path.length}{" "}
              relais
            </summary>
            <div className="storyStack">
              {path.length > 0 && (
                <div className="wChain">
                  <b>
                    {who(book, s.from)} · {s.source}
                  </b>
                  {path.map((e) => (
                    <div
                      key={e.id}
                      style={{ marginLeft: Math.min(4, e.news!.hops) * 10 }}
                    >
                      ↳ {who(book, e.actor)} → {who(book, e.target)} · {e.at} ·{" "}
                      {e.news?.certainty}/5<p>{e.what}</p>
                    </div>
                  ))}
                </div>
              )}
              <fieldset className="storyStack" disabled={!!path.length}>
                <Text
                  label="Message d’origine"
                  value={s.text}
                  set={(v) => change((d) => (d.signals[i].text = v))}
                />
                <Text
                  label="Sujet commun à confronter"
                  value={s.topic}
                  set={(v) => change((d) => (d.signals[i].topic = v))}
                />
                <Text
                  label="Source"
                  value={s.source}
                  set={(v) => change((d) => (d.signals[i].source = v))}
                />
                <div className="wGrid">
                  <Combo
                    label="Détenteur"
                    value={s.from}
                    options={people}
                    set={(v) => change((d) => (d.signals[i].from = v))}
                  />
                  <TimeField
                    required
                    book={book}
                    label="Disponible dès"
                    value={s.at}
                    set={(v) =>
                      change((d) => (d.signals[i].at = v ?? dayAt(w)))
                    }
                  />
                </div>
                <Scale
                  label="Certitude"
                  value={s.certainty}
                  set={(v) => change((d) => (d.signals[i].certainty = v))}
                />
                <Text
                  multi
                  label="Versions successives · une par relais"
                  value={s.versions.join("\n")}
                  set={(v) =>
                    change((d) => (d.signals[i].versions = v.split("\n")))
                  }
                />
              </fieldset>
              <Combo
                label="Transmission"
                value={s.rule}
                options={items(circulation)}
                set={(v) =>
                  change((d) => (d.signals[i].rule = v as typeof s.rule))
                }
              />
              {s.rule === "Confident" && (
                <Combo
                  label="Confident autorisé"
                  blank="Personne"
                  value={s.confidant}
                  options={names(book, w, s.from)}
                  set={(v) => change((d) => (d.signals[i].confidant = v))}
                />
              )}
              {s.rule === "Condition" && (
                <Text
                  label="Après la réussite de"
                  value={s.condition}
                  set={(v) => change((d) => (d.signals[i].condition = v))}
                />
              )}
              <small>
                {
                  {
                    Libre:
                      "De proche en proche, sans confirmation par simple répétition.",
                    Jamais: "Ne sort pas de chez sa source.",
                    Condition:
                      "Nom exact d’un objectif accompli ou d’une intervention.",
                    Confident: "Réservé au seul destinataire choisi.",
                    Faveur:
                      "Après une protection ou un soutien reçu, avec une confiance d’au moins 3.",
                    Pression: "Après une menace réussie du destinataire.",
                    Accident:
                      "Une indiscrétion est possible selon l’impulsivité.",
                  }[s.rule]
                }
              </small>
              {!path.length && (
                <Remove
                  label="Retirer ce sujet"
                  action={() => change((d) => d.signals.splice(i, 1))}
                />
              )}
            </div>
          </details>
        );
      })}
    </div>
  );
}
