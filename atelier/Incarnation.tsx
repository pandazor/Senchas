import { FamilyPanel, Choices, TraceTree, type Fork } from "./FamilyTraces";
import { heirsOfDur } from "./inheritanceBook";
import { openings } from "./heritage";
import { advance } from "./world";
import { useState, useEffect, useRef, useMemo, useContext } from "react";
import {
  ArrowRight,
  Crown,
  Feather,
  Hourglass,
  Anchor,
  BookOpen,
  CalendarDays,
  HeartPulse,
  Coins,
  Flag,
  Users,
  ScrollText,
  Download,
  Compass,
  Sparkles,
  GitBranch,
} from "lucide-react";
import { blank, type Props, type Book } from "./model";
import { type World, slots, units, dayAt } from "./worldModel";
import {
  type State,
  age,
  elapsedYears,
  living,
  personName,
  rule,
  snapshot,
  roster,
  childrenOf,
} from "./society";
import { type Launch } from "./Journey";
import { decide } from "./world";
import { Server } from "./Connection";
import { generate } from "./inference";
import { ModelButton } from "./WorldAI";
import { activities, type Verb } from "./incarnationModel";
import {
  person,
  ledgerOfLife,
  kinHouse,
  phase,
  storyOf,
  availableActs,
  directed,
  price,
  interpretAction,
  actAs,
  eligibleLives,
  outlook,
  relayOptions,
  takeOver,
  yearLength,
  concerns,
} from "./incarnation";
import {
  tales,
  livesOfDur,
  lifeBook,
  memoir,
  toNovel,
  chapters,
} from "./lifetimes";
import { downloadText } from "./storage";
import "./incarnation.css";

type View = Props &
  Pick<Launch, "busy" | "start"> & {
    fork: Fork;
    open: (b: Book) => void;
    author: (i: number) => void;
  };
type Change = (fn: (b: Book, w: World) => void) => void;
const stories = [Crown, GitBranch, Anchor];
const years = (w: World, t = w.tick) =>
  "An " +
  (elapsedYears(w, Math.min(t, slots(w) - 1)) + 1).toLocaleString("fr-FR");
function Origins({ book, open }: { book: Book; open: View["open"] }) {
  const [heritages, toggle] = useState(false);
  const [index, pick] = useState(book.worlds.findIndex((w) => !w.play)),
    w = book.worlds[index];
  const livingPeople = useMemo(() => (w ? eligibleLives(w) : []), [w]);
  const [path, setPath] = useState(w?.tick ? "Rejoindre" : "Créer"),
    [name, rename] = useState(""),
    [race, setRace] = useState("Humain"),
    [startAge, atAge] = useState(18),
    [who, choose] = useState(""),
    [house, join] = useState(""),
    [error, warn] = useState("");
  const cards = book.cards.filter((c) => c.kind === "Personnage");
  const fromCard = index === -2;
  const card = cards.find((c) => c.id === who) ?? cards[0];
  const validChoice =
    livingPeople.find((x) => x.who === who) ?? livingPeople[0];
  const born = path === "Naître",
    existing = path === "Rejoindre";
  function begin() {
    try {
      if (fromCard) {
        open(lifeBook(book, index, { who: card.id }));
        return;
      }
      if (existing && !validChoice)
        throw Error("Aucune personne disponible dans ce monde.");
      open(
        lifeBook(
          w ? book : blank("Une vie"),
          w ? index : 0,
          existing
            ? { who: validChoice!.who }
            : { name, born, years: startAge, house, race },
        ),
      );
    } catch (e) {
      warn(
        e instanceof Error
          ? e.message
          : "Départ impossible. Vérifiez le monde et la famille.",
      );
    }
  }
  return (
    <>
      <div className="lvHeading">
        <div className="lvKicker">Incarnation · Trois destins</div>
        <h1>{heritages ? "Les héritages de Dûr" : "Les mille vies de Dûr"}</h1>
        <p>
          {heritages
            ? "Choisissez le geste dont vos descendants se souviendront. Suivez sa trace à travers les générations."
            : "Choisissez une première vie. À sa fin, vous pourrez reprendre le récit avec un proche, même si la couronne lui échappe."}
        </p>
      </div>
      <div className="heBooks" role="group" aria-label="Récit de départ">
        <button aria-pressed={!heritages} onClick={() => toggle(false)}>
          <Compass /> Les mille vies de Dûr
        </button>
        <button aria-pressed={heritages} onClick={() => toggle(true)}>
          <GitBranch /> Les héritages de Dûr
        </button>
      </div>
      <div className="lvTales">
        {(heritages ? openings : tales).map(({ title, name, hook }, i) => {
          const Icon = stories[i];
          return (
            <div className={"lvTale lvT" + i} key={name}>
              <div className="lvSeal">
                <Icon />
              </div>
              <div className="lvKicker">
                0{i + 1} · {name}
              </div>
              <h2>{title}</h2>
              <p>{hook}</p>
              <button
                onClick={() => {
                  if (!heritages) return open(livesOfDur(i));
                  const b = heirsOfDur(i);
                  advance(b, b.worlds[0], 1);
                  open(b);
                }}
              >
                Incarner {name}
                <ArrowRight />
              </button>
            </div>
          );
        })}
      </div>
      <p className="lvFoot">
        <Hourglass /> 1 000 ans disponibles · Climat équilibré · Mode B · Chaque
        départ crée un livre indépendant.
      </p>
      <div className="lvBox">
        <h2>
          <Compass /> Commencer une autre vie
        </h2>
        <div className="lvRow">
          <label>
            Monde de départ
            <select
              value={index}
              onChange={(e) => {
                const i = Number(e.target.value);
                pick(i);
                join("");
                choose("");
                setPath(book.worlds[i]?.tick ? "Rejoindre" : "Créer");
                warn("");
              }}
            >
              <option value={-1}>Un nouveau monde</option>
              {cards.length > 0 && (
                <option value={-2}>Depuis une fiche de ce livre</option>
              )}
              {book.worlds.map(
                (v, i) =>
                  !v.play && (
                    <option key={v.path} value={i}>
                      {book.title} ·{" "}
                      {book.tracks.find((t) => t.id === v.path)?.name} ·{" "}
                      {years(v)}
                    </option>
                  ),
              )}
            </select>
          </label>
          {fromCard ? (
            <label>
              Fiche de personnage
              <select value={card.id} onChange={(e) => choose(e.target.value)}>
                {cards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label>
              Départ
              <select
                value={path}
                onChange={(e) => {
                  setPath(e.target.value);
                  join("");
                  warn("");
                }}
              >
                {!w?.tick && (
                  <>
                    <option value="Créer">Créer un personnage</option>
                    <option value="Naître">Naître dans une famille</option>
                  </>
                )}
                {w && (
                  <option value="Rejoindre">
                    Incarner une personne existante
                  </option>
                )}
              </select>
            </label>
          )}
        </div>
        {!fromCard && (
          <div className="lvRow">
            {existing ? (
              <label>
                Personnage
                <select
                  value={validChoice?.who || ""}
                  onChange={(e) => choose(e.target.value)}
                >
                  {livingPeople.map((x) => (
                    <option value={x.who} key={x.who}>
                      {x.name} · {age(w, x)} ans
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <>
                <label>
                  Nom du personnage
                  <input
                    value={name}
                    onChange={(e) => rename(e.target.value)}
                    maxLength={100}
                  />
                </label>
                {!born && (
                  <>
                    <label>
                      Âge
                      <input
                        type="number"
                        min={0}
                        max={1000000}
                        value={startAge}
                        onChange={(e) =>
                          atAge(Math.max(0, Math.floor(+e.target.value)))
                        }
                      />
                    </label>
                  </>
                )}
                {(!born || !w) && (
                  <label>
                    Peuple
                    <input
                      value={race}
                      onChange={(e) => setRace(e.target.value)}
                    />
                  </label>
                )}
                {w && (
                  <label>
                    Famille
                    <select
                      value={house}
                      onChange={(e) => join(e.target.value)}
                    >
                      <option value="">
                        {born ? "Famille au hasard" : "Fonder ma maison"}
                      </option>
                      {w.society.houses
                        .filter((h) => h.enabled && !h.shield && h.family)
                        .map((h) => (
                          <option value={h.id} key={h.id}>
                            {h.name}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
              </>
            )}
          </div>
        )}
        <div className="lvRow">
          <button
            className="primary"
            onClick={begin}
            disabled={!fromCard && (existing ? !validChoice : !name.trim())}
          >
            Commencer cette vie <ArrowRight />
          </button>
          <small>
            {fromCard
              ? "La fiche fondera une maison dans une copie de votre livre."
              : w
                ? "Vous jouerez sur une copie de votre projet."
                : "Un livre séparé sera créé avec votre foyer."}
          </small>
        </div>
        {error && <p role="alert">{error}</p>}
      </div>
    </>
  );
}

function Intention({
  pool,
  select,
}: {
  pool: Verb[];
  select: (v: Verb) => void;
}) {
  const { cfg } = useContext(Server),
    [intent, write] = useState(""),
    [status, info] = useState(""),
    [busy, wait] = useState(false);
  const task = useRef<AbortController | null>(null);
  useEffect(() => () => task.current?.abort(), [cfg]);
  const payload = {
    model: cfg.model,
    messages: [
      {
        role: "system",
        content:
          "Associe l’intention à une des actions proposées. Retourne le libellé exact seul ou AUCUNE en cas de doute.",
      },
      {
        role: "user",
        content: JSON.stringify({ intention: intent, actions: pool }),
      },
    ],
    temperature: 0,
    max_tokens: 50,
    stream: false,
  };
  async function ask() {
    const ctl = new AbortController();
    task.current = ctl;
    wait(true);
    info("");
    try {
      const v = interpretAction(await generate(cfg, payload, ctl.signal), pool);
      if (ctl.signal.aborted) return;
      if (v) {
        select(v);
        info(
          "Action proposée · " + v + ". Vérifiez les détails avant de décider.",
        );
      } else info("Aucune action reconnue. Vous pouvez choisir directement.");
    } catch {
      if (!ctl.signal.aborted)
        info("Connexion indisponible. Le choix manuel reste accessible.");
    } finally {
      wait(false);
    }
  }
  return (
    <details>
      <summary>
        <Sparkles /> Intention libre · IA facultative
      </summary>
      <p>
        Seuls votre intention et le catalogue d’actions sont envoyés. L’IA
        propose un choix que vous pouvez modifier.
      </p>
      <ModelButton />
      <label>
        Que voulez-vous faire ?
        <input
          maxLength={700}
          disabled={busy}
          value={intent}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      {cfg.model && (
        <>
          <details>
            <summary>Voir le texte envoyé à {cfg.url}</summary>
            <pre>{payload.messages.map((x) => x.content).join("\n")}</pre>
          </details>
          <button disabled={busy || !intent.trim()} onClick={() => void ask()}>
            {busy ? "Analyse…" : "Envoyer pour suggérer une action"}
          </button>
        </>
      )}
      <p role="status">{status}</p>
    </details>
  );
}

function Actions({ w, s, change }: { w: World; s: State; change: Change }) {
  const me = person(w, s),
    pool = availableActs(w, me);
  const [v, set] = useState<Verb>("Journal"),
    [recipient, target] = useState(""),
    [note, write] = useState(""),
    [status, warn] = useState(""),
    [court, seat] = useState("");
  const targets = useMemo(
    () => eligibleLives(w, s).filter((x) => x.who !== me.who),
    [w, s, me],
  );
  const name = (key: string) => personName(s, key);
  const to = targets.find((q) => q.who === recipient) ?? targets[0],
    needs = directed.includes(v);
  const politics = (activities.Politique as readonly string[]).includes(v);
  const family = [
    "Adopter",
    "Se marier",
    "Accueillir un enfant",
    "Testament",
  ].includes(v);
  const [days, fee] = price(v, age(w, me) < rule(w, me).adult);
  const choose = (x: Verb) => {
    set(x);
    warn("");
    write("");
  };
  const possible =
    me.wealth + fee >= 0 &&
    (!needs || !!to) &&
    (v !== "Confier un secret" || !!note.trim());
  return (
    <div className="lvBox">
      <h2>
        <Feather /> Mon prochain geste
      </h2>
      <div className="lvRow">
        <label>
          Action
          <select value={v} onChange={(e) => choose(e.target.value as Verb)}>
            {Object.entries(activities).map(([group, list]) => {
              const ok = list.filter((x) => pool.includes(x));
              return ok.length ? (
                <optgroup label={group} key={group}>
                  {ok.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </optgroup>
              ) : null;
            })}
          </select>
        </label>
        {needs && (
          <label>
            Destinataire
            <select
              value={to?.who || ""}
              onChange={(e) => {
                target(e.target.value);
                warn("");
              }}
            >
              {targets.map((x) => (
                <option value={x.who} key={x.who}>
                  {name(x.who)} · {age(w, x)} ans
                </option>
              ))}
            </select>
          </label>
        )}
        {politics && (
          <label>
            Cour
            <select value={court} onChange={(e) => seat(e.target.value)}>
              <option value="">Ma maison</option>
              {s.houses
                .filter((h) => h.enabled && !h.shield)
                .map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
            </select>
          </label>
        )}
      </div>
      {!family && v !== "Revendiquer" && (
        <label>
          {v === "Voyager"
            ? "Destination"
            : v === "Journal"
              ? "Note privée"
              : v === "Confier un secret"
                ? "Confidence"
                : "Message ou motif"}
          <textarea
            rows={2}
            placeholder={
              v === "Confier un secret"
                ? "Connu de vous deux seulement"
                : "Facultatif"
            }
            value={note}
            onChange={(e) => write(e.target.value)}
            maxLength={v === "Voyager" ? 100 : 1200}
          />
        </label>
      )}
      <div className="lvRow">
        <button
          className="primary"
          disabled={!possible}
          onClick={() =>
            change((b, d) => {
              if (!actAs(b, d, v, needs ? to!.who : "", note, court))
                warn(
                  "Geste indisponible. Vérifiez l’âge, les liens, l’état de santé, la fonction ou les lois de la maison.",
                );
            })
          }
        >
          Préparer mon geste <ArrowRight />
        </button>
        <small>
          {family || politics
            ? "Selon les lois et les moyens de la maison"
            : days +
              " jour" +
              (days > 1 ? "s" : "") +
              (fee < 0
                ? " · " + -fee + " pièces requises"
                : fee > 0
                  ? " · +" + fee + " pièces de base"
                  : " · Gratuit")}
        </small>
      </div>
      {(!possible || status) && (
        <p role="alert">
          {!possible
            ? needs && !to
              ? "Pas de destinataire disponible."
              : me.wealth + fee < 0
                ? "Fortune insuffisante."
                : "Renseignez votre confidence."
            : status}
        </p>
      )}
      <Intention pool={pool} select={choose} />
    </div>
  );
}

function Controls({
  w,
  change,
  start,
}: {
  w: World;
  change: Change;
  start: Launch["start"];
}) {
  const y = yearLength(w),
    limit = slots(w),
    ended = w.tick >= limit;
  const modes = {
    A: "Choisir chaque geste",
    B: "Décider aux moments clés",
    C: "Laisser agir",
  };
  function run(n: number, seek = false) {
    start({ path: w.path, end: Math.min(limit, w.tick + n), seek });
  }
  return (
    <div className="lvBox lvTime">
      <div className="lvRow">
        <h2>
          <CalendarDays /> Le temps
        </h2>
        <label>
          Autonomie
          <select
            value={w.mode}
            onChange={(e) => {
              const mode = e.target.value as World["mode"];
              change((_, d) => {
                d.mode = d.plots.creation = d.saga.director = mode;
                if (mode !== "C") d.play!.auto = false;
              });
            }}
          >
            {(["A", "B", "C"] as const).map((x) => (
              <option key={x} value={x}>
                {x} · {modes[x]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {w.mode === "C" ? (
        <label className="lvCheck">
          <input
            type="checkbox"
            checked={w.play!.auto}
            onChange={(e) => {
              const yes = e.target.checked;
              change((_, d) => {
                d.play!.auto = yes;
              });
            }}
          />
          Relais automatique au décès
        </label>
      ) : (
        <p>
          {w.mode === "A"
            ? "Chaque geste personnel attend votre accord."
            : "La routine est automatique. Vous gardez les grandes décisions."}
        </p>
      )}
      {w.mode === "C" && (
        <p>
          {w.play!.auto
            ? "Enfants, petits-enfants, protégés puis proches. À défaut, une autre maison prend la suite."
            : "Le temps s’arrêtera à votre décès."}
        </p>
      )}
      {ended ? (
        <p>Fin du calendrier. Votre récit est prêt à être relu.</p>
      ) : (
        <fieldset disabled={!!w.pending}>
          {w.clock !== "Année" && (
            <button onClick={() => run(units(w))}>+ 1 jour</button>
          )}
          {y >= 12 && (
            <button onClick={() => run(Math.max(1, Math.floor(y / 12)))}>
              + 1 mois
            </button>
          )}
          <button onClick={() => run(y)}>+ 1 an</button>
          <button onClick={() => run(limit, true)}>Prochain événement</button>
          <button onClick={() => run(limit)}>Jusqu’à la fin</button>
        </fieldset>
      )}
    </div>
  );
}
function Journal({ w, s, id }: { w: World; s: State; id: string }) {
  const log = useMemo(() => outlook(w, id, s).reverse(), [w, id, s]);
  const [filter, show] = useState("Tout"),
    [count, expand] = useState(12);
  const entries = log.filter(
    (e) =>
      filter === "Tout" ||
      (filter === "Courrier"
        ? e.lines.length || e.lived?.verb === "Confier un secret"
        : filter === "Nouvelles"
          ? !e.private
          : e.private),
  );
  return (
    <div className="lvBox lvLog">
      <div className="lvRow">
        <h2>
          <BookOpen /> Mon journal
        </h2>
        <select
          aria-label="Filtrer mon journal"
          value={filter}
          onChange={(e) => {
            show(e.target.value);
            expand(12);
          }}
        >
          {["Tout", "Courrier", "Souvenirs", "Nouvelles"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      {!entries.length && (
        <p>
          {filter === "Tout"
            ? "Votre histoire commence ici. Écrivez une première pensée ou avancez le temps."
            : "Aucun événement de ce type."}
        </p>
      )}
      {entries.slice(0, count).map((e) => (
        <div key={e.id} className="lvEntry">
          <small>
            {years(w, e.tick)} · {e.act}
            {e.private ? " · Privé" : ""}
          </small>
          <p>{e.what}</p>
          {e.lines.map((l, i) => (
            <p key={i}>
              <strong>
                {l.speaker === id ? "Moi" : personName(s, l.speaker)}
              </strong>{" "}
              — {l.text}
            </p>
          ))}
        </div>
      ))}
      {entries.length > count && (
        <button onClick={() => expand(count + 30)}>Lire la suite</button>
      )}
    </div>
  );
}
function Epilogue({
  w,
  s,
  change,
  author,
}: {
  w: World;
  s: State;
  change: Change;
  author: View["author"];
}) {
  const chain = ledgerOfLife(w),
    [back, show] = useState(false),
    [selected, choose] = useState(""),
    [added, mark] = useState(false);
  const id = back && chain.past.includes(selected) ? selected : chain.active;
  const title = personName(s, id);
  const pages = useMemo(() => chapters(w, id), [w, id]);
  return (
    <div className="lvBox">
      <h2>
        <ScrollText /> Récit · {title}
      </h2>
      {!!chain.past.length && (
        <details
          onToggle={(e) => {
            show(e.currentTarget.open);
            choose("");
            mark(false);
          }}
        >
          <summary>Coulisses de l’auteur · secrets des vies passées</summary>
          {back && (
            <label>
              Vie à relire
              <select
                value={selected}
                onChange={(e) => {
                  choose(e.target.value);
                  mark(false);
                }}
              >
                <option value="">Vie actuelle</option>
                {chain.past.map((k, i) => (
                  <option value={k} key={k}>
                    {i + 1} · {personName(s, k)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </details>
      )}
      {pages
        .filter((p) => p.text)
        .map((c) => (
          <details key={c.title}>
            <summary>{c.title}</summary>
            <p className="lvText">{c.text}</p>
          </details>
        ))}
      <div className="lvRow">
        <button
          onClick={() => downloadText("Vie de " + title, memoir(w, id), "md")}
        >
          <Download /> Récit .md
        </button>
        {added ? (
          <button onClick={() => author(8)}>
            Lire dans Manuscrit <ArrowRight />
          </button>
        ) : (
          <button
            onClick={() => {
              change((b, d) => {
                toNovel(b, d, id);
              });
              mark(true);
            }}
          >
            Ajouter un tome au manuscrit
          </button>
        )}
      </div>
      <small>
        Ce récit contient les souvenirs privés de la personne choisie.
      </small>
    </div>
  );
}

function Relay({ s, w, change }: { s: State; w: World; change: Change }) {
  const candidates = useMemo(() => relayOptions(w, s), [w, s]),
    [id, choose] = useState("");
  const inheritance = w.log.find(
    (e) => e.tick === person(w, s).died && e.act === "Décès",
  )?.affair?.outcome;
  const heir = candidates.find((x) => x.who === id) ?? candidates[0];
  return (
    <div className="lvBox lvDecision">
      <h2>
        <GitBranch /> Qui prend le relais ?
      </h2>
      {inheritance && (
        <p>
          <b>Patrimoine</b> · {inheritance}
        </p>
      )}
      <p>
        Les lois règlent la succession. Vous choisissez la personne dont vous
        vivrez la suite et gardez seulement ce qu’elle sait.
      </p>
      {heir ? (
        <>
          <label>
            Prochaine vie
            <select value={heir.who} onChange={(e) => choose(e.target.value)}>
              {candidates.map((x) => (
                <option key={x.who} value={x.who}>
                  {x.kin} · {x.name} · {age(w, x)} ans
                </option>
              ))}
            </select>
          </label>
          <p>
            {kinHouse(s, heir.who)?.name} · {phase(w, heir)} ·{" "}
            {heir.education || "Sans formation"} · {heir.wealth} pièces
          </p>
          <button
            className="primary"
            onClick={() =>
              change((_, d) => {
                takeOver(d, heir.who);
              })
            }
          >
            Incarner {heir.name} <ArrowRight />
          </button>
        </>
      ) : (
        <p>
          Il n’y a plus de personnage disponible. Vous pouvez conserver ce récit
          ou commencer une autre vie.
        </p>
      )}
    </div>
  );
}
function Dashboard({
  book,
  edit,
  start,
  author,
  fork,
  w,
}: { w: World } & Pick<View, "book" | "edit" | "start" | "author" | "fork">) {
  const [tree, display] = useState(false);
  function show(to: boolean) {
    display(to);
    document.querySelector(".lvSpace")?.scrollTo(0, 0);
  }
  const s = useMemo(() => snapshot(w), [w]),
    p = person(w, s);
  const chain = ledgerOfLife(w),
    st = storyOf(w, p.who),
    h =
      kinHouse(s, p.who) ??
      (!living(p)
        ? s.houses.find((g) => g.members.some((m) => m.who === p.who))
        : undefined);
  const act = w.pending,
    dead = !living(p),
    finished = w.tick >= slots(w);
  const title = h?.leader === p.who,
    young = age(w, p) < rule(w, p).adult;
  const influence = h
    ? roster(s, h).find((x) => x.who === p.who)?.influence
    : undefined;
  const relatives = [
    ...new Set(
      [
        ...p.parents,
        ...childrenOf(s, p.who).map((k) => k.who),
        p.partner,
        ...st.wards,
        ...st.ties.keys(),
      ].filter(Boolean),
    ),
  ];
  const change: Change = (fn) =>
    edit((b) =>
      fn(
        b,
        b.worlds.find((v) => v.path === w.path)!,
      ),
    );
  const known =
    act &&
    ((!act.private && act.actor === p.who) ||
      (act.lived && act.actor === p.who) ||
      concerns(w, act) ||
      (act.dyn?.kind === "Loi" && title && act.dyn.home === h?.id));
  const original =
    chain.past.length === 0 &&
    tales.find((x) => book.title === "Dûr · " + x.title);
  const metrics = [
    ["Santé", dead ? "—" : st.health + "/100", HeartPulse],
    ["Fortune", p.wealth + " pièces", Coins],
    ["Influence", String(influence ?? st.influence), Flag],
    ["Réputation", st.reputation + "/100", Users],
  ] as const;
  if (tree && w.heritage)
    return <TraceTree {...{ w, s, fork }} back={() => show(false)} />;
  return (
    <div key={p.who}>
      <div className="lvHead">
        <div>
          <div className="lvKicker">
            Vie {chain.past.length + 1} · {h?.name ?? "Sans maison"}{" "}
            {title && " · À la tête du foyer"}
          </div>
          <h1>
            {p.name} <span>· {age(w, p)} ans</span>
          </h1>
          <p>
            {dead ? "Vie achevée" : phase(w, p)} · {p.race} · {st.profession}
            {st.place && " · " + st.place}
          </p>
        </div>
        <div className="lvDate">
          <strong>{years(w)}</strong>
          <small>
            {w.clock === "Jour"
              ? "Jour " +
                (1 +
                  (Math.floor(Math.min(w.tick, slots(w) - 1) / units(w)) %
                    w.society.yearDays))
              : dayAt(w, Math.min(w.tick, slots(w) - 1))}{" "}
            · {w.era?.climate}
          </small>
        </div>
      </div>
      {original && !w.tick && <p className="lvIntro">{original.hook}</p>}
      <div className="lvMetrics">
        {metrics.map(([key, value, Icon]) => (
          <div key={key}>
            <Icon />
            <div>
              <small>{key}</small>
              <strong>{value}</strong>
            </div>
          </div>
        ))}
      </div>
      <div className="lvColumns">
        <div className="lvStack">
          {finished ? (
            <div className="lvBox lvDecision">
              <h2>Fin du calendrier</h2>
              <p>
                {chain.past.length + 1} vies parcourues. Retrouvez chaque récit
                dans les coulisses ci-dessous.
              </p>
            </div>
          ) : dead ? (
            <Relay {...{ w, s, change }} />
          ) : act ? (
            <div className="lvBox lvDecision">
              <div className="lvKicker">Décision en attente</div>
              {known ? (
                <>
                  <h2>{act.act}</h2>
                  <Choices {...{ w, change }} />
                  <p>{act.what}</p>
                  {act.lines[0] && <p>« {act.lines[0].text} »</p>}
                  {act.lived?.auto && <small>{act.why}</small>}
                  <div className="lvRow">
                    <button
                      className="primary"
                      onClick={() => change((b, d) => decide(b, d, true))}
                    >
                      Confirmer
                    </button>
                    <button
                      onClick={() => change((b, d) => decide(b, d, false))}
                    >
                      Refuser
                    </button>
                  </div>
                </>
              ) : (
                <button onClick={() => author(7)}>
                  Examiner en tant qu’auteur
                </button>
              )}
            </div>
          ) : w.heritage?.story !== undefined && !w.tick ? (
            <div className="lvBox lvDecision">
              <h2>{openings[w.heritage.story].title}</h2>
              <p>{openings[w.heritage.story].hook}</p>
              <button onClick={() => change((b, d) => advance(b, d, 1))}>
                Examiner le choix fondateur
              </button>
            </div>
          ) : st.until > w.tick ? (
            <div className="lvBox">
              <h2>
                <Hourglass /> Geste en cours
              </h2>
              <p>Votre temps est pris. Le monde continue de vivre.</p>
              <button
                className="primary"
                onClick={() =>
                  start({
                    path: w.path,
                    end: Math.min(slots(w), st.until),
                    seek: false,
                  })
                }
              >
                Finir mon activité
              </button>
            </div>
          ) : (
            <Actions {...{ s, w, change }} />
          )}
          {(dead || finished) && <Epilogue {...{ w, s, change, author }} />}
          <Journal w={w} s={s} id={p.who} />
        </div>
        <div className="lvStack">
          {!dead && !finished && <Controls {...{ w, start, change }} />}
          <FamilyPanel {...{ w, s, change, fork }} show={() => show(true)} />
          <div className="lvBox">
            <h2>
              <Users /> Mon entourage
            </h2>
            <p>
              Compétences · {st.skills}/100{" "}
              {st.debt > 0 && " · Dette de " + st.debt + " pièces"}
            </p>
            {young && (
              <p>
                Majorité à {rule(w, p).adult} ans.{" "}
                {title
                  ? "La régence assure les affaires de la maison."
                  : "Les responsabilités adultes attendront."}
              </p>
            )}
            {!relatives.length && (
              <p>Rencontrez quelqu’un pour tisser vos premiers liens.</p>
            )}
            {relatives.map((id) => {
              const k = s.lives.find((x) => x.who === id);
              if (!k) return null;
              const bond = st.ties.get(id) ?? 0;
              return (
                <div key={id} className="lvPerson">
                  <div>
                    <b>{k.name}</b>
                    <small>
                      {p.parents.includes(id)
                        ? "Parent"
                        : p.partner === id
                          ? "Conjoint"
                          : k.parents.includes(p.who)
                            ? k.adopted
                              ? "Enfant adopté"
                              : "Enfant"
                            : st.wards.has(id)
                              ? "Protégé"
                              : "Relation"}{" "}
                      · {living(k) ? age(w, k) + " ans" : "Décès"} ·{" "}
                      {k.education || "Sans formation"}
                    </small>
                  </div>
                  <strong>
                    {bond > 0 ? "+" : ""}
                    {bond || "—"}
                  </strong>
                </div>
              );
            })}
          </div>
          {!dead && !finished && <Epilogue {...{ w, s, change, author }} />}
        </div>
      </div>
    </div>
  );
}
export function Incarnation(props: View) {
  const { book, busy, open } = props;
  const paths = book.worlds.filter((v) => v.play),
    [path, set] = useState(""),
    [origins, pick] = useState(false);
  const w = paths.find((v) => v.path === path) ?? paths[0];
  return (
    <div className="lvSpace">
      <fieldset className="lvShell" disabled={busy}>
        <div className="lvBar">
          <span>
            <Compass /> Incarnation
          </span>
          {w && (
            <div className="lvRow">
              {paths.length > 1 && (
                <select
                  aria-label="Parcours"
                  value={w.path}
                  onChange={(e) => set(e.target.value)}
                >
                  {paths.map((v) => (
                    <option value={v.path} key={v.path}>
                      {book.tracks.find((t) => t.id === v.path)?.name}
                    </option>
                  ))}
                </select>
              )}
              <button onClick={() => pick(!origins)}>
                {origins ? "Reprendre ma vie" : "Autre départ"}
              </button>
            </div>
          )}
        </div>
        {w && !origins ? (
          <Dashboard key={w.path} w={w} {...props} />
        ) : (
          <Origins {...{ book, open }} />
        )}
      </fieldset>
    </div>
  );
}
