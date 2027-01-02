import { useState } from "react";
import {
  Split,
  MessagesSquare,
  PenLine,
  Play,
  Plus,
  Clock3,
  Archive,
  BookOpen,
  FileText,
  Download,
  ChevronRight,
  ListTree,
  Network,
  Copy,
} from "lucide-react";
import {
  type Props,
  type Scene,
  type Choice,
  type Book,
  type Line,
  paragraphs,
  id,
  freshLine,
  freshScene,
  freshChoice,
  removeScene,
  who,
  intents,
  problems,
  gameScene,
  canSpeak,
  learn,
} from "./model";
import {
  Library,
  Text,
  NumberBox,
  Modal,
  Photo,
  Combo,
  Remove,
  options,
  matches,
  Avatar,
} from "./ui";
import { download } from "./storage";
import { gate, gates } from "./gates";
import { Tree, BranchIndex } from "./Tree";
import { Dialogue } from "./Dialogue";
import { Discoveries } from "./Knowledge";
import { QuestMap } from "./QuestMap";
import { ending, campaignOf, questOf } from "./quests";
import { Preview } from "./Preview";

type Patch<T> = (change: Partial<T>, key?: string) => void;
function Tags({
  label,
  values,
  set,
}: {
  label: string;
  values: string[];
  set: (v: string[]) => void;
}) {
  const [input, write] = useState("");
  function add() {
    const v = input.trim();
    if (v && !values.includes(v)) set([...values, v]);
    write("");
  }
  return (
    <div className="tags">
      <div className="row end">
        <label className="fill">
          {label}
          <input
            list="gateList"
            value={input}
            placeholder="Choisir ou écrire une condition"
            onChange={(e) => write(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") add();
            }}
          />
        </label>
        <button aria-label={"Ajouter · " + label} onClick={add}>
          <Plus />
        </button>
      </div>
      {values.map((k) => (
        <button
          key={k}
          className="chip"
          onClick={() => set(values.filter((v) => v !== k))}
        >
          {gate(k)} ×
        </button>
      ))}
    </div>
  );
}
function Lines({
  b,
  items,
  set,
}: {
  b: Book;
  items: Line[];
  set: (v: Line[], key?: string) => void;
}) {
  return (
    <section>
      <div className="row wrap">
        <h3 className="fill">Dialogue</h3>
        <button onClick={() => set([...items, freshLine()])}>
          <Plus />
          Réplique
        </button>
      </div>
      {items.map((l, i) => {
        function patch(a: Partial<Line>) {
          set(
            items.map((v) => (v.id === l.id ? { ...l, ...a } : v)),
            l.id,
          );
        }
        return (
          <div key={l.id} className="speechEdit">
            <div className="row end wrap">
              <Combo
                label="Voix"
                blank="Narration"
                options={options(b.cards)}
                value={l.speaker}
                set={(speaker) =>
                  patch({ speaker, fact: speaker ? l.fact : "" })
                }
              />
              {l.speaker && (
                <Combo
                  label="Savoir requis"
                  blank="Aucun"
                  options={paragraphs(b).map((p) => [p.id, p.title])}
                  value={l.fact}
                  set={(fact) => patch({ fact })}
                />
              )}
              {i > 0 && (
                <button
                  title="Monter"
                  onClick={() => {
                    const a = items.slice();
                    a.splice(i, 1);
                    a.splice(i - 1, 0, l);
                    set(a);
                  }}
                >
                  ↑
                </button>
              )}
              <Remove action={() => set(items.filter((v) => v !== l))} />
            </div>
            <textarea
              rows={2}
              placeholder="Écrire la réplique…"
              aria-label={"Réplique " + (i + 1)}
              value={l.line}
              onChange={(e) => patch({ line: e.target.value })}
            />
            {!canSpeak(b, l) && (
              <small className="alert">
                {canSpeak(b, l, true)
                  ? "Réplique réservée aux confidents."
                  : "Réplique masquée. Vérifiez le savoir total et le droit de parole."}
              </small>
            )}
          </div>
        );
      })}
    </section>
  );
}
function ChoiceEditor({
  b,
  route,
  c,
  patch,
  remove,
  clone,
}: {
  b: Book;
  c: Choice;
  route: (key: string) => void;
  patch: Patch<Choice>;
  remove: () => void;
  clone: () => void;
}) {
  function change(i: number, a: string[]) {
    const need = c.need.slice();
    if (a.length) need[i] = a;
    else need.splice(i, 1);
    patch({ need });
  }
  return (
    <>
      <Text
        label="Choix proposé"
        value={c.label}
        set={(label) => patch({ label }, "label")}
      />
      <Text
        label="Conséquence immédiate"
        multi
        value={c.result}
        set={(result) => patch({ result }, "result")}
      />
      <Text
        label="Conséquence différée · note d’écriture"
        value={c.later}
        set={(later) => patch({ later }, "later")}
      />
      <div className="grid">
        <Combo
          label="Intention"
          value={c.intent}
          options={Object.entries(intents)}
          set={(v) => patch({ intent: v as Choice["intent"] })}
        />
        <Combo
          label="Suite dans l’atelier"
          blank="Automatique · suite commune ou fin"
          options={[
            ["@end", "Fin du parcours"],
            ...b.scenes.map(
              (s) => [s.id, "Scène · " + s.title] as [string, string],
            ),
          ]}
          value={c.end ? "@end" : c.next}
          set={route}
        />
      </div>
      <section>
        <p>
          En automatique, le premier chapitre qui suit cette scène prend le
          relais. « Fin du parcours » arrête la lecture même si cette suite
          existe.
        </p>
        <h3>Conditions</h3>
        <p>
          Toutes les conditions d’une ligne doivent être remplies. Une seule
          ligne suffit.
        </p>
        {c.need.map((a, i) => (
          <Tags
            key={i}
            label={(i ? "OU · " : "") + "Groupe " + (i + 1)}
            values={a}
            set={(v) => change(i, v)}
          />
        ))}
        <Tags
          label={
            c.need.length ? "OU · Autre possibilité" : "Ajouter une condition"
          }
          values={[]}
          set={(v) => change(c.need.length, v)}
        />
        <label className="check">
          <input
            type="checkbox"
            checked={c.hidden}
            onChange={(e) => patch({ hidden: e.target.checked })}
          />
          Masquer ce choix si ses conditions manquent
        </label>
      </section>
      <section>
        <h3>Effets</h3>
        <div className="grid">
          {(
            [
              ["cost", "Coût en biens"],
              ["reward", "Crédits gagnés"],
              ["trade", "Réputation marchand"],
              ["under", "Réputation receleur"],
              ["wait", "Attente du chapitre (s)"],
            ] as const
          ).map(([k, t]) => (
            <NumberBox
              key={k}
              label={t}
              min={k === "trade" || k === "under" ? -100 : 0}
              max={k === "wait" ? 3600 : 10000}
              value={c[k]}
              set={(n) => patch({ [k]: n })}
            />
          ))}
          <Combo
            label="Issue"
            value={c.outcome}
            blank="Résolue"
            options={[["partial", "Partielle"]]}
            set={(v) => patch({ outcome: v as Choice["outcome"] })}
          />
          <Combo
            label="Route · atelier"
            value={c.access}
            blank="Aucun effet"
            options={[
              ["Ouvrir", "Ouvrir"],
              ["Fermer", "Fermer"],
            ]}
            set={(v) => patch({ access: v as Choice["access"] })}
          />
          <Text
            label="Nom de la route"
            value={c.route}
            set={(route) => patch({ route }, "route")}
          />
        </div>
        <Tags
          label="Conditions acquises · atelier"
          values={c.set}
          set={(set) => patch({ set })}
        />
      </section>
      <Discoveries
        b={b}
        items={c.learn}
        set={(learn, key) => patch({ learn }, key)}
      />
      <Lines
        b={learn(b, c.learn)}
        items={c.lines}
        set={(lines, k) => patch({ lines }, k)}
      />
      <div className="row wrap">
        <button onClick={clone}>
          <Copy />
          Dupliquer
        </button>
        <button className="danger" onClick={remove}>
          Supprimer le choix
        </button>
      </div>
    </>
  );
}
function Writing({
  b,
  s,
  patch,
  focus,
  add,
  remove,
  openCard,
}: {
  b: Book;
  s: Scene;
  patch: Patch<Scene>;
  focus: (k: string) => void;
  add: () => void;
  remove: () => void;
  openCard: (k: string) => void;
}) {
  const errors = problems(s, Object.keys(gates));
  return (
    <div className="sheet">
      <div className="row wrap">
        <span className="eyebrow fill">Fiche d’écriture</span>
        <Photo value={s.image} set={(image) => patch({ image })} />
      </div>
      <div className="grid">
        <Text
          label="Titre de la scène"
          value={s.title}
          set={(title) => patch({ title }, "title")}
        />
        <Text
          label="Catégorie"
          value={s.category}
          set={(category) => patch({ category }, "category")}
        />
      </div>
      <Text
        label="Texte d’ouverture"
        multi
        value={s.body}
        set={(body) => patch({ body }, "body")}
      />
      <Text
        label="Notes secrètes de l’auteur"
        multi
        value={s.notes}
        set={(notes) => patch({ notes }, "notes")}
      />
      <section>
        <h3>Fiches en jeu</h3>
        <div className="row wrap">
          {s.participants.map((k) => (
            <div key={k} className="row">
              <button onClick={() => openCard(k)}>
                <Avatar c={b.cards.find((c) => c.id === k)!} />
                {who(b, k)}
              </button>
              <button
                aria-label={"Retirer " + who(b, k)}
                onClick={() =>
                  patch({ participants: s.participants.filter((i) => i !== k) })
                }
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <Combo
          label="Associer une fiche"
          blank="Personnage, faction, objet…"
          value=""
          options={options(
            b.cards.filter((c) => !s.participants.includes(c.id)),
          )}
          set={(k) => {
            if (k) patch({ participants: [...s.participants, k] });
          }}
        />
      </section>
      <Lines b={b} items={s.lines} set={(lines, k) => patch({ lines }, k)} />
      <section>
        <div className="row wrap">
          <h3 className="fill">Choix et conséquences</h3>
          <button onClick={add}>
            <Plus />
            Ajouter un choix
          </button>
        </div>
        {s.choices.map((c, i) => (
          <button key={c.id} className="block" onClick={() => focus(c.id)}>
            {i + 1} · {c.label}
            <ChevronRight />
          </button>
        ))}
      </section>
      <section>
        <h3>Déclenchement</h3>
        <label className="check">
          <input
            type="checkbox"
            checked={s.draft}
            onChange={(e) => patch({ draft: e.target.checked })}
          />
          Classer dans les brouillons
        </label>
        <Combo
          label="Après la scène"
          value={s.after}
          blank="Aucune scène requise"
          options={b.scenes
            .filter((n) => n.id !== s.id)
            .map((n) => [n.id, n.title])}
          set={(after) => patch({ after })}
        />
        <div className="grid">
          {(
            [
              ["chapter", "Chapitre · 0 pour un événement"],
              ["priority", "Priorité"],
              ["delay", "Délai avant apparition (s)"],
              ["duration", "Durée après acceptation (s)"],
            ] as const
          ).map(([k, t]) => (
            <NumberBox
              key={k}
              label={t}
              value={s[k]}
              set={(n) => patch({ [k]: n })}
            />
          ))}
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={s.random}
            onChange={(e) => patch({ random: e.target.checked })}
          />
          Ajouter un délai aléatoire du jeu
        </label>
        <Tags
          label="Prérequis de la scène"
          values={s.when}
          set={(when) => patch({ when })}
        />
        <Text
          label="En cas d’expiration"
          value={s.timeout}
          set={(timeout) => patch({ timeout }, "timeout")}
        />
      </section>
      <section>
        <h3>Extrait pour le catalogue de jeu</h3>
        <code>{s.id}</code>
        {errors.map((e) => (
          <p role="alert" key={e}>
            {e}
          </p>
        ))}
        <p>
          Seuls les champs reconnus par le catalogue sont inclus. Dialogues
          supplémentaires, routes, suites personnalisées, savoirs et notes
          restent dans le projet. L’ordre des chapitres est à vérifier dans le
          catalogue complet.
        </p>
        <div className="row wrap">
          <button
            disabled={!!errors.length}
            onClick={() => download(s.id, gameScene(s))}
          >
            <Download />
            Extrait de la scène
          </button>
          <button className="danger" onClick={remove}>
            Supprimer la scène
          </button>
        </div>
      </section>
    </div>
  );
}
const isDraft = (s: Scene) => s.draft;
const groups = [
  ["Brouillons", FileText, isDraft],
  ["Chapitres", BookOpen, (s: Scene) => !isDraft(s) && !!s.chapter],
  ["Événements", Archive, (s: Scene) => !isDraft(s) && !s.chapter],
] as const;
export function Scenes({
  book: b,
  edit,
  scene: s,
  select,
  openCard,
  rehearse,
}: Props & {
  scene?: Scene;
  rehearse: () => void;
  select: (id: string) => void;
  openCard: (k: string) => void;
}) {
  const [q, filter] = useState(""),
    [mode, view] = useState("Arbre des choix"),
    [origin, setOrigin] = useState(""),
    [choice, focus] = useState("");
  const start =
    (mode === "Aperçu" && b.scenes.find((n) => n.id === origin)) || s;
  const current = s?.choices.find((c) => c.id === choice);
  function patch(change: Partial<Scene>, key?: string) {
    edit(
      (d) =>
        Object.assign(
          d.scenes.find((n) => n.id === s!.id)!,
          change,
        ),
      key && s!.id + key,
    );
  }
  function pick(k: string) {
    focus("");
    select(k);
    setOrigin(k);
    if (mode === "Parcours") view("Arbre des choix");
  }
  function create() {
    const next = freshScene();
    edit((d) => d.scenes.unshift(next));
    pick(next.id);
    filter("");
    view("Écriture");
  }
  function add() {
    const c = freshChoice();
    patch({ choices: [...s!.choices, c] });
    focus(c.id);
  }
  const found = b.scenes.filter((c) =>
    matches(c.title + " " + c.category + " " + c.body, q),
  );
  const bound = new Set(
    b.campaigns?.flatMap((g) => g.quests.flatMap((t) => t.scenes)),
  );
  const selectedGroup = s && campaignOf(b, s.id);
  const selectedQuest = s && questOf(selectedGroup, s.id);
  const grouped = (b.campaigns ?? []).map((g) => {
    const entries = g.quests.flatMap((t) =>
      t.scenes
        .map((key) => found.find((n) => n.id === key))
        .filter((v): v is Scene => !!v),
    );
    return entries.length ? (
      <details key={g.id} open>
        <summary>
          {g.title || "Campagne sans titre"}
          <span>{entries.length}</span>
        </summary>
        {entries.map((v) => (
          <button
            key={v.id}
            className={"item " + (s === v ? "active" : "")}
            onClick={() => pick(v.id)}
          >
            <BookOpen />
            <span>{v.title || "Sans titre"}</span>
          </button>
        ))}
      </details>
    ) : null;
  });
  const modes = [
    ["Écriture", PenLine],
    ["Arbre des choix", Split],
    ["Dialogues", MessagesSquare],
    ["Parcours", ListTree],
    ["Graphe global", Network],
  ] as const;
  return (
    <>
      <Library title="Bibliothèque" query={q} set={filter} create={create}>
        {grouped}
        {groups.map(([title, Icon, test]) => {
          const entries = found.filter((x) => !bound.has(x.id) && test(x));
          return entries.length ? (
            <details key={title} open>
              <summary>
                {title}
                <span>{entries.length}</span>
              </summary>
              {entries.map((v) => (
                <button
                  className={"item " + (v === s ? "active" : "")}
                  key={v.id}
                  onClick={() => pick(v.id)}
                >
                  <Icon />
                  <span>{v.title || "Sans titre"}</span>
                </button>
              ))}
            </details>
          ) : null;
        })}
        {!found.length && <p>Aucune scène.</p>}
      </Library>
      <datalist id="gateList">
        {Object.entries(gates).map(([k, t]) => (
          <option key={k} value={k}>
            {t}
          </option>
        ))}
      </datalist>
      {!s ? (
        <div className="empty">
          <BookOpen />
          <h1>Première scène</h1>
          <button className="primary" onClick={create}>
            <Plus />
            Écrire une scène
          </button>
        </div>
      ) : (
        <div className="workspace">
          <div className="bar">
            <div className="row wrap">
              <div className="fill">
                <div className="eyebrow">
                  {selectedGroup?.title || s.category} <span> / </span>{" "}
                  {selectedQuest
                    ? "Quête · " + selectedQuest.title
                    : s.chapter
                      ? "Chapitre " + s.chapter
                      : "Événement"}
                  {s.duration > 0 && (
                    <>
                      <Clock3 />
                      {s.duration} s
                    </>
                  )}
                </div>
                <h1>{s.title || "Sans titre"}</h1>
              </div>
              <button onClick={rehearse}>
                <MessagesSquare />
                Réunir les personnages
              </button>
              <button
                className={mode === "Aperçu" ? "" : "primary"}
                onClick={() => {
                  setOrigin(s.id);
                  view(mode === "Aperçu" ? "Arbre des choix" : "Aperçu");
                }}
              >
                <Play />
                {mode === "Aperçu" ? "Quitter l’aperçu" : "Aperçu"}
              </button>
            </div>
            <div className="row wrap">
              <div className="tabs fill">
                {modes.map(([t, Icon]) => (
                  <button
                    key={t}
                    aria-pressed={mode === t}
                    onClick={() => view(t)}
                  >
                    <Icon />
                    {t}
                  </button>
                ))}
              </div>
              <span className="caption">
                {s.participants.length} fiches · {s.choices.length} choix
              </span>
            </div>
          </div>
          <div
            className="content"
            key={mode === "Graphe global" ? mode : start!.id + mode}
          >
            {mode === "Écriture" ? (
              <Writing
                {...{ s, b, patch, add, focus, openCard }}
                remove={() => {
                  if (
                    confirm(
                      "Supprimer cette scène locale et détacher ses liens ?",
                    )
                  ) {
                    edit((d) => removeScene(d, s.id));
                    select("");
                  }
                }}
              />
            ) : mode === "Aperçu" ? (
              <Preview b={b} start={start!} s={s} go={select} />
            ) : mode === "Dialogues" ? (
              <Dialogue
                b={b}
                s={s}
                edit={edit}
                write={(k) => (k ? focus(k) : view("Écriture"))}
              />
            ) : mode === "Graphe global" ? (
              <QuestMap
                book={b}
                {...{ s, edit, pick }}
                open={(k, m, c) => {
                  pick(k);
                  view(m);
                  if (c) focus(c);
                }}
              />
            ) : mode === "Parcours" ? (
              <BranchIndex b={b} select={pick} />
            ) : (
              <Tree
                s={s}
                book={b}
                add={add}
                select={pick}
                focus={(k) => (k ? focus(k) : view("Dialogues"))}
              />
            )}
          </div>
          {current && (
            <Modal
              title={"Choix " + (s.choices.indexOf(current) + 1)}
              close={() => focus("")}
            >
              <ChoiceEditor
                key={choice}
                b={b}
                c={current}
                route={(key) =>
                  edit((d) =>
                    ending(
                      d,
                      d.scenes
                        .find((n) => n.id === s.id)!
                        .choices.find((c) => c.id === choice)!,
                      key,
                    ),
                  )
                }
                patch={(change, k) =>
                  patch(
                    {
                      choices: s.choices.map((c) =>
                        c === current ? { ...c, ...change } : c,
                      ),
                    },
                    k && choice + k,
                  )
                }
                remove={() => {
                  patch({ choices: s.choices.filter((c) => c !== current) });
                  focus("");
                }}
                clone={() => {
                  const c = {
                    ...current,
                    id: id(),
                    label: current.label + " · copie",
                  };
                  patch({ choices: [...s.choices, c] });
                  focus(c.id);
                }}
              />
              <button className="primary" onClick={() => focus("")}>
                Terminer
              </button>
            </Modal>
          )}
        </div>
      )}
    </>
  );
}
