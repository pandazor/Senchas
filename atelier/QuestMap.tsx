import { useState, useRef, useEffect, useMemo } from "react";
import {
  BookOpen,
  ChevronRight,
  Flag,
  FolderTree,
  Maximize,
  Minus,
  Plus,
  Play,
  ShieldCheck,
  TriangleAlert,
  EyeOff,
  LockKeyhole,
} from "lucide-react";
import {
  freshScene,
  nextScene,
  effects,
  type Scene,
  type Props,
  type Book,
} from "./model";
import { Text, Combo, Modal, matches } from "./ui";
import {
  initialGoods,
  addQuest,
  assign,
  audit,
  campaignOf,
  createCampaign,
  first,
  opening,
  questOf,
  type Campaign,
} from "./quests";
import "./quests.css";

type View = Props & {
  s: Scene;
  pick: (k: string) => void;
  open: (k: string, mode: string, choice?: string) => void;
};

function Organize({
  book: b,
  edit,
  s,
  pick,
  close,
}: View & { close: () => void }) {
  const g = campaignOf(b, s.id),
    q = questOf(g, s.id);
  const groups = b.campaigns ?? [];
  const [target, setTarget] = useState(g?.id ?? groups[0]?.id ?? "");
  const into = groups.find((a) => a.id === target) ?? groups[0];
  function create(split: boolean) {
    if (!g || !q) return;
    const n = freshScene();
    edit((d) => {
      const a = campaignOf(d, s.id)!;
      d.scenes.push(n);
      if (split) addQuest(a, n);
      else questOf(a, s.id)!.scenes.push(n.id);
    });
    pick(n.id);
  }
  return (
    <Modal title="Organiser les quêtes" close={close}>
      <p>
        Un livre peut contenir plusieurs campagnes. Chaque quête regroupe des
        scènes. Reliez-les ensuite dans « Suite dans l’atelier » pour guider le
        lecteur.
      </p>
      <Combo
        label="Scène à classer"
        options={b.scenes.map((x) => [x.id, x.title])}
        value={s.id}
        set={pick}
      />
      <Combo
        label="Rattachement"
        blank="Hors campagne"
        options={groups.flatMap((a) =>
          a.quests.map(
            (t) => [t.id, a.title + " › " + t.title] as [string, string],
          ),
        )}
        value={q?.id ?? ""}
        set={(key) => edit((d) => assign(d, s.id, key))}
      />
      {!g && (
        <section>
          {!!groups.length && (
            <>
              <Combo
                label="Campagne de destination"
                value={into.id}
                options={groups.map((a) => [a.id, a.title])}
                set={setTarget}
              />
              <button
                onClick={() =>
                  edit((d) =>
                    addQuest(
                      d.campaigns!.find((x) => x.id === into.id)!,
                      s,
                    ),
                  )
                }
              >
                <Plus />
                Nouvelle quête avec cette scène
              </button>
            </>
          )}
          <button
            className="primary"
            onClick={() =>
              edit((d) =>
                createCampaign(
                  d,
                  s,
                  groups.length ? "Nouvelle campagne" : d.title,
                ),
              )
            }
          >
            <Plus />
            Créer une campagne
          </button>
          <p>
            La scène ouvre la première quête. Vous pouvez ensuite en changer le
            titre et le départ.
          </p>
        </section>
      )}
      {g && q && (
        <>
          <div className="grid">
            <Text
              label="Titre de la campagne"
              value={g.title}
              set={(v) =>
                edit((d) => {
                  campaignOf(d, s.id)!.title = v;
                }, g.id + "title")
              }
            />
            <Text
              label="Titre de la quête"
              value={q.title}
              set={(v) =>
                edit((d) => {
                  questOf(campaignOf(d, s.id), s.id)!.title = v;
                }, q.id + "title")
              }
            />
            <Combo
              label="Quête de départ"
              options={g.quests.map((a) => [a.id, a.title])}
              value={g.quests[0].id}
              set={(k) =>
                edit((d) => {
                  const list = campaignOf(d, s.id)!.quests;
                  first(
                    list,
                    list.find((t) => t.id === k)!,
                  );
                })
              }
            />
            <Combo
              label="Première scène de cette quête"
              options={q.scenes.map((k) => [
                k,
                b.scenes.find((n) => n.id === k)!.title,
              ])}
              value={q.scenes[0]}
              set={(k) =>
                edit((d) =>
                  first(questOf(campaignOf(d, s.id), s.id)!.scenes, k),
                )
              }
            />
          </div>
          <p>
            Le départ définit où commence la lecture. Déplacer une scène
            conserve ses choix et ses destinations.
          </p>
          <div className="row wrap">
            <button onClick={() => create(false)}>
              <Plus />
              Scène dans cette quête
            </button>
            <button onClick={() => create(true)}>
              <Plus />
              Quête avec une nouvelle scène
            </button>
          </div>
        </>
      )}
      <details>
        <summary>Gérer les groupes · {groups.length} campagne(s)</summary>
        <p>
          Retirer un groupe conserve toutes les scènes et leurs liens dans le
          livre.
        </p>
        {groups.map((a) => (
          <section key={a.id}>
            <div className="row wrap">
              <b className="fill">{a.title}</b>
              <button
                className="danger"
                onClick={() => {
                  if (
                    confirm(
                      "Dissocier cette campagne et ses quêtes ? Les scènes restent dans le livre.",
                    )
                  )
                    edit((d) => {
                      d.campaigns = d.campaigns!.filter((x) => x.id !== a.id);
                    });
                }}
              >
                Dissocier la campagne
              </button>
            </div>
            {a.quests.map((t) => (
              <div key={t.id} className="row wrap">
                <button
                  className="fill"
                  disabled={!t.scenes.length}
                  onClick={() => pick(t.scenes[0])}
                >
                  {t.title} · {t.scenes.length} scène(s)
                </button>
                <button
                  className="danger"
                  onClick={() => {
                    if (
                      confirm(
                        "Dissocier cette quête ? Les scènes restent dans le livre.",
                      )
                    )
                      edit((d) => {
                        const dest = d.campaigns!.find((x) => x.id === a.id)!;
                        dest.quests = dest.quests.filter((x) => x.id !== t.id);
                        if (!dest.quests.length)
                          d.campaigns = d.campaigns!.filter(
                            (x) => x.id !== a.id,
                          );
                      });
                  }}
                >
                  Dissocier la quête
                </button>
              </div>
            ))}
          </section>
        ))}
      </details>
      {b.format < 21 && (
        <p>
          La première campagne déclenche un point de sauvegarde puis le passage
          au format 21.
        </p>
      )}
      <button className="primary" onClick={close}>
        Voir le graphe
      </button>
    </Modal>
  );
}

const cardWidth = 250,
  gap = 74,
  head = 82,
  row = 43;
const colors = ["#7edbc7", "#b1b8ff", "#f3c38c", "#eba0ae"];
function layout(b: Book, shown: Scene[], roots: string[]) {
  const byId = new Map(shown.map((s) => [s.id, s]));
  const columns: Scene[][] = [],
    visited = new Set<string>();
  const positions = new Map<string, { x: number; y: number }>();
  function explore(start: string[], offset: number) {
    let pending = start;
    while (pending.length) {
      const layer: Scene[] = [],
        next: string[] = [];
      for (const k of pending) {
        const s = byId.get(k);
        if (!s || visited.has(k)) continue;
        layer.push(s);
        visited.add(k);
        for (const c of s.choices) {
          const dest = nextScene(b, s, c);
          if (dest) next.push(dest.id);
        }
      }
      if (layer.length) (columns[offset] ??= []).push(...layer);
      offset++;
      pending = next;
    }
  }
  explore(roots, 0);
  for (const s of shown) if (!visited.has(s.id)) explore([s.id], 0);
  const heights = columns.map((col) =>
    col.reduce((sum, s) => sum + head + row * s.choices.length + 52, 0),
  );
  const height = Math.max(200, ...heights) + 48;
  columns.forEach((col, i) => {
    let y = (height - heights[i]) / 2 + 26;
    for (const s of col) {
      positions.set(s.id, { x: 34 + i * (cardWidth + gap), y });
      y += head + row * s.choices.length + 52;
    }
  });
  return {
    positions,
    width: Math.max(1, columns.length) * (cardWidth + gap),
    height,
  };
}

export function QuestMap(props: View) {
  const { book: b, s, open } = props;
  const [organizing, organize] = useState(false),
    [report, inspect] = useState(false);
  const [scope, choose] = useState<string | undefined>(),
    [filter, narrow] = useState(""),
    [query, search] = useState("");
  const [zoom, scale] = useState(0),
    [size, measure] = useState({ w: 1000, h: 500 });
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!;
    const watcher = new ResizeObserver(([entry]) =>
      measure({ w: entry.contentRect.width, h: entry.contentRect.height }),
    );
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);
  const groups = b.campaigns ?? [];
  const g =
    scope === undefined
      ? campaignOf(b, s.id)
      : groups.find((a) => a.id === scope);
  const list = g ? [g] : groups;
  const quests = list.flatMap((a) => a.quests);
  const parents = new Map(
    quests.flatMap((q) => q.scenes.map((k) => [k, q] as const)),
  );
  const scenes = b.scenes.filter((n) => !g || parents.has(n.id));
  const roots = list.map(opening).filter(Boolean);
  const start = g ? opening(g) : s.id;
  // Pour les anciens livres, le diagnostic part de la scène sélectionnée.
  const issues = useMemo(() => {
    const local: Campaign = {
      id: "",
      title: b.title,
      quests: [
        {
          id: "",
          title: "",
          scenes: [s.id, ...b.scenes.filter((n) => n !== s).map((n) => n.id)],
        },
      ],
    };
    return (g ? [g] : b.campaigns?.length ? b.campaigns : [local]).flatMap(
      (a) => audit(b, a),
    );
  }, [b, g, s]);
  const marked = new Set(issues.map((t) => t.scene));
  const shown = scenes.filter(
    (n) =>
      (!filter ||
        (filter === "@issues"
          ? marked.has(n.id)
          : filter === "@free"
            ? !parents.has(n.id)
            : parents.get(n.id)?.id === filter)) &&
      matches(
        [
          n.title,
          n.category,
          parents.get(n.id)?.title,
          ...n.choices.map((c) => c.label),
        ].join(" "),
        query,
      ),
  );
  const { width, height, positions } = layout(
    b,
    shown,
    roots.length ? roots : [s.id],
  );
  const factor =
    zoom ||
    Math.max(
      size.w < 770 ? 0.87 : 0.65,
      Math.min(1.12, (size.w - 6) / width, (size.h - 6) / height),
    );
  function reset() {
    narrow("");
    search("");
    scale(0);
    box.current?.scrollTo(0, 0);
  }
  const label = (k: string) =>
    b.scenes.find((n) => n.id === k)?.title || "Sans titre";
  const focus = (id: string) => {
    props.pick(id);
    choose(undefined);
    reset();
  };
  return (
    <div className="qmap">
      <div className="qtools">
        <Combo
          label="Campagne"
          options={groups.map((a) => [a.id, a.title])}
          blank="Tout le livre"
          value={g?.id ?? ""}
          set={(v) => {
            choose(v);
            reset();
          }}
        />
        <Combo
          label="Afficher"
          blank="Toutes les scènes"
          value={filter}
          set={(v) => {
            narrow(v);
            scale(0);
          }}
          options={[
            ["@issues", "Scènes à vérifier"],
            ...(!g ? [["@free", "Hors campagne"] as [string, string]] : []),
            ...quests.map((q) => [q.id, q.title] as [string, string]),
          ]}
        />
        <Text
          label="Rechercher"
          placeholder="Scène, quête ou choix"
          value={query}
          set={search}
        />
        <button onClick={() => organize(true)}>
          <FolderTree />
          Organiser
        </button>
        <button
          className="primary"
          disabled={!start}
          onClick={() => open(start, "Aperçu")}
        >
          <Play />
          {g ? "Lire du début" : "Lire la sélection"}
        </button>
      </div>
      <div className="qstatus">
        <button
          className={issues.length ? "warn" : "ok"}
          onClick={() => inspect(true)}
        >
          {issues.length ? <TriangleAlert /> : <ShieldCheck />}
          {issues.length
            ? issues.length + " à vérifier"
            : "Contrôle des parcours"}
        </button>
        <span className="fill">
          {quests.length} quête{quests.length !== 1 ? "s" : ""} · {shown.length}
          /{scenes.length} scènes
        </span>
        <button
          title="Zoom arrière"
          aria-label="Zoom arrière"
          disabled={factor <= 0.35}
          onClick={() => scale(Math.max(0.35, factor - 0.15))}
        >
          <Minus />
        </button>
        <button
          title="Ajuster à la fenêtre"
          aria-label="Ajuster à la fenêtre"
          onClick={() => {
            scale(0);
            box.current?.scrollTo(0, 0);
          }}
        >
          <Maximize />
          {Math.round(factor * 100)} %
        </button>
        <button
          title="Zoom avant"
          aria-label="Zoom avant"
          disabled={factor >= 1.8}
          onClick={() => scale(Math.min(1.8, factor + 0.15))}
        >
          <Plus />
        </button>
      </div>
      <div
        className="qviewport"
        tabIndex={0}
        aria-label="Graphe des quêtes"
        ref={box}
      >
        {!shown.length ? (
          <div className="empty">
            <p>Aucune scène dans cette sélection.</p>
            <button onClick={reset}>Effacer les filtres</button>
          </div>
        ) : (
          <div
            style={{
              width: width * factor,
              height: height * factor,
              margin: "auto",
              overflow: "hidden",
              flex: "none",
            }}
          >
            <div
              className="qplot"
              style={{ width, height, transform: "scale(" + factor + ")" }}
            >
              <svg aria-hidden="true" width={width} height={height}>
                <defs>
                  {colors.map((color, i) => (
                    <marker
                      id={"qhead" + i}
                      key={color}
                      markerWidth="7"
                      markerHeight="7"
                      refX="6"
                      refY="3"
                      orient="auto"
                    >
                      <path d="M0 0 L6 3 L0 6" fill={color} />
                    </marker>
                  ))}
                </defs>
                {shown.map((n) =>
                  n.choices.map((c, i) => {
                    const dest = nextScene(b, n, c);
                    const to = dest && positions.get(dest.id);
                    if (!to) return null;
                    const pos = positions.get(n.id)!,
                      x = pos.x + cardWidth,
                      y = pos.y + head + row * (i + 0.5);
                    const stop = to.y + 36;
                    const d =
                      to.x > x
                        ? `M${x} ${y} C${x + 48} ${y}, ${to.x - 48} ${stop}, ${to.x - 3} ${stop}`
                        : `M${x} ${y} h20 V${to.y - 16} H${to.x - 17} V${stop} H${to.x - 3}`;
                    return (
                      <path
                        key={c.id}
                        d={d}
                        stroke={colors[i % 4]}
                        strokeWidth={2}
                        fill="none"
                        markerEnd={"url(#qhead" + (i % 4) + ")"}
                      />
                    );
                  }),
                )}
              </svg>
              {shown.map((n) => {
                const p = positions.get(n.id)!,
                  q = parents.get(n.id);
                return (
                  <article
                    className={"qnode" + (n === s ? " current" : "")}
                    key={n.id}
                    style={{ width: cardWidth, left: p.x, top: p.y }}
                  >
                    <button
                      className="qtitle"
                      onClick={() => open(n.id, "Arbre des choix")}
                      title={n.title + " · Ouvrir l’arbre des choix"}
                    >
                      <small>
                        {marked.has(n.id) && <TriangleAlert />}
                        {roots.includes(n.id) ? "Départ · " : ""}
                        {q
                          ? "Quête " +
                            String(quests.indexOf(q) + 1).padStart(2, "0")
                          : "Hors campagne"}
                        {q && q.title !== n.title ? " · " + q.title : ""}
                      </small>
                      <strong>{n.title || "Sans titre"}</strong>
                    </button>
                    {n.choices.map((c, i) => {
                      const to = nextScene(b, n, c);
                      return (
                        <button
                          key={c.id}
                          className="qchoice"
                          title={[
                            c.label,
                            c.result,
                            effects(c),
                            to?.title || "Fin du parcours",
                          ]
                            .filter(Boolean)
                            .join("\n")}
                          onClick={() => open(n.id, "Graphe global", c.id)}
                          style={{ color: colors[i % 4] }}
                        >
                          {c.hidden ? (
                            <EyeOff aria-label="Caché" />
                          ) : c.need.length || c.cost ? (
                            <LockKeyhole aria-label="Condition" />
                          ) : (
                            <span>{i + 1}</span>
                          )}
                          <b>{c.label || "Sans titre"}</b>
                          {to ? (
                            <>
                              <span className="sr-only">Vers {to.title}</span>
                              <ChevronRight />
                            </>
                          ) : (
                            <small>
                              <Flag /> Fin
                            </small>
                          )}
                        </button>
                      );
                    })}
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <div className="qlegend">
        <BookOpen />
        Titre pour ouvrir la scène · Choix pour modifier sa suite <span />
        <EyeOff /> Caché <LockKeyhole /> Condition <Flag /> Fin
      </div>
      {organizing && (
        <Organize
          {...props}
          pick={focus}
          close={() => {
            organize(false);
            reset();
            choose(undefined);
          }}
        />
      )}
      {report && (
        <Modal title="Contrôle des parcours" close={() => inspect(false)}>
          <p>
            {g
              ? "Départ de la campagne · " +
                (start ? label(start) : "à définir")
              : groups.length
                ? "Chaque campagne est contrôlée depuis sa première quête. Les scènes hors campagne sont exclues."
                : "Lecture depuis « " +
                  s.title +
                  " ». Créez une campagne dans Organiser pour fixer un départ."}
          </p>
          <p>
            Le lecteur part avec {initialGoods} biens, sans indice. Le contrôle
            suit les choix, même cachés, les prérequis, les coûts et les indices
            acquis. Les délais et les ajustements manuels restent à essayer dans
            l’aperçu.
          </p>
          {!issues.length ? (
            <p className="accent">Aucune anomalie détectée sur ces parcours.</p>
          ) : (
            issues.map((t, i) => (
              <button
                className="block"
                key={i}
                onClick={() => {
                  inspect(false);
                  if (t.scene) open(t.scene, "Arbre des choix");
                  else organize(true);
                }}
              >
                <span>
                  {t.scene && <b>{label(t.scene)} · </b>}
                  {t.message}
                </span>
                <ChevronRight />
              </button>
            ))
          )}
        </Modal>
      )}
    </div>
  );
}
