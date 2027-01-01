import { Inheritance } from "./InheritancePanel";
import { Tick } from "./Time";
import { defaultPermissions, protectionLabels } from "./scarModel";
import { statistics } from "./inheritance";
import { useMemo, useState, useRef, useEffect, type ReactNode } from "react";
import {
  ArrowRight,
  ChevronRight,
  Shield,
  Scale,
  BookOpen,
} from "lucide-react";
import type { Desk } from "./WorldForms";
import { type World, type Incident, slots } from "./worldModel";
import {
  climates,
  doctrines,
  durations,
  fronts,
  goods,
  type Era,
  tuning,
  enableHistory,
} from "./horizonModel";
import { snapshot, elapsedYears, valid, personName, living } from "./society";
import {
  legacy,
  politics,
  market,
  relations,
  profile,
  strength,
  recollection,
} from "./horizons";
import { branchWorld, worldTrack } from "./world";
import { Combo, NumberBox, Text, matches } from "./ui";
import { open } from "./storage";
import { makeSaga, trace } from "./historyBook";
import { causalIndex } from "./sagaHistory";
import "./observatory.css";

const fmt = (n: number) => n.toLocaleString("fr-FR");
const when = (w: World, e: Incident) => elapsedYears(w, e.tick) + 1;
const options = (a: readonly string[]) =>
  a.map((v) => [v, v] as [string, string]);
const tabs = [
  "Panorama",
  "Pouvoirs et échanges",
  "Conflits",
  "Mémoires",
  "Causes",
  "Comparer",
  "Réglages",
  "Héritages",
];
const scale = [
  "Entente",
  "Rivalité",
  "Tensions",
  "Crise",
  "Mobilisation",
  "Guerre imminente",
  "Rupture critique",
];
const gauge = (n: number) =>
  scale[[20, 40, 60, 75, 90, 100, 101].findIndex((x) => x > n)];
function Page<T>({ rows, node }: { rows: T[]; node: (e: T) => ReactNode }) {
  const [limit, more] = useState(40);
  return (
    <div className="ohScroll">
      {rows.slice(0, limit).map(node)}
      {rows.length > limit && (
        <button onClick={() => more(limit + 40)}>
          Afficher la suite · {rows.length - limit} autres
        </button>
      )}
    </div>
  );
}
function Bar({ n }: { n: number }) {
  return (
    <div className="ohBar" title={gauge(n)}>
      <span
        style={{
          width: n + "%",
          background:
            n >= 75 ? "#ed907a" : n >= 40 ? "var(--gold)" : "var(--teal)",
        }}
      />
    </div>
  );
}

type Props = {
  open: (id: string) => void;
  desk: Desk;
  locked: boolean;
  select: (id: string) => void;
};
function Setup({ desk: { w, change }, locked, select }: Props) {
  const r = w.era!,
    [item, pick] = useState(0),
    [who, choose] = useState("");
  const houses = w.society.houses,
    opts = houses.map((h) => [h.id, h.name] as [string, string]);
  const update = (fn: (d: Era) => void) => change((v) => fn(v.era!));
  const adjustable = w.tick === r.since && !locked;
  const h = houses.find((h) => h.id === who) ?? houses[0],
    row = h && profile(r, h);
  const flow = r.supplies[item],
    rates = tuning(r);
  return (
    <div className="storyStack">
      {!adjustable && (
        <p>
          Les règles de cette période sont conservées. Créez une variante pour
          tester d’autres réglages.
        </p>
      )}
      {w.tick > 0 && (
        <div className="row wrap">
          <button
            disabled={locked}
            onClick={() =>
              change((v, b) => {
                const copy = branchWorld(
                  b,
                  v,
                  0,
                  "Autre départ · " + worldTrack(b, v).name,
                );
                if (!copy.era) enableHistory(b, copy);
                select(copy.path);
              })
            }
          >
            Repartir de l’origine dans une variante
          </button>
        </div>
      )}
      <fieldset className="storyStack" disabled={!adjustable}>
        {r.scars && (
          <div className="ohFocus">
            <h3>Conséquences des conflits autorisées</h3>
            <small>
              Les protections individuelles restent prioritaires, même en mode
              C. Les décès exigent aussi les blessures et la mortalité du
              peuple.
            </small>
            {(
              Object.keys(protectionLabels) as (keyof typeof protectionLabels)[]
            ).map((k) => (
              <Tick
                key={k}
                label={protectionLabels[k]}
                value={!!r.scars?.[k]}
                set={(v) =>
                  update((d) => {
                    d.scars![k] = v;
                  })
                }
              />
            ))}
          </div>
        )}
        <Combo
          label="Climat historique"
          value={r.climate}
          options={options(climates)}
          set={(v) =>
            update((d) => {
              d.climate = v as Era["climate"];
            })
          }
        />
        <small>
          Le climat agit sur les réactions du monde. Les modes A, B et C règlent
          vos interventions.
        </small>
        <div className="ohGrid">
          {(
            [
              ["pressure", "Pression"],
              ["restraint", "Diplomatie"],
              ["damage", "Gravité"],
              ["forget", "Oubli"],
            ] as const
          ).map(([k, label]) => (
            <label key={k}>
              {label} · {rates[k]} / 100
              <input
                type="range"
                min={0}
                max={100}
                disabled={r.climate !== "Personnalisé"}
                value={rates[k]}
                onChange={(e) =>
                  update((d) => {
                    d.custom[k] = +e.target.value;
                  })
                }
              />
            </label>
          ))}
        </div>
        <h3>Décision fondatrice</h3>
        {r.mandate ? (
          <p>{r.title} · Le mandat doit aboutir pour laisser un héritage.</p>
        ) : (
          <>
            <Text
              label="Titre de la décision · facultatif"
              value={r.title}
              set={(v) =>
                update((d) => {
                  d.title = v;
                })
              }
            />
            <div className="ohGrid">
              <Combo
                label="Organisation fondatrice"
                value={r.founder}
                options={opts}
                blank="Choisir…"
                set={(v) =>
                  update((d) => {
                    d.founder = v;
                    if (d.partner === v) d.partner = "";
                  })
                }
              />
              <Combo
                label="Partenaire ou rival"
                value={r.partner}
                options={opts.filter(([id]) => id !== r.founder)}
                blank="Aucun"
                set={(v) =>
                  update((d) => {
                    d.partner = v;
                  })
                }
              />
            </div>
          </>
        )}
        <div className="ohGrid">
          <Combo
            label="Politique"
            value={r.doctrine}
            options={options(doctrines)}
            set={(v) =>
              update((d) => {
                d.doctrine = v as Era["doctrine"];
              })
            }
          />
          <Combo
            label="Transmission"
            value={r.duration}
            options={options(durations)}
            set={(v) =>
              update((d) => {
                d.duration = v as Era["duration"];
              })
            }
          />
        </div>
        <small>
          Un effet immédiat dure 5 ans, un effet structurel 65 ans. Une
          tradition culturelle peut être réinterprétée par les héritiers.
        </small>
        <small>
          {r.doctrine === "Solidarité"
            ? "La fondation augmente la production, les besoins et l’accueil de population."
            : r.doctrine === "Union"
              ? "Le partenaire facilite les échanges et limite les rivalités."
              : "Les échanges du rival diminuent. Les filières clandestines en profitent."}
        </small>
        {row && (
          <>
            <h3>Moyens de confrontation</h3>
            <div className="ohGrid">
              <Combo
                label="Organisation"
                options={opts}
                value={h.id}
                set={choose}
              />
              <Combo
                label="Type de confrontation"
                options={options(fronts)}
                value={row.front}
                set={(v) =>
                  update((d) => {
                    d.profiles = d.profiles.filter((o) => o.who !== h.id);
                    d.profiles.push({ ...row, front: v as typeof row.front });
                  })
                }
              />
            </div>
            <label className="row">
              <input
                type="checkbox"
                checked={row.armed}
                onChange={(e) =>
                  update((d) => {
                    d.profiles = d.profiles.filter((o) => o.who !== h.id);
                    d.profiles.push({ ...row, armed: e.target.checked });
                  })
                }
              />
              Peut participer à un conflit armé
            </label>
            <small>
              Les deux adversaires doivent l’autoriser. Sans réglage explicite,
              une direction militaire, un royaume ou une civilisation peuvent
              prendre les armes. Les protections et les interdictions de la
              fiche restent prioritaires.
            </small>
          </>
        )}
        <h3>Ressources et dépendances</h3>
        {houses.length < 2 ? (
          <small>Activez au moins deux groupes dans Organisations.</small>
        ) : (
          <>
            <div className="row wrap">
              {r.supplies.map((g, i) => (
                <button
                  key={g.id}
                  aria-pressed={i === item}
                  onClick={() => pick(i)}
                >
                  {g.name || "Ressource"}
                </button>
              ))}
              <button
                onClick={() => {
                  pick(r.supplies.length);
                  update((d) => {
                    d.supplies.push(
                      goods("Nouvelle ressource", houses[0].id, houses[1].id),
                    );
                  });
                }}
              >
                + Ressource
              </button>
            </div>
            {flow && (
              <div key={flow.id} className="ohRow storyStack">
                <Text
                  label="Ressource"
                  value={flow.name}
                  set={(v) =>
                    update((d) => {
                      d.supplies[item].name = v;
                    })
                  }
                />
                <div className="ohGrid">
                  {(["seller", "buyer"] as const).map((k) => (
                    <Combo
                      key={k}
                      label={k === "seller" ? "Fournisseur" : "Destinataire"}
                      value={flow[k]}
                      options={opts}
                      set={(v) =>
                        update((d) => {
                          const f = d.supplies[item];
                          if (k === "seller" && f.buyer === v)
                            f.buyer = f.seller;
                          if (k === "buyer" && f.seller === v)
                            f.seller = f.buyer;
                          f[k] = v;
                        })
                      }
                    />
                  ))}
                  {(
                    [
                      ["output", "Production annuelle"],
                      ["demand", "Besoin annuel"],
                      ["reserve", "Réserve de départ"],
                    ] as const
                  ).map(([k, label]) => (
                    <NumberBox
                      key={k}
                      label={label}
                      max={100}
                      value={flow[k]}
                      set={(v) =>
                        update((d) => {
                          d.supplies[item][k] = v;
                        })
                      }
                    />
                  ))}
                </div>
                <button
                  onClick={() => {
                    pick(0);
                    update((d) => d.supplies.splice(item, 1));
                  }}
                >
                  Retirer cette ressource
                </button>
              </div>
            )}
          </>
        )}
      </fieldset>
    </div>
  );
}

function totals(w: World, detail = false) {
  let armed = 0,
    mediation = 0,
    wars = 0,
    allies = 0,
    births = 0,
    crises = 0,
    leaders = 0,
    displaced = 0,
    first = 0;
  const bins = new Map<
    number,
    { war: number; crisis: number; key: string; heat: number }
  >();
  for (const e of w.log) {
    if (!valid(e)) continue;
    if (e.act === "Alliance") allies++;
    if (e.act === "Succession") leaders++;
    if (e.act === "Naissance") births++;
    if (e.act === "Guerre") {
      wars++;
      first ||= when(w, e);
    }
    if (e.history?.stage === "Médiation") mediation++;
    if (e.act === "Crise") crises++;
    if (!e.history) continue;
    displaced += e.history.displaced ?? 0;
    const i = Math.floor(elapsedYears(w, e.tick) / 100);
    const bin = bins.get(i) ?? { war: 0, crisis: 0, key: e.id, heat: 0 };
    if (e.history.stage === "Crise") bin.crisis++;
    if (e.history.stage === "Guerre") {
      bin.war++;
      if (e.history.front === "Militaire") armed++;
    }
    if (e.history.tension > bin.heat) {
      bin.key = e.id;
      bin.heat = e.history.tension;
    }
    bins.set(i, bin);
  }
  return {
    armed,
    mediation,
    ...(detail && w.era?.version === 2
      ? statistics(w, snapshot(w))
      : {
          destins: 0,
          transmissions: 0,
          générations: 0,
          réconciliations: 0,
          actives: 0,
          branches: 0,
          extinctions: 0,
        }),
    climate: w.era?.climate,
    seed: w.seed,
    years: elapsedYears(w),
    wars,
    allies,
    births,
    crises,
    leaders,
    displaced,
    first,
    bins,
  };
}
type Summary = ReturnType<typeof totals> & { name: string };
function Compare({ desk: { book, w } }: { desk: Desk }) {
  const [rows, store] = useState<Summary[]>([]),
    [note, set] = useState("");
  async function read() {
    set("Lecture des simulations locales…");
    try {
      const db = await open();
      const rows: Summary[] = [];
      // Read one document at a time. Only aggregate counts leave this loop.
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("books"),
          req = tx.objectStore("books").openCursor();
        req.onsuccess = () => {
          const cursor = req.result;
          if (!cursor) return;
          const b = cursor.value.book;
          for (const x of (b?.worlds ?? []) as World[])
            if (x.era && (x.path !== w.path || x.era.title !== w.era?.title))
              rows.push({ ...totals(x, true), name: worldTrack(b, x).name });
          cursor.continue();
        };
        tx.onabort = () => reject(tx.error);
        tx.oncomplete = () => resolve();
      });
      store(rows);
      set(
        rows.length
          ? "Les valeurs correspondent au dernier enregistrement."
          : "Lancez un autre départ et sauvegardez-le pour comparer les deux histoires.",
      );
    } catch {
      set("Impossible de lire la bibliothèque.");
    }
  }
  const all = [{ ...totals(w, true), name: worldTrack(book, w).name }, ...rows];
  return (
    <div className="storyStack">
      <p>
        Pour isoler l’effet du premier choix, comparez des histoires de même
        durée avec la même graine et le même climat.
      </p>
      <button onClick={read}>Comparer avec la bibliothèque</button>
      <small>{note}</small>
      <div className="ohTable ohCompare">
        <table aria-label="Comparaison des histoires">
          <thead>
            <tr>
              <th scope="col">Indicateur</th>
              {all.map((r, i) => (
                <th key={i} scope="col">
                  {r.name}
                  <small>
                    {r.climate} · graine {r.seed}
                  </small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(
              [
                ["Années", "years"],
                ["Premier conflit", "first"],
                ["Crises", "crises"],
                ["Médiations", "mediation"],
                ["Guerres", "wars"],
                ["Dont armées", "armed"],
                ["Alliances", "allies"],
                ["Successions", "leaders"],
                ["Naissances", "births"],
                ["Déplacements", "displaced"],
                ["Personnes touchées", "destins"],
                ["Transmissions", "transmissions"],
                ["Relais successifs", "générations"],
                ["Réconciliations", "réconciliations"],
                ["Scissions", "branches"],
                ["Extinctions", "extinctions"],
                ["Conséquences actives", "actives"],
              ] as const
            ).map(([label, key]) => (
              <tr key={key}>
                <th scope="row">{label}</th>
                {all.map((r, i) => (
                  <td key={i}>
                    {key === "first"
                      ? r.first
                        ? "An " + fmt(r.first)
                        : "—"
                      : fmt(r[key])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Causes({
  desk: { w, change },
  locked,
  selected,
  focus,
}: {
  desk: Desk;
  locked: boolean;
  selected: string;
  focus: (v: string) => void;
}) {
  const [title, write] = useState(""),
    [note, tell] = useState(""),
    [query, search] = useState("");
  const index = useMemo(() => causalIndex(w.log), [w]);
  const facts = useMemo(
    () =>
      w.log
        .filter((e) => valid(e) && (e.act !== "Bilan" || e.scars?.length))
        .reverse(),
    [w],
  );
  const target =
    facts.find((e) => e.id === selected) ??
    facts.find((e) => e.history?.stage === "Guerre") ??
    facts[0];
  const linked = useMemo(
    () => (target ? trace(w, target.id, w.log, index) : []),
    [w, target, index],
  );
  if (!target)
    return (
      <p>
        Aucun fait à suivre. Avancez le temps pour observer les premières
        conséquences.
      </p>
    );
  const found = query
    ? facts.filter((e) =>
        matches(e.act + " " + e.what + " " + when(w, e), query),
      )
    : facts;
  const chain = linked,
    previous = index.before.get(target.id) ?? [],
    next = index.after.get(target.id) ?? [];
  const node = (e: Incident) => (
    <button className="ohNode" key={e.id} onClick={() => focus(e.id)}>
      <small>
        An {when(w, e)} · {e.act}
        {e.private ? " · privé" : ""}
      </small>
      {e.what}
    </button>
  );
  return (
    <div className="storyStack">
      <details>
        <summary>Retrouver un événement · {fmt(facts.length)} faits</summary>
        <Text
          label="Titre, année ou type d’action"
          value={query}
          set={search}
        />
        <div className="ohScroll">{found.slice(0, 40).map(node)}</div>
        <small>
          Les 40 derniers résultats sont affichés. Affinez la recherche au
          besoin.
        </small>
      </details>
      <div className="ohTrace">
        <span className="eyebrow">Origines directes · {previous.length}</span>
        <div className="ohFork">{previous.map(node)}</div>
        <div className="ohFocus">
          <small>
            An {when(w, target)} · {target.act}
          </small>
          <h3>{target.what}</h3>
          <p>{target.why}</p>
          {target.history?.hidden && (
            <small>Motif secret · {target.history.hidden}</small>
          )}
        </div>
        <span className="eyebrow">Conséquences directes · {next.length}</span>
        <div className="ohFork">
          <Page key={target.id} rows={next} node={node} />
        </div>
      </div>
      <details className="ohRow">
        <summary>Branche complète · {chain.length} faits</summary>
        <Page key={target.id} rows={chain} node={node} />
      </details>
      <h3>De la chronique au roman</h3>
      <small>
        La saga reprend les causes et le fait sélectionné. Les faits privés et
        les motifs cachés restent dans l’Observatoire. Un nouveau tome sera
        ajouté à la fin du manuscrit.
      </small>
      <Text
        label="Titre de la saga"
        value={title}
        set={write}
        placeholder={target.what}
      />
      <button
        className="primary"
        disabled={locked || !chain.some((e) => !e.private)}
        onClick={() =>
          change((v, b) => {
            const count = makeSaga(
              b,
              v,
              title.trim() || (target.private ? "Chronique" : target.what),
              chain,
            );
            tell(
              count
                ? count + " scènes ajoutées dans Manuscrit."
                : "Aucun fait public à adapter.",
            );
          })
        }
      >
        <BookOpen />
        Créer la saga et son tome
      </button>
      <small role="status">{note}</small>
      {w.era?.stories.map((s, i) => (
        <div key={i} className="row wrap">
          <span className="fill">
            {s.title} · {s.events.length} scènes
          </span>
          <button onClick={() => focus(s.events.at(-1)!)}>
            Revoir la source
          </button>
        </div>
      ))}
    </div>
  );
}
export function Observatory(props: Props) {
  const { desk, locked, select } = props,
    { w, book, change } = desk;
  const [tab, go] = useState(0),
    [selected, focus] = useState(""),
    [war, choose] = useState(""),
    [actor, filter] = useState("");
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    section.current?.scrollIntoView({ block: "start" });
  }, [tab]);
  const s = useMemo(() => snapshot(w), [w]),
    p = useMemo(() => politics(w), [w]),
    t = useMemo(() => totals(w), [w]);
  const r = w.era;
  if (!r)
    return (
      <section className="wBox storyStack">
        <h2>Observatoire historique</h2>
        <p>
          Cette simulation conserve le moteur classique. Une variante historique
          reprend la chronologie validée, garde l’original accessible et active
          le climat équilibré.
        </p>
        <small>
          {w.tick >= slots(w)
            ? "Cette simulation est terminée. La variante repartira du début. "
            : ""}
          La variante convertit ce livre au format 15. Exportez votre copie 0.18
          si vous souhaitez la rouvrir dans l’ancienne version.
        </small>
        <button
          className="primary"
          disabled={locked}
          onClick={() =>
            change((v, b) => {
              const copy = branchWorld(
                b,
                v,
                v.tick >= slots(v) ? 0 : v.tick,
                "Histoire · " + worldTrack(book, v).name,
              );
              enableHistory(b, copy);
              select(copy.path);
            })
          }
        >
          Créer une variante historique
        </button>
      </section>
    );
  const name = (id: string) => personName(s, id, book);
  const jump = (e: Incident) => {
    focus(e.id);
    go(4);
  };
  const node = (e: Incident) => (
    <button className="ohJump" onClick={() => jump(e)} key={e.id}>
      <small>An {when(w, e)}</small>
      <span className="fill">{e.what}</span>
      <ChevronRight />
    </button>
  );
  const list = w.log.filter((e) => valid(e) && e.history);
  const wars = list.filter((e) => e.history!.stage === "Guerre").reverse();
  const active = wars.find((e) => e.id === war) ?? wars[0];
  const battles = active
    ? list.filter((e) => e.history?.war === active.id)
    : [];
  const routes = market(w, s, p),
    climatesNow = relations(w, s, p),
    doc = legacy(p, t.years);
  const upper = [...t.bins.values()].reduce(
    (v, b) => Math.max(v, b.crisis, b.war),
    1,
  );
  const changes = w.log
    .filter(
      (e) =>
        valid(e) &&
        (e.history?.system ||
          [
            "Extinction",
            "Scission",
            "Absorption",
            "Fédération",
            "Succession",
          ].includes(e.act)),
    )
    .reverse();
  const ranks = s.houses
    .filter((h) => h.enabled)
    .sort((a, b) => strength(b) - strength(a));
  const memo = list
    .filter(
      (e) => e.history?.versionA && (!actor || e.history.pair.includes(actor)),
    )
    .reverse();
  return (
    <section ref={section} className="observatory wBox storyStack">
      <div className="row wrap">
        <div className="fill">
          <span className="eyebrow">Vue auteur · secrets inclus</span>
          <h2>Observatoire historique</h2>
        </div>
        <button onClick={() => go(6)}>
          <Scale /> {r.climate}
        </button>
      </div>
      <nav className="row wrap" aria-label="Rubriques de l’observatoire">
        {tabs.map((v, i) => (
          <button key={v} aria-pressed={i === tab} onClick={() => go(i)}>
            {v}
          </button>
        ))}
      </nav>
      {tab === 0 && (
        <>
          <div className="ohFoundation">
            <span className="eyebrow">
              {r.title ? r.doctrine + " · " + r.duration : "Origine"}
            </span>
            <h3>{r.title || "Sans mandat fondateur"}</h3>
            <p>
              {p.foundation
                ? "Décision adoptée en l’an " + when(w, p.foundation)
                : p.founderTried
                  ? "La décision a été écartée."
                  : r.title
                    ? "Le premier mandat doit être adopté pour entrer dans les mémoires."
                    : w.tick === r.since
                      ? "Dans Réglages, choisissez un point de départ avant de simuler."
                      : "Ce parcours a commencé sans décision fondatrice."}
            </p>
            {doc && doc !== r.doctrine && <p>Orientation actuelle · {doc}</p>}
            {p.contested && (
              <button onClick={() => jump(p.contested!)}>
                Dernière réinterprétation · an {when(w, p.contested)}
              </button>
            )}
            {p.foundation && (
              <button onClick={() => jump(p.foundation!)}>
                Suivre les conséquences <ArrowRight />
              </button>
            )}
          </div>
          <div className="ohStats">
            {[
              ["Années", t.years],
              ["Crises", t.crises],
              ["Guerres", t.wars],
              ["Alliances", t.allies],
              ["Successions", t.leaders],
              ["Personnes en vie", s.lives.filter(living).length],
            ].map(([k, v]) => (
              <div key={k}>
                <strong>{fmt(+v)}</strong>
                <small>{k}</small>
              </div>
            ))}
          </div>
          {t.wars > 0 && (
            <div className="row wrap">
              <small className="fill">
                Premier conflit en l’an {t.first} · {t.armed} sur {t.wars} avec
                les armes · {t.mediation} médiations
              </small>
              <button
                onClick={() => {
                  choose(wars.at(-1)?.id ?? "");
                  go(2);
                }}
              >
                Revoir le premier conflit <ArrowRight />
              </button>
            </div>
          )}
          <h3>Au fil des siècles</h3>
          {t.bins.size ? (
            <>
              <div className="ohBars">
                {[...t.bins].map(([i, v]) => (
                  <button
                    key={i}
                    title={
                      "Siècle " +
                      (i + 1) +
                      " · " +
                      v.crisis +
                      " crises · " +
                      v.war +
                      " guerres"
                    }
                    onClick={() => {
                      focus(v.key);
                      go(4);
                    }}
                  >
                    <small>
                      {v.crisis} / {v.war}
                    </small>
                    <div>
                      <i
                        style={{
                          height: Math.max(1, (v.crisis * 100) / upper) + "%",
                        }}
                      />
                      <i
                        style={{
                          height: Math.max(1, (v.war * 100) / upper) + "%",
                        }}
                      />
                    </div>
                    <small>{i + 1}</small>
                  </button>
                ))}
              </div>
              <small>
                Crises en or, guerres en corail. Sélectionnez un siècle pour
                retrouver son pic de tension.
              </small>
            </>
          ) : (
            <small>
              La frise se dessinera dès le premier événement historique.
            </small>
          )}
          <h3>Points de tension</h3>
          {!climatesNow.length && (
            <p>
              Activez au moins deux organisations pour étudier leurs relations.
            </p>
          )}
          {climatesNow.slice(0, 5).map((c) => (
            <div className="ohRow" key={c.k}>
              <div className="row">
                <strong className="fill">
                  {c.a.name} · {c.b.name}
                </strong>
                <b>{c.tension} / 100</b>
              </div>
              <Bar n={c.tension} />
              <small>
                {c.truce ? "Trêve" : gauge(c.tension)} · {c.motive}
              </small>
            </div>
          ))}
          <h3>Événements marquants</h3>
          {list
            .filter((e) => e.major)
            .slice(-5)
            .reverse()
            .map(node)}
        </>
      )}
      {tab === 1 && (
        <>
          <h3>Approvisionnements</h3>
          <small>
            Projection du prochain bilan. Les réserves sont conservées d’année
            en année. Une interdiction réduit le débit de la filière.
          </small>
          {!routes.length && (
            <button onClick={() => go(6)}>Définir une dépendance</button>
          )}
          {routes.map((f, i) => {
            const g = r.supplies[i];
            return (
              <div className="ohRow" key={g.id}>
                <div className="row wrap">
                  <strong className="fill">{g.name}</strong>
                  <b className={f.missing ? "ohHot" : ""}>
                    {f.missing
                      ? "Manque " + f.missing
                      : f.demand
                        ? "Couvert"
                        : "Sans demande"}
                  </b>
                </div>
                <span>
                  {name(g.seller)} → {name(g.buyer)}
                </span>
                <small>
                  Production {f.output} · Livraison {f.delivered} / {f.demand} ·
                  Réserve {p.balances.get(g.id) ?? g.reserve}
                  {f.restricted ? " · Contrôles" : f.shared ? " · Accord" : ""}
                </small>
              </div>
            );
          })}
          <h3>Équilibre des puissances</h3>
          <small>
            L’indice combine armée, influence, richesse, stabilité et
            population.
          </small>
          <div className="ohTable">
            <table>
              <thead>
                <tr>
                  <th>Organisation</th>
                  <th>Puissance</th>
                  <th>Population</th>
                  <th>Richesse</th>
                  <th>Stabilité</th>
                </tr>
              </thead>
              <tbody>
                {ranks.map((h) => (
                  <tr key={h.id}>
                    <th>
                      {h.name}
                      <small>
                        {h.system} · {name(h.leader)}
                      </small>
                    </th>
                    <td>{strength(h)}</td>
                    <td>{fmt(h.population)}</td>
                    <td>{h.stock.Richesse ?? "—"}</td>
                    <td>{h.stock.Stabilité ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <details>
            <summary>
              Pactes et dépendances politiques · {s.links.length}
            </summary>
            <div className="ohScroll">
              {s.links.map((l, i) => (
                <p key={i}>
                  {name(l.from)} → {name(l.to)} · {l.kind}
                  {l.hidden ? " · secret" : ""}
                </p>
              ))}
            </div>
          </details>
          <h3>Dynasties et régimes</h3>
          <Page rows={changes} node={node} />
        </>
      )}
      {tab === 2 && (
        <>
          <h3>
            <Shield /> {wars.length} guerres · {fmt(t.displaced)} déplacements
          </h3>
          {!active ? (
            <p>
              Le monde n’a pas connu de guerre depuis l’activation du moteur
              historique. Les crises peuvent se résoudre par la médiation.
            </p>
          ) : (
            <>
              <div className="row wrap">
                {fronts.map((f) => {
                  const events = wars.filter((e) => e.history?.front === f);
                  return (
                    events.length > 0 && (
                      <button
                        key={f}
                        title="Afficher le dernier conflit de ce type"
                        aria-pressed={active.history?.front === f}
                        onClick={() => choose(events[0].id)}
                      >
                        {f} · {events.length}
                      </button>
                    )
                  );
                })}
              </div>
              <Combo
                label="Conflit à examiner"
                value={active.id}
                set={choose}
                options={wars.map((e) => [
                  e.id,
                  "An " +
                    when(w, e) +
                    " · " +
                    (e.history!.front || "Mandat") +
                    " · " +
                    name(e.actor) +
                    " / " +
                    name(e.target),
                ])}
              />
              <div className="ohFoundation">
                <span className="eyebrow">
                  {active.history?.front || "Mandat"} ·{" "}
                  {battles.some((e) => e.act === "Paix")
                    ? "Traité signé"
                    : p.camps.size &&
                        [...p.camps.values()].some(
                          (e) => e.history?.war === active.id,
                        )
                      ? "En cours"
                      : "Interrompue"}
                </span>
                <h3>{active.history?.motive}</h3>
                {active.history?.hidden && (
                  <p>Motif secret · {active.history.hidden}</p>
                )}
                {active.history?.ally && (
                  <p>Protection · {name(active.history.ally)}</p>
                )}
              </div>
              {r.version === 2 && (
                <button
                  onClick={() => {
                    choose(active.id);
                    go(7);
                  }}
                >
                  Suivre les héritages de cette guerre
                </button>
              )}
              {battles.map((e) => (
                <div className="ohBattle" key={e.id}>
                  {node(e)}
                  {e.history?.monument && <small>{e.history.monument}</small>}
                </div>
              ))}
            </>
          )}
          <details>
            <summary>Crises et médiations</summary>
            <Page
              rows={list
                .filter((e) =>
                  ["Crise", "Mobilisation", "Médiation"].includes(
                    e.history!.stage,
                  ),
                )
                .reverse()}
              node={node}
            />
          </details>
        </>
      )}
      {tab === 3 && (
        <>
          <Combo
            label="Mémoire de l’organisation"
            value={actor}
            set={filter}
            blank="Tous les récits"
            options={s.houses.map((h) => [h.id, h.name])}
          />
          <small>
            Les versions contradictoires subsistent dans les archives même après
            l’oubli du grief.
          </small>
          {!memo.length && <p>Aucun souvenir collectif transmis.</p>}
          <Page
            rows={memo}
            key={actor}
            node={(e) => {
              const x = e.history!;
              return (
                <article className="ohRow" key={e.id}>
                  {node(e)}
                  <small>
                    {x.remembered} · Intensité restante{" "}
                    {recollection(x, t.years, r)} / 100
                  </small>
                  <p>
                    <strong>{name(x.pair[0])}</strong> · {x.versionA}
                  </p>
                  <p>
                    <strong>{name(x.pair[1])}</strong> · {x.versionB}
                  </p>
                </article>
              );
            }}
          />
          <details>
            <summary>Héritages et réinterprétations</summary>
            {list.filter((e) => e.history?.stage === "Mémoire").map(node)}
          </details>
        </>
      )}
      {tab === 4 && (
        <Causes desk={desk} locked={locked} selected={selected} focus={focus} />
      )}
      {tab === 5 && <Compare desk={desk} />}
      {tab === 6 && <Setup {...props} />}
      {tab === 7 &&
        (r.version === 2 ? (
          <Inheritance
            desk={desk}
            locked={locked}
            jump={jump}
            open={props.open}
            initial={war}
          />
        ) : (
          <div className="ohFocus">
            <h3>Moteur historique 0.19</h3>
            <p>
              Cette simulation conserve ses règles. Rejouez le départ dans une
              variante avec les héritages de guerre. Gardez un export pour 0.19
              avant de modifier ce livre.
            </p>
            <button
              disabled={locked}
              onClick={() =>
                change((v, b) => {
                  const copy = branchWorld(
                    b,
                    v,
                    0,
                    "Héritages · " + worldTrack(b, v).name,
                  );
                  if (!copy.era) enableHistory(b, copy);
                  else {
                    copy.era.version = 2;
                    copy.era.scars = defaultPermissions();
                  }
                  copy.mode = copy.plots.creation = copy.saga.director = "B";
                  select(copy.path);
                })
              }
            >
              Créer une variante avec les héritages
            </button>
          </div>
        ))}
    </section>
  );
}
