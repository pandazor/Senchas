import { TimeField } from "./Time";
import { dateLabel } from "./story";
import { atDate } from "./evolution";
import { FamilyCard } from "./Dynasties";
import { CharacterExport } from "./CharacterExport";
import { Participation } from "./Collectives";
import { CharacterEvolution } from "./Evolution";
import { ContextEditor } from "./Life";
import { network } from "./map";
import { MapTools, Period, LinkOptions } from "./MapTools";
import { mapView, ranks } from "./model";
import { useState, useRef } from "react";
import {
  Network,
  Copy,
  PenLine,
  Link2,
  Plus,
  MessageCircle,
  SlidersHorizontal,
  EyeOff,
} from "lucide-react";
import {
  type Book,
  type Card,
  type Scene,
  type Props,
  id,
  newCard,
  removeCard,
  who,
} from "./model";
import {
  Text,
  Combo,
  Photo,
  Avatar,
  Library,
  Remove,
  matches,
  options,
  Modal,
} from "./ui";
import { Canvas } from "./Canvas";
import { Agent } from "./Agent";
type Patch = (v: Partial<Card>, key?: string) => void;
type Single = Props & { c: Card; patch: Patch };
type Link = Book["links"][number];
const colors = [
  "#73cdc3",
  "#ecae77",
  "#9aafea",
  "#c5a0ea",
  "#ec978e",
  "#aacb79",
];

function Relationship({
  book,
  edit,
  link,
  close,
}: {
  book: Book;
  edit: Props["edit"];
  link: Link;
  close: () => void;
}) {
  const [draft, set] = useState(link);
  const exists = book.links.some((l) => l.id === link.id);
  return (
    <Modal title={exists ? "Modifier le lien" : "Nouveau lien"} close={close}>
      <Combo
        label="De"
        options={options(book.cards)}
        value={draft.from}
        set={(from) => set({ ...draft, from })}
      />
      <Combo
        label="Vers"
        blank="Choisir la fiche liée"
        options={options(book.cards)}
        value={draft.to}
        set={(to) => set({ ...draft, to })}
      />
      <label>
        Nature de la relation
        <input
          list="relations"
          value={draft.label}
          onChange={(e) => set({ ...draft, label: e.target.value })}
        />
      </label>
      <datalist id="relations">
        {[
          "Alliance solide",
          "Alliance fragile",
          "Conflit",
          "Mariage",
          "Famille",
          "Dette",
          "Travaille pour",
        ].map((k) => (
          <option key={k}>{k}</option>
        ))}
      </datalist>
      <Text
        label="Commentaire sur ce lien"
        multi
        value={draft.note}
        set={(note) => set({ ...draft, note })}
      />
      <label>
        Confiance de départ (%) · facultative
        <input
          type="number"
          min={0}
          max={100}
          value={draft.initialTrust ?? draft.trust ?? ""}
          onChange={(e) =>
            set({
              ...draft,
              initialTrust: undefined,
              trust:
                e.target.value === ""
                  ? undefined
                  : Math.max(0, Math.min(100, Math.trunc(+e.target.value))),
            })
          }
        />
      </label>
      <LinkOptions
        book={book}
        item={draft}
        set={(delta) => set({ ...draft, ...delta })}
      />
      {draft.from === draft.to && (
        <p role="alert">Choisissez deux fiches différentes.</p>
      )}
      <div className="row">
        <button
          className="primary"
          disabled={!draft.to || draft.from === draft.to || !draft.label.trim()}
          onClick={() => {
            edit((b) => {
              if (exists)
                b.links = b.links.map((l) => (l.id === draft.id ? draft : l));
              else b.links.push(draft);
            });
            close();
          }}
        >
          Enregistrer le lien
        </button>
        {exists && (
          <Remove
            action={() => {
              edit((b) => (b.links = b.links.filter((l) => l.id !== link.id)));
              close();
            }}
          />
        )}
      </div>
    </Modal>
  );
}
function Board({
  book,
  c,
  select,
  open,
  edit,
  tie,
  create,
}: {
  book: Book;
  c: Card;
  select: (k: string) => void;
  open: (k: string) => void;
  edit: Props["edit"];
  tie: (l: Link) => void;
  create: (point?: { x: number; y: number }) => void;
}) {
  const [temp, set] = useState<{ k: string; x: number; y: number }>();
  const drag = useRef<{ x: number; y: number; r: number } | null>(null);
  const cards = book.cards.map((n) =>
    n.id === temp?.k ? { ...n, x: temp.x, y: temp.y } : n,
  );
  const width = Math.max(850, ...cards.map((n) => n.x + 260)),
    height = Math.max(590, ...cards.map((n) => n.y + 165));
  function place(k: string, x: number, y: number) {
    edit((b) =>
      Object.assign(
        b.cards.find((v) => v.id === k)!,
        {
          x: Math.min(50000, Math.max(0, Math.round(x))),
          y: Math.min(50000, Math.max(0, Math.round(y))),
        },
      ),
    );
  }
  return (
    <Canvas
      w={width}
      h={height}
      drop={(x, y) => create({ x, y })}
      tools={
        <>
          <button onClick={() => create()}>
            <Plus />
            Fiche
          </button>
          <button
            disabled={cards.length < 2}
            onClick={() =>
              tie({ id: id(), from: c.id, to: "", label: "", note: "" })
            }
          >
            <Link2 />
            Lier
          </button>
        </>
      }
    >
      <svg className="wires" width={width} height={height}>
        <defs>
          <marker
            id="arrow"
            markerWidth="7"
            markerHeight="7"
            refX="6"
            refY="3"
            orient="auto"
          >
            <path d="M0 0 L6 3 L0 6" fill="#cab890" />
          </marker>
        </defs>
        {book.links.map((l) => {
          const a = cards.find((n) => n.id === l.from)!,
            b = cards.find((n) => n.id === l.to)!;
          const r = Math.min(
            0.48,
            1 / Math.max(1, Math.abs(a.x - b.x) / 99, Math.abs(a.y - b.y) / 51),
          );
          return (
            <line
              key={l.id}
              stroke={a.id === c.id || b.id === c.id ? "#e1bd83" : "#787d91"}
              strokeWidth={2}
              x1={a.x + 95}
              y1={a.y + 47}
              x2={b.x + 95 + (a.x - b.x) * r}
              y2={b.y + 47 + (a.y - b.y) * r}
              markerEnd="url(#arrow)"
            />
          );
        })}
      </svg>
      {book.links.map((l, i) => {
        const a = cards.find((n) => n.id === l.from)!,
          b = cards.find((n) => n.id === l.to)!;
        const offset = book.links
          .slice(0, i)
          .filter(
            (o) => [a.id, b.id].includes(o.from) && [a.id, b.id].includes(o.to),
          ).length;
        return (
          <button
            key={l.id}
            className="connector"
            title={who(book, l.from) + " → " + who(book, l.to) + " · " + l.note}
            style={{
              left: (a.x + b.x) / 2 + 95,
              top: (a.y + b.y) / 2 + 47 + offset * 32,
            }}
            onClick={() => tie(l)}
          >
            {l.label}
          </button>
        );
      })}
      {cards.map((n) => (
        <button
          key={n.id}
          style={{
            left: n.x,
            top: n.y,
            borderColor: n.color,
            background:
              "linear-gradient(120deg," + n.color + "22,transparent),#1a202e",
          }}
          className={"mapCard " + (n.id === c.id ? "picked" : "")}
          title="Glisser ou déplacer avec les flèches. Double-clic ou Entrée pour ouvrir."
          onPointerDown={(e) => {
            select(n.id);
            const el = e.currentTarget;
            el.setPointerCapture(e.pointerId);
            drag.current = {
              x: e.clientX,
              y: e.clientY,
              r: el.parentElement!.getBoundingClientRect().width / width,
            };
          }}
          onPointerMove={(e) => {
            const d = drag.current,
              orig = book.cards.find((o) => o.id === n.id)!;
            if (d && e.currentTarget.hasPointerCapture(e.pointerId))
              set({
                k: n.id,
                x: Math.max(0, orig.x + (e.clientX - d.x) / d.r),
                y: Math.max(0, orig.y + (e.clientY - d.y) / d.r),
              });
          }}
          onPointerUp={() => {
            drag.current = null;
            if (temp) {
              place(n.id, temp.x, temp.y);
              set(undefined);
            }
          }}
          onPointerCancel={() => {
            drag.current = null;
            set(undefined);
          }}
          onKeyDown={(e) => {
            if (e.key.startsWith("Arrow")) {
              e.preventDefault();
              place(
                n.id,
                n.x + ({ ArrowRight: 20, ArrowLeft: -20 }[e.key] || 0),
                n.y + ({ ArrowDown: 20, ArrowUp: -20 }[e.key] || 0),
              );
            } else if (e.key === "Enter") open(n.id);
          }}
          onDoubleClick={() => open(n.id)}
          onClick={() => select(n.id)}
        >
          <Avatar c={n} />
          <div>
            <small style={{ color: n.color }}>{n.kind}</small>
            <b>{n.name || "Sans nom"}</b>
          </div>
        </button>
      ))}
    </Canvas>
  );
}
function Profile({
  book,
  edit,
  c,
  patch,
  tie,
  select,
}: { tie: (l: Link) => void; select: (k: string) => void } & Single) {
  const [custom, show] = useState(false);
  const stages = c.story.stages || [];
  function editStage(
    i: number,
    key: keyof (typeof stages)[number],
    value: string | number,
  ) {
    patch(
      {
        story: {
          ...c.story,
          stages: stages.map((item, n) =>
            n === i ? { ...item, [key]: value } : item,
          ),
        },
      },
      "epoch" + i + key,
    );
  }
  const fields = custom ? c.fields : c.fields.filter((f) => !f.hidden);
  return (
    <div className="sheet">
      <div className="grid">
        <Text
          label="Titre de la fiche"
          value={c.name}
          set={(name) => patch({ name }, "name")}
        />
        <label>
          Type de fiche
          <input
            list="kinds"
            value={c.kind}
            onChange={(e) => patch({ kind: e.target.value }, "kind")}
          />
        </label>
      </div>
      {c.agent && (
        <details open={!!c.story.stages?.length}>
          <summary>Parcours daté · {stages.length} époques</summary>
          <small>
            La dernière étape atteinte donne sa voix et son rôle au personnage.
            Le contexte de l’étape peut être partagé avec le modèle. Réservez
            les secrets au Lore.
          </small>
          {stages.map((s, i) => (
            <details key={i}>
              <summary>
                {dateLabel(book, s.at)} · {s.role}
              </summary>
              <TimeField
                book={book}
                required
                label="À partir de"
                value={s.at}
                set={(at) => {
                  if (at !== undefined) editStage(i, "at", at);
                }}
              />
              {(stages.some((v, n) => n !== i && v.at === s.at) ||
                s.at < (c.since ?? -Infinity) ||
                s.at > (c.until ?? Infinity)) && (
                <small role="alert">
                  Date en double ou en dehors de la période de la fiche.
                </small>
              )}
              {(["role", "text", "voice", "origin"] as const).map(
                (field, j) => (
                  <Text
                    key={field}
                    label={["Rôle", "Contexte partagé", "Voix", "Source"][j]}
                    value={s[field]}
                    multi={j === 1}
                    set={(v) => editStage(i, field, v)}
                  />
                ),
              )}
              <button
                onClick={() =>
                  patch({
                    story: {
                      ...c.story,
                      stages: stages.filter((_, n) => n !== i),
                    },
                  })
                }
              >
                Retirer cette époque
              </button>
            </details>
          ))}
          <button
            onClick={() =>
              patch({
                story: {
                  ...c.story,
                  stages: [
                    ...stages,
                    {
                      at: c.since ?? atDate(book),
                      role: "Nouvelle époque",
                      text: "",
                      voice: "",
                      origin: "",
                    },
                  ],
                },
              })
            }
          >
            <Plus /> Ajouter une époque
          </button>
        </details>
      )}
      <datalist id="kinds">
        {[
          ...new Set([
            "Personnage",
            "Race",
            "Faction",
            "Pays",
            "Institution",
            "Guilde",
            "Clan",
            "Civilisation",
            "Événement",
            "Entreprise",
            "Objet",
            "Lieu",
            "Famille",
            ...book.cards.map((o) => o.kind),
          ]),
        ].map((k) => (
          <option key={k}>{k}</option>
        ))}
      </datalist>
      <details>
        <summary>Place dans le récit et chronologie</summary>
        {c.kind === "Personnage" && (
          <Combo
            label="Importance"
            options={ranks.map((r) => [r, r])}
            value={c.rank || "Principal"}
            set={(r) => patch({ rank: r as Card["rank"] })}
          />
        )}
        <Period item={c} set={(v) => patch(v)} />
      </details>
      <div className="row wrap">
        <input
          type="color"
          aria-label="Couleur"
          value={c.color}
          onChange={(e) => patch({ color: e.target.value })}
        />
        {colors.map((color) => (
          <button
            title={color}
            key={color}
            className="swatch"
            style={{ background: color }}
            onClick={() => patch({ color })}
          />
        ))}
        <Photo value={c.image} set={(image) => patch({ image })} />
      </div>
      <section>
        <div className="row wrap">
          <h3 className="fill">Propriétés</h3>
          <button aria-pressed={custom} onClick={() => show(!custom)}>
            <SlidersHorizontal />
            {custom ? "Terminer" : "Personnaliser"}
          </button>
        </div>
        {custom && (
          <p>Cochez les lignes à masquer. Les valeurs sont conservées.</p>
        )}
        <div className="grid">
          {fields.map((f) => {
            function change(a: Partial<typeof f>) {
              patch(
                { fields: c.fields.map((v) => (v === f ? { ...f, ...a } : v)) },
                f.id,
              );
            }
            return custom ? (
              <div className="row" key={f.id}>
                <label className="check">
                  <input
                    aria-label={"Masquer " + f.name}
                    type="checkbox"
                    checked={f.hidden}
                    onChange={(e) => change({ hidden: e.target.checked })}
                  />
                  <EyeOff />
                </label>
                <input
                  aria-label="Intitulé"
                  value={f.name}
                  onChange={(e) => change({ name: e.target.value })}
                />
                <Remove
                  action={() =>
                    patch({ fields: c.fields.filter((v) => v !== f) })
                  }
                />
              </div>
            ) : (
              <Text
                key={f.id}
                label={f.name}
                value={f.value}
                set={(value) => change({ value })}
              />
            );
          })}
        </div>
        <button
          onClick={() => {
            show(true);
            patch({
              fields: [
                ...c.fields,
                {
                  name: "Nouvelle propriété",
                  id: id(),
                  hidden: false,
                  value: "",
                },
              ],
            });
          }}
        >
          <Plus />
          Propriété
        </button>
      </section>
      <Text
        label="Commentaire"
        value={c.note}
        multi
        set={(note) => patch({ note }, "note")}
      />
      <section>
        <div className="row wrap">
          <h3 className="fill">Relations</h3>
          <button
            disabled={book.cards.length < 2}
            onClick={() =>
              tie({ id: id(), from: c.id, to: "", label: "", note: "" })
            }
          >
            <Link2 />
            Lier une fiche
          </button>
        </div>
        {book.links
          .filter((l) => l.from === c.id || l.to === c.id)
          .map((l) => {
            const dest = l.from === c.id ? l.to : l.from;
            return (
              <div key={l.id} className="row wrap">
                <button className="fill" onClick={() => tie(l)}>
                  {l.label}
                  {l.note && " · " + l.note}
                </button>
                <button className="subtle" onClick={() => select(dest)}>
                  {l.from === c.id ? "→" : "←"} {who(book, dest)}
                </button>
              </div>
            );
          })}
        {book.cards.length < 2 && (
          <p>Créez une deuxième fiche pour les relier.</p>
        )}
      </section>
      <label className="check">
        <input
          type="checkbox"
          checked={c.agent}
          onChange={(e) => patch({ agent: e.target.checked })}
        />
        Activer l’agent de cette fiche
      </label>
      <Participation book={book} c={c} edit={edit} />
      <button
        className="danger"
        onClick={() => {
          if (
            confirm(
              "Supprimer cette fiche, ses liens, ses répliques et ses savoirs ?",
            )
          )
            edit((b) => removeCard(b, c.id));
        }}
      >
        Supprimer la fiche
      </button>
    </div>
  );
}
export function Cards({
  book,
  edit,
  scene,
  selected,
  select,
  mode,
  go,
}: Props & {
  scene?: Scene;
  selected: string;
  select: (k: string) => void;
  mode: number;
  go: (n: number) => void;
}) {
  const [q, filter] = useState(""),
    [link, tie] = useState<Link>();
  const [evolve, openEvolution] = useState(false);
  const [context, setContext] = useState(false);
  const [view, setView] = useState(() => mapView.parse({}));
  // Un retour arrière peut supprimer le point de vue, la scène ou la fiche ciblée.
  const safeView =
    (view.pov && !book.cards.some((c) => c.id === view.pov)) ||
    (view.scene && !book.scenes.some((s) => s.id === view.scene)) ||
    (view.focus && !book.cards.some((c) => c.id === view.focus))
      ? mapView.parse({})
      : view;
  const filtered = mode === 2 ? network(book, safeView) : book;
  const cards = filtered.cards.filter((c) => mode !== 4 || c.agent);
  const tools = mode === 2 && (
    <MapTools
      book={book}
      edit={edit}
      selected={selected || book.cards[0]?.id || ""}
      scene={scene?.id}
      view={safeView}
      change={setView}
      count={cards.length + " fiches · " + filtered.links.length + " liens"}
    />
  );
  const c = cards.find((c) => c.id === selected) || cards[0];
  function create(point?: { x: number; y: number }, source?: Card) {
    const i = book.cards.length;
    const n = newCard(
      "Nouvelle fiche",
      "Personnage",
      50 + (i % 3) * 300,
      60 + Math.floor(i / 3) * 205,
      colors[i % colors.length],
    );
    while (
      book.cards.some(
        (o) => Math.abs(o.x - n.x) < 200 && Math.abs(o.y - n.y) < 100,
      )
    )
      n.y += 140;
    if (source)
      Object.assign(n, {
        ...structuredClone(source),
        id: n.id,
        story: { ...structuredClone(source.story), members: [] },
        name: source.name + " · copie",
        x: n.x,
        y: n.y,
      });
    if (point) {
      n.x = Math.min(50000, point.x);
      n.y = point.y;
    }
    n.y = Math.min(50000, n.y);
    edit((b) => b.cards.push(n));
    if (mode === 2) setView(mapView.parse({}));
    setContext(false);
    select(n.id);
    filter("");
    if (!point) go(1);
  }
  function patch(v: Partial<Card>, key?: string) {
    edit(
      (b) =>
        Object.assign(
          b.cards.find((d) => d.id === c.id)!,
          v,
        ),
      key && c.id + key,
    );
  }
  return (
    <>
      <Library
        title={mode === 4 ? "Agents" : "Fiches"}
        create={() => create()}
        query={q}
        set={filter}
      >
        {cards
          .filter((n) => matches(n.name + " " + n.kind, q))
          .map((n) => (
            <button
              className={"item " + (n.id === c?.id ? "active" : "")}
              key={n.id}
              onClick={() => select(n.id)}
            >
              <Avatar c={n} />
              <span>
                {n.name || "Sans nom"}
                <small>{n.kind}</small>
              </span>
            </button>
          ))}
      </Library>
      {!c && mode === 2 && !!book.cards.length ? (
        <div className="workspace">
          {tools}
          <div className="empty">
            <p>
              Aucune fiche pour cette vue. Ajustez les filtres ou le chapitre.
            </p>
          </div>
        </div>
      ) : !c ? (
        <div className="empty">
          <h2>
            {mode === 4
              ? "Activez un agent depuis sa fiche"
              : "Créez une première fiche"}
          </h2>
          <button onClick={() => create()}>
            <Plus />
            Créer une fiche
          </button>
        </div>
      ) : (
        <div className="workspace">
          <div className="bar row wrap">
            <div className="fill">
              <div className="eyebrow">
                {mode === 2 ? "Carte des relations" : c.kind}
              </div>
              <h1>{c.name || "Sans nom"}</h1>
            </div>
            {mode === 1 && <CharacterExport book={book} c={c} />}
            {mode === 1 && (
              <button
                aria-pressed={context}
                onClick={() => setContext(!context)}
              >
                {context ? "Propriétés" : "Contexte"}
              </button>
            )}
            {mode === 1 && (
              <button onClick={() => create(undefined, c)}>
                <Copy />
                Dupliquer
              </button>
            )}
            {mode !== 1 && (
              <button
                onClick={() => {
                  select(c.id);
                  go(1);
                }}
              >
                <PenLine />
                Fiche
              </button>
            )}
            {mode !== 2 && (
              <button onClick={() => go(2)}>
                <Network />
                Carte
              </button>
            )}
            {mode === 1 && <FamilyCard book={book} id={c.id} />}
            {c.agent && (
              <button onClick={() => openEvolution(true)}>Évolution</button>
            )}
            {c.agent && evolve && (
              <Modal
                title={"Évolution · " + c.name}
                close={() => openEvolution(false)}
              >
                <CharacterEvolution {...{ book, c, edit }} />
              </Modal>
            )}
            {mode !== 4 && c.agent && (
              <button
                className="primary"
                onClick={() => {
                  select(c.id);
                  go(4);
                }}
              >
                <MessageCircle />
                Discuter
              </button>
            )}
          </div>
          {tools}
          <div
            className="content"
            key={
              mode === 2
                ? "board"
                : mode === 1 && context
                  ? "context"
                  : c.id + mode
            }
          >
            {mode === 2 ? (
              <Board
                {...{
                  book: { ...book, ...filtered },
                  c,
                  select,
                  edit,
                  tie,
                  create,
                }}
                open={(k) => {
                  select(k);
                  go(1);
                }}
              />
            ) : mode === 4 ? (
              <Agent {...{ book, c, edit, patch, scene }} />
            ) : context ? (
              <div className="sheet">
                <ContextEditor {...{ book, c, edit, select }} />
              </div>
            ) : (
              <Profile {...{ book, c, edit, patch, tie, select }} />
            )}
          </div>
        </div>
      )}
      {link && (
        <Relationship {...{ book, edit, link }} close={() => tie(undefined)} />
      )}
    </>
  );
}
