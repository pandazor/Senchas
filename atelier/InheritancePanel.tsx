import { FeudBoard } from "./FeudBoard";
import { useMemo, useState } from "react";
import { GitFork, Users, BookOpen, ScrollText, ArrowRight } from "lucide-react";
import type { Desk } from "./WorldForms";
import { Combo, NumberBox } from "./ui";
import { Tick } from "./Time";
import { type World, type Incident } from "./worldModel";
import {
  personName,
  snapshot,
  elapsedYears,
  citizen,
  childrenOf,
  type State,
} from "./society";
import {
  descendants,
  eligible,
  reunion,
  traces,
  surviving,
  statistics,
  relatedEvents,
  inheritanceChain,
} from "./inheritance";
import { makeSaga } from "./historyBook";
import type { Mark } from "./scarMemory";
import type { Scar } from "./scarModel";
import "./inheritance.css";

const panes = [
  "Conséquences",
  "Familles",
  "Courants politiques",
  "Comparer les récits",
  "Affaires et réconciliations",
] as const;
const ink = ["#e6ba76", "#67c8b7", "#90a7ed", "#e08e77", "#c291cd"];
const fmt = (n: number) => n.toLocaleString("fr-FR");
const signed = (n: number) => (n > 0 ? "+" : "") + n;
function throughYear(w: World, year: number) {
  let start = 0,
    end = w.tick;
  while (start < end) {
    const mid = Math.floor((start + end) / 2);
    if (elapsedYears(w, mid) < year) start = mid + 1;
    else end = mid;
  }
  return start;
}
function cast(t: Scar, id: string) {
  return (
    !id ||
    t.who === id ||
    t.from === id ||
    t.parties?.some((f) => f.members.includes(id))
  );
}
export function ProposalScars({ rows }: { rows: Scar[] }) {
  return (
    <div className="ohFocus">
      <strong>Conséquences soumises à votre décision</strong>
      {rows.map((t, i) => (
        <p key={i}>
          {t.account} {t.conviction}
        </p>
      ))}
      <small>Refuser annule la proposition et toutes ses conséquences.</small>
    </div>
  );
}
function Branches({
  s,
  w,
  id,
  choose,
}: {
  s: State;
  w: World;
  id: string;
  choose: (id: string) => void;
}) {
  const p = citizen(s, id);
  if (!p) return null;
  const card = (k: string) => {
    const x = citizen(s, k);
    if (!x) return null;
    return (
      <button key={k} aria-pressed={k === id} onClick={() => choose(k)}>
        <strong>{x.name}</strong>
        <small>
          {x.adopted ? "Adoption · " : ""}
          {x.born === undefined
            ? "Présent au départ"
            : "An " + (elapsedYears(w, x.born) + 1)}
          {x.died !== undefined
            ? " – † " + (elapsedYears(w, x.died) + 1)
            : s.absent?.has(k)
              ? " · absent"
              : " · en vie"}
        </small>
      </button>
    );
  };
  const children = childrenOf(s, id);
  return (
    <div className="ancestry ohRow">
      <small>Parents</small>
      <div>
        {p.parents.length ? p.parents.map(card) : "Ascendance inconnue"}
      </div>
      <i />
      <small>{p.partner ? "Union" : "Personnage"}</small>
      <div>
        {card(id)}
        {p.partner && (
          <>
            <span>◇</span>
            {card(p.partner)}
          </>
        )}
      </div>
      <i />
      <small>Enfants · {children.length}</small>
      <div>
        {children.length
          ? children.map((c) => card(c.who))
          : "Aucune descendance connue à cette date"}
      </div>
    </div>
  );
}
function Movements({ t, name }: { t: Scar; name: (id: string) => string }) {
  if (!t.parties) return null;
  return (
    <>
      <div className="powerSplit">
        {t.parties.map((p, i) => (
          <span
            key={p.name}
            style={{ width: p.power + "%", background: ink[i] }}
          />
        ))}
      </div>
      {t.parties.map((p, i) => (
        <details key={p.name}>
          <summary>
            <span style={{ color: ink[i] }}>● </span>
            {p.name} · {p.power} % {p.leader && " · " + name(p.leader)}
          </summary>
          <p>{p.members.map(name).join(", ") || "Aucun membre nommé."}</p>
          {p.sponsor && <small>Financement · {name(p.sponsor)}</small>}
          {p.infiltrator && (
            <small>
              Infiltration · {name(p.infiltrator)} · réservé à l’auteur
            </small>
          )}
        </details>
      ))}
    </>
  );
}
function Evidence({
  rows,
  root,
  name,
}: {
  rows: Mark[];
  root: Incident;
  name: (id: string) => string;
}) {
  const x = root.history!;
  const section = (title: string, lines: (string | undefined)[]) => {
    const texts = [...new Set(lines.filter(Boolean))];
    return (
      <article className="ohRow" key={title}>
        <span className="eyebrow">{title}</span>
        {texts.length ? (
          texts.map((text) => <p key={text}>{text}</p>)
        ) : (
          <small>Aucun récit conservé à cette date.</small>
        )}
      </article>
    );
  };
  return (
    <div className="ohGrid">
      {section("Vérité de l’auteur", [
        root.what,
        x.hidden && "Motif caché · " + x.hidden,
      ])}
      {section("Version officielle", [
        x.versionA && name(x.pair[0]) + " · " + x.versionA,
        x.versionB && name(x.pair[1]) + " · " + x.versionB,
        ...rows
          .filter((m) => m.t.kind === "Institution")
          .map((m) => m.t.account),
      ])}
      {section(
        "Témoignages",
        rows.map(({ t }) =>
          t.voice && t.who && t.kind === "Destin"
            ? name(t.who) + " · " + t.voice
            : undefined,
        ),
      )}
      {section(
        "Mémoire familiale",
        rows.map(({ t }) => t.family),
      )}
      {section(
        "Légende",
        rows.map(({ t }) => t.legend),
      )}
      {section(
        "Archives et contestations",
        rows
          .filter(({ t }) => t.kind === "Archives" || t.choice === "Contester")
          .map(({ t }) => "An " + (t.year + 1) + " · " + t.account),
      )}
    </div>
  );
}
function Review({
  mark,
  name,
  select,
  jump,
  on,
  showParties,
}: {
  mark: Mark;
  name: (k: string) => string;
  select: (k: string) => void;
  jump: (e: Incident) => void;
  on: boolean;
  showParties: boolean;
}) {
  const { e, t } = mark;
  return (
    <article className="ohRow">
      <div className="row wrap">
        <span className="eyebrow fill">
          {t.kind} · {name(t.house)}
          {on ? " · actif" : ""}
        </span>
        <small>
          {t.role}
          {!!t.generation && "Relève " + t.generation}
        </small>
      </div>
      <h3>{t.title}</h3>
      <p>{t.account}</p>
      {t.conviction && <blockquote>« {t.conviction} »</blockquote>}
      <small>
        {[
          t.honor && "Honneur " + signed(t.honor),
          t.ambition && "Ambition " + signed(t.ambition),
          t.loyalty && "Loyauté " + signed(t.loyalty),
          t.wealth && "Patrimoine " + signed(t.wealth),
          t.until && "Échéance en l’an " + (t.until + 1),
        ]
          .filter(Boolean)
          .join(" · ")}
      </small>
      {showParties && <Movements t={t} name={name} />}
      <div className="row wrap">
        {t.who && (
          <button onClick={() => select(t.who!)}>
            <GitFork />
            {name(t.who)}
          </button>
        )}
        {t.from && (
          <button onClick={() => select(t.from!)}>
            Transmis par {name(t.from)}
          </button>
        )}
        <button className="subtle" onClick={() => jump(e)}>
          Voir les causes <ArrowRight />
        </button>
      </div>
    </article>
  );
}
export function Inheritance({
  desk: { w, book, change },
  locked,
  open,
  jump,
  initial,
}: {
  desk: Desk;
  locked: boolean;
  open: (id: string) => void;
  jump: (e: Incident) => void;
  initial: string;
}) {
  const [pane, show] = useState<(typeof panes)[number]>(
      w.era?.feuds && !initial ? "Affaires et réconciliations" : "Conséquences",
    ),
    [root, pick] = useState(initial),
    [person, choose] = useState(""),
    [enemy, compare] = useState(""),
    [group, focus] = useState(""),
    [active, only] = useState(false),
    [follow, expand] = useState(true),
    [limit, more] = useState(15),
    [note, set] = useState(""),
    [cursor, move] = useState(0),
    [guests, invite] = useState<string[]>();
  const now = elapsedYears(w, Math.max(0, w.tick - 1)) + 1,
    year = cursor || now;
  const tick = cursor ? throughYear(w, cursor) : w.tick;
  const scene = useMemo(() => {
    const s = snapshot(w, tick),
      marks = traces(w, tick),
      current = surviving(w, s);
    const wars = new Map(
      w.log
        .filter(
          (e) =>
            e.tick < tick &&
            e.history?.stage === "Guerre" &&
            e.result === "Réussite" &&
            e.kind !== "Auteur",
        )
        .map((e) => [e.id, e]),
    );
    return { s, marks, current, wars, stats: statistics(w, s, marks) };
  }, [w, tick]);
  const { s, marks, current, wars, stats } = scene;
  const name = (key: string) => personName(s, key, book);
  const families = pane === "Familles",
    politics = pane === "Courants politiques";
  const war =
    wars.get(root) ??
    (pane === "Comparer les récits" ? wars.values().next().value : undefined);
  const scope = marks.filter(
    ({ t }) =>
      (!group || [t.house, t.other, t.kin].includes(group)) &&
      (!war || t.root === war.id),
  );
  const subject =
    citizen(s, person)?.who ||
    (families
      ? scope.find((m) => m.t.who && childrenOf(s, m.t.who).length)?.t.who ||
        scope.find((m) => m.t.who)?.t.who ||
        s.lives[0]?.who
      : "");
  const clan = subject ? descendants(s, subject) : new Set<string>();
  const family = scope.filter(
    ({ t }) => cast(t, subject || "") || (follow && t.who && clan.has(t.who)),
  );
  const counterpart =
    enemy && citizen(s, enemy) ? scope.filter((m) => cast(m.t, enemy)) : [];
  const common = new Set(counterpart.map((m) => m.t.root));
  const visibleFamily = new Set(family);
  const shown = scope.filter(
    (m) =>
      (!active || current(m)) &&
      (!politics || m.t.parties) &&
      (!families || (visibleFamily.has(m) && (!enemy || common.has(m.t.root)))),
  );
  const chain = inheritanceChain(w, shown, tick);
  const events = relatedEvents(w, shown, tick, chain);
  const all = s.lives.map((p) => [p.who, p.name] as [string, string]);
  const shared = new Set(family.map((m) => m.t.root));
  const kin = new Set(family.map((m) => m.t.kin).filter(Boolean));
  const witnesses = scope.filter((m) => shared.has(m.t.root));
  const heirs = new Set(
    witnesses.filter((m) => m.t.kin && kin.has(m.t.kin)).map((m) => m.t.who),
  );
  const others = new Set(witnesses.map((m) => m.t.who));
  const priority = (k: string) =>
    k === enemy
      ? 5
      : clan.has(k)
        ? 4
        : heirs.has(k)
          ? 3
          : others.has(k)
            ? 2
            : 0;
  const affiliation = (k: string) =>
    clan.has(k)
      ? "lignée"
      : heirs.has(k)
        ? "héritage commun"
        : others.has(k)
          ? "même conflit"
          : "autre invité";
  const actors = all
    .filter(([k]) => eligible(book, s, k))
    .sort(([a], [b]) => priority(b) - priority(a));
  const present = (
    guests ??
    actors
      .filter(([k]) => priority(k) > 0)
      .slice(0, 4)
      .map(([k]) => k)
  ).filter((k) => actors.some(([id]) => id === k));
  const chooseFamily = (k: string) => {
    choose(k);
    show("Familles");
    invite(undefined);
    compare("");
    only(false);
    more(15);
  };
  const edition = () => {
    change((d, b) => {
      const n = makeSaga(
        b,
        d,
        "Les cicatrices · " +
          (families && subject
            ? name(subject)
            : war?.history?.motive || "An " + year),
        events,
        chain,
      );
      set(fmt(n) + " scènes publiques ajoutées au manuscrit.");
    });
  };
  const meeting = () => {
    change((d, b) => {
      const id = reunion(b, d, present, "Héritiers · " + name(subject!));
      if (id) open(id);
    });
  };
  return (
    <div className="inheritance storyStack">
      <div className="ohFoundation">
        <span className="eyebrow">
          Observatoire des héritages · an {fmt(year)}
        </span>
        <h3>
          {w.source === "dur"
            ? w.era?.feuds
              ? "Les vendettas de Dûr"
              : "Les cicatrices de Dûr"
            : "Les héritages de guerre"}
        </h3>
        <p>
          Suivez une décision depuis le premier témoin jusqu’à ses descendants.
          Les chiffres couvrent toute la période choisie.
        </p>
        <div className="scarNumbers">
          {Object.entries(stats)
            .slice(0, 6)
            .map(([label, n]) => (
              <span key={label}>
                <strong>{fmt(n)}</strong>
                {label === "générations"
                  ? "relais au maximum"
                  : label === "familles"
                    ? "lignées touchées"
                    : label}
              </span>
            ))}
        </div>
      </div>
      <div className="ohGrid">
        <Combo
          label="Guerre d’origine"
          blank={
            pane === "Comparer les récits"
              ? "Premier conflit"
              : "Toutes les guerres"
          }
          value={war?.id ?? ""}
          options={[...wars].map(([id, e]) => [
            id,
            "An " +
              (e.history!.year + 1) +
              " · " +
              name(e.actor) +
              " / " +
              name(e.target),
          ])}
          set={(v) => {
            pick(v);
            focus("");
            invite(undefined);
            more(15);
          }}
        />
        <Combo
          label="Famille ou faction"
          blank="Toutes les organisations"
          value={group}
          options={s.houses.map((h) => [h.id, h.name])}
          set={(v) => {
            focus(v);
            invite(undefined);
            more(15);
          }}
        />
      </div>
      <div className="scarDate">
        <NumberBox
          label="Jusqu’à l’an"
          value={year}
          min={1}
          max={now}
          set={(v) => {
            compare("");
            move(v === now ? 0 : v);
            more(15);
            invite(undefined);
            focus("");
            pick("");
          }}
        />
        <input
          aria-label="Parcourir les années"
          type="range"
          min={1}
          max={now}
          value={year}
          onChange={(e) => {
            compare("");
            move(+e.target.value === now ? 0 : +e.target.value);
            focus("");
            pick("");
            invite(undefined);
            more(15);
          }}
        />
        <button
          onClick={() => {
            move(0);
            invite(undefined);
          }}
        >
          Aujourd’hui
        </button>
      </div>
      <div className="row wrap">
        {panes.map((v) => (
          <button
            key={v}
            aria-pressed={v === pane}
            onClick={() => {
              show(v);
              more(15);
              only(false);
              set("");
            }}
          >
            {v}
          </button>
        ))}
      </div>
      {!marks.length && pane !== "Affaires et réconciliations" && (
        <p>
          Les premiers témoignages apparaîtront après un conflit validé. Un
          accord pacifique peut aussi éviter la guerre.
        </p>
      )}
      {pane === "Affaires et réconciliations" ? (
        <FeudBoard
          key={w.path}
          desk={{ w, book, change }}
          open={open}
          jump={jump}
          tick={tick}
          state={s}
          locked={locked || tick !== w.tick}
          root={war?.id ?? ""}
          group={group}
        />
      ) : pane === "Comparer les récits" ? (
        war && <Evidence root={war} rows={scope} name={name} />
      ) : (
        <>
          {families && subject && (
            <>
              <div className="ohGrid">
                <Combo
                  label="Personnage"
                  options={all}
                  set={chooseFamily}
                  value={subject}
                />
                <Combo
                  label="Conflits en commun avec"
                  blank="Aucune comparaison"
                  options={all.filter(([k]) => k !== subject)}
                  value={enemy}
                  set={(v) => {
                    compare(v);
                    expand(false);
                    invite(undefined);
                  }}
                />
              </div>
              <Branches s={s} w={w} id={subject} choose={chooseFamily} />
              <Tick
                label={"Suivre les descendants · " + (clan.size - 1)}
                value={follow}
                set={expand}
              />
              {enemy && (
                <div className="ohFocus">
                  <strong>Pourquoi cette rivalité ?</strong>
                  {family.some((m) => common.has(m.t.root)) ? (
                    <p>
                      {name(subject)} et {name(enemy)} ont des récits liés à un
                      même conflit. Les décisions ci-dessous permettent de
                      distinguer rivalité, solidarité et réconciliation.
                    </p>
                  ) : (
                    <p>
                      Aucun conflit partagé documenté. La parenté seule ne
                      prouve aucune hostilité.
                    </p>
                  )}
                  {counterpart
                    .filter((m) => shared.has(m.t.root))
                    .slice(-3)
                    .map(({ e, t }, i) => (
                      <p key={e.id + i}>
                        An {t.year + 1} · {t.account} {t.conviction}
                      </p>
                    ))}
                </div>
              )}
              <div className="ohRow storyStack">
                <div className="row wrap">
                  <strong className="fill">
                    Table ronde · {present.length} places choisies
                  </strong>
                  <button
                    disabled={locked || present.length < 2 || tick !== w.tick}
                    onClick={meeting}
                  >
                    <Users />
                    Réunir les héritiers
                  </button>
                </div>
                <small>
                  {tick !== w.tick
                    ? "Revenez à aujourd’hui pour les réunir. "
                    : ""}
                  Deux à six personnes en vie. Les suggestions privilégient la
                  lignée, puis les témoins et héritiers du même conflit.
                  L’invitation crée les fiches manquantes dans le livre.
                </small>
                <details>
                  <summary>
                    Invitations ·{" "}
                    {present.map(name).join(", ") || "Choisir les invités"}
                  </summary>
                  <div className="ohScroll">
                    {actors.map(([id, n]) => (
                      <label className="check" key={id}>
                        <input
                          type="checkbox"
                          checked={present.includes(id)}
                          disabled={
                            !present.includes(id) && present.length >= 6
                          }
                          onChange={(e) =>
                            invite(
                              e.target.checked
                                ? [...present, id]
                                : present.filter((k) => k !== id),
                            )
                          }
                        />
                        {n}
                        {" · " + affiliation(id)}
                      </label>
                    ))}
                  </div>
                </details>
              </div>
            </>
          )}
          <div className="row wrap">
            <h3 className="fill">
              <ScrollText /> {fmt(shown.length)} conséquences
            </h3>
            <Tick label="Encore actives" value={active} set={only} />
          </div>
          {!!events.length && (
            <div className="row wrap">
              <button disabled={locked} onClick={edition}>
                <BookOpen />
                Créer un tome de ces événements
              </button>
              <small>
                {events.length} faits publics avec leurs sources · confidences
                exclues
              </small>
            </div>
          )}
          {note && <p role="status">{note}</p>}
          {!shown.length && !!marks.length && (
            <small>Aucune conséquence avec ces filtres.</small>
          )}
          <div className="scarRail">
            {shown.slice(0, limit).map((mark, i) => (
              <div key={mark.e.id + i} className="scarNode">
                <small>An {fmt(mark.t.year + 1)}</small>
                <Review
                  mark={mark}
                  name={name}
                  on={current(mark)}
                  showParties={politics}
                  select={chooseFamily}
                  jump={jump}
                />
              </div>
            ))}
          </div>
          {limit < shown.length && (
            <button onClick={() => more(limit + 25)}>
              Voir la suite · {shown.length - limit}
            </button>
          )}
        </>
      )}
    </div>
  );
}
