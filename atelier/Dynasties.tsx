import { CourtRoom } from "./CourtRoom";
import { onCourt, slate } from "./court";
import { Drama } from "lucide-react";
import { useState, useMemo } from "react";
import {
  Crown,
  GitFork,
  Scale,
  BookOpen,
  Handshake,
  Landmark,
} from "lucide-react";
import type { Desk } from "./WorldForms";
import {
  snapshot,
  type State,
  age,
  citizen,
  childrenOf,
  personName,
  elapsedYears,
  living,
  roster,
  valid,
} from "./society";
import { dayAt, slots, type Incident, type World } from "./worldModel";
import type { House } from "./societyModel";
import {
  type Order,
  type Law,
  type Claim,
  type Deed,
  forms,
  laws,
  origins,
  ties,
  homes,
  pact,
} from "./dynastyModel";
import {
  ledger,
  origin,
  rank,
  policy,
  dynastic,
  free,
  entitled,
} from "./lineage";
import { enable, request, settlements, contract, reconsider } from "./dynasty";
import { Modal } from "./ui";
import { worldTrack } from "./world";
import type { Book } from "./model";
import "./dynasties.css";

const label = (s: State, id?: string) => (id ? personName(s, id) : "—");
const names = (s: State, ids: string[]) =>
  ids.map((id) => label(s, id)).join(" et ") || "Non documenté";
function Select<T extends string>({
  text,
  value,
  list,
  update,
}: {
  text: string;
  value: T;
  list: readonly T[];
  update: (x: T) => void;
}) {
  return (
    <label>
      {text}
      <select value={value} onChange={(e) => update(e.target.value as T)}>
        {list.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
}
type Context = { s: State; h: House; w: World };
function People({
  s,
  text,
  value,
  list,
  update,
  empty,
}: {
  s: State;
  text: string;
  value: string;
  list: string[];
  update: (x: string) => void;
  empty?: string;
}) {
  return (
    <label>
      {text}
      <select value={value} onChange={(e) => update(e.target.value)}>
        {empty && <option value="">{empty}</option>}
        {list.map((id) => (
          <option key={id} value={id}>
            {label(s, id)}
          </option>
        ))}
      </select>
    </label>
  );
}
function Tree({ s, h, w, start }: { start?: string } & Context) {
  const [chosen, set] = useState(start || h.leader || ""),
    [filter, show] = useState("Tous les liens"),
    [extra, expand] = useState(false);
  const v = ledger(s);
  const group = h.members.map((m) => m.who).filter((id) => citizen(s, id));
  const p = citizen(s, chosen) || citizen(s, h.leader) || citizen(s, group[0]);
  if (!p) return <p>Aucune personne connue à cette date.</p>;
  const who = p.who,
    all = filter === "Tous les liens",
    blood = filter === "Origines",
    politics = filter === "Alliances";
  const related = (id: string) =>
    all || politics || blood === origin(s, who).includes(id);
  const parents = p.parents.filter(related);
  const children = childrenOf(s, who).filter(
    (c) => all || politics || blood === origin(s, c.who).includes(who),
  );
  const houses = (id: string) =>
    s.houses.filter((g) => g.members.some((m) => m.who === id));
  const render = (id: string, relation: string, active = false) => {
    const person = citizen(s, id);
    if (!person) return null;
    const groups = houses(id);
    return (
      <button
        key={relation + id}
        className={"dynNode" + (active ? " chosen" : "")}
        onClick={() => {
          set(id);
          expand(false);
        }}
      >
        <small>{relation}</small>
        <strong>
          {groups.some((g) => g.leader === id) && <Crown size={15} />}{" "}
          {person.name}
        </strong>
        <span>
          {living(person)
            ? age(w, person, s.tick) + " ans"
            : "† " + age(w, person, s.tick) + " ans"}
        </span>
        {groups.length > 0 && <em>{groups.map((g) => g.name).join(" · ")}</em>}
      </button>
    );
  };
  const education = [
    ...new Set(
      [
        v.wards.get(who),
        ...p.parents.filter((x) => !origin(s, who).includes(x)),
      ].filter((x): x is string => !!x),
    ),
  ];
  return (
    <>
      <div className="dynGrid">
        <People
          text="Personne au centre"
          s={s}
          list={Array.from(new Set([who, ...group]))}
          value={who}
          update={(id) => {
            set(id);
            expand(false);
          }}
        />
        <Select
          text="Liens affichés"
          value={filter}
          list={[
            "Tous les liens",
            "Origines",
            "Adoption et tutelle",
            "Alliances",
          ]}
          update={show}
        />
      </div>
      <div className="dynTree" aria-label="Arbre généalogique">
        <div className="dynRow">
          {parents.map((id) =>
            render(
              id,
              origin(s, who).includes(id)
                ? "Parent d’origine"
                : "Parent adoptif",
            ),
          )}
          {(all || filter === "Adoption et tutelle") &&
            v.wards.has(who) &&
            render(v.wards.get(who)!, "Tutelle")}
          {!parents.length && !v.wards.has(who) && (
            <small>Ascendance non renseignée dans cette vue</small>
          )}
        </div>
        <i />
        <div className="dynRow">
          {render(who, "Personne suivie", true)}
          {(all || politics) && p.partner && (
            <>
              <span className="dynJoin">Union</span>
              {render(p.partner, "Conjoint")}
            </>
          )}
        </div>
        <i />
        <div className="dynRow">
          {children
            .slice(0, extra ? undefined : 4)
            .map((c) =>
              render(
                c.who,
                origin(s, c.who).includes(who) ? "Descendance" : "Adoption",
              ),
            )}
          {(all || filter === "Adoption et tutelle") &&
            [...v.wards]
              .filter(([, id]) => id === who)
              .map(([id]) => render(id, "Pupille"))}
          {!children.length && <small>Aucun descendant dans cette vue</small>}
        </div>
        {children.length > 4 && (
          <button onClick={() => expand(!extra)}>
            {extra
              ? "Replier"
              : "Afficher les " + children.length + " descendants"}
          </button>
        )}
      </div>
      <div className="dynFacts">
        <article>
          <small>
            Origines{" "}
            {v.sealed.has(who) ? "· sous scellés, auteur uniquement" : ""}
          </small>
          <b>{names(s, origin(s, who))}</b>
        </article>
        <article>
          <small>Éducation et tutelle</small>
          <b>
            {[p.education, ...education.map((id) => label(s, id))]
              .filter(Boolean)
              .join(" · ") || "Non documenté"}
          </b>
        </article>
        <article>
          <small>Patrimoine personnel</small>
          <b>{p.wealth.toLocaleString("fr")} unités</b>
        </article>
      </div>
      <div className="dynRelations">
        {houses(who).map((g) => (
          <div key={g.id}>
            <b>{g.name}</b> ·{" "}
            {g.leader === who
              ? "Direction"
              : !g.enabled
                ? "Maison éteinte"
                : !entitled(s, g, who)
                  ? "Droits suspendus ou exclus"
                  : living(p)
                    ? "Membre"
                    : "Ancien membre"}
          </div>
        ))}
        {v.adoptions
          .get(who)
          ?.filter((a) => a.form)
          .map((d) => (
            <small key={d.home + d.kind}>
              {d.form} · {label(s, d.home)} ·{" "}
              {d.excluded?.length
                ? "Droits exclus chez " + names(s, d.excluded)
                : "Sans exclusion supplémentaire"}
            </small>
          ))}
        {politics &&
          s.links
            .filter((l) =>
              houses(who).some((g) => [l.from, l.to].includes(g.id)),
            )
            .map((l, i) => (
              <div key={i}>
                {l.hidden ? "Confidentiel · " : ""}
                {label(s, l.from)} → {label(s, l.to)} · {l.kind}
              </div>
            ))}
      </div>
    </>
  );
}
const axes = {
  legitimacy: "Légitimité",
  support: "Soutien familial",
  army: "Armée",
  money: "Fortune",
  ambition: "Ambition",
  popularity: "Popularité",
} as const;
function Claims({
  s,
  rows,
  winner,
}: {
  s: State;
  rows: Claim[];
  winner?: string;
}) {
  const [expand, more] = useState(false);
  return (
    <>
      <div className="dynClaims">
        {rows.map((c, i) =>
          expand || i < 4 || c.id === winner ? (
            <article key={c.id}>
              <small>
                {i === 0 ? "Priorité légale" : "Rang " + (i + 1)}
                {c.minor ? " · mineur" : ""}
              </small>
              <h4>
                {c.id === winner && (
                  <Crown aria-label="Titulaire retenu" size={16} />
                )}{" "}
                {label(s, c.id)}
              </h4>
              <p>{c.reason}</p>
              {Object.entries(axes).map(([key, title]) => {
                const n = c[key as keyof typeof axes];
                return (
                  <div className="dynGauge" key={key}>
                    <span>{title}</span>
                    <meter aria-label={title} min="0" max="100" value={n} />
                    <b>{n}</b>
                  </div>
                );
              })}
              {c.backer && <small>Appui · {label(s, c.backer)}</small>}
            </article>
          ) : null,
        )}
      </div>
      {rows.length > 4 && (
        <button onClick={() => more(!expand)}>
          {expand ? "Replier" : "Voir les " + rows.length + " prétendants"}
        </button>
      )}
      {!rows.length && <p>Aucun ayant droit disponible à cette date.</p>}
    </>
  );
}
function Details({ s, d }: { s: State; d: Deed }) {
  return (
    <div className="dynRelations">
      {d.keeper && <div>Archives et engagements · {label(s, d.keeper)}</div>}
      {d.office && (
        <div>
          {d.choice === "Codirection" ? "Codirection" : "Commandement"} ·{" "}
          {label(s, d.office)}
        </div>
      )}
      {d.rival && <div>Prétendant · {label(s, d.rival)}</div>}
      {d.kind === "Régence" && <div>Titulaire mineur · {label(s, d.to)}</div>}
      {d.shares?.map((x) => (
        <div key={x.id}>
          {label(s, x.id)} · {x.amount} unités
        </div>
      ))}
      {d.pact && (
        <div>
          {d.pact.alliance} · dot de {d.pact.dot} · {d.pact.home} ·{" "}
          {d.pact.titles
            ? "titres transmissibles"
            : "sans transmission des titres"}{" "}
          · {d.pact.divorce}
        </div>
      )}
      {d.law && (
        <div>
          {d.law.system} · droits d’origine {d.law.origin.toLowerCase()} ·
          testament {label(s, d.law.will)}
        </div>
      )}
      {d.form && (
        <div>
          Adoption · {d.form}{" "}
          {d.excluded?.length
            ? "· droits exclus chez " + names(s, d.excluded)
            : ""}
        </div>
      )}
      {d.choice && (
        <div>
          {d.choice} · {label(s, d.who)}
          {d.rival ? " face à " + label(s, d.rival) : ""}
        </div>
      )}
    </div>
  );
}
type Send = (o: Order) => void;
function Laws({ s, h, w, send }: { send: Send } & Context) {
  const [l, set] = useState<Law>(() => policy(s, h));
  const patch = (p: Partial<Law>) => set({ ...l, ...p });
  const ids = roster(s, h)
    .map((m) => m.who)
    .filter((id) => free(w, s, id));
  return (
    <>
      <div className="dynGrid">
        <Select
          text="Règle de succession"
          value={l.system}
          list={laws}
          update={(system) => patch({ system })}
        />
        <Select
          text="Droits d’origine lors de l’adoption"
          value={l.origin}
          list={origins}
          update={(origin) => patch({ origin })}
        />
      </div>
      <small>
        Conservés garde les droits d’origine seuls. Perdus privilégie la maison
        d’accueil. Cumulables autorise les deux. Chaque maison peut limiter ses
        propres droits.
      </small>
      {l.system === "Personnalisé" && (
        <div className="dynGrid">
          {(["blood", "support", "merit"] as const).map((key, i) => (
            <label key={key}>
              {["Filiation", "Soutiens", "Mérite"][i]} · {l[key]}
              <input
                type="range"
                min="0"
                max="100"
                value={l[key]}
                onChange={(e) => patch({ [key]: +e.target.value })}
              />
            </label>
          ))}
        </div>
      )}
      <div className="dynGrid">
        {(
          [
            "adopt",
            "spouse",
            "branch",
            "multiple",
            "testament",
            "renounce",
          ] as const
        ).map((key, i) => (
          <label className="row" key={key}>
            <input
              type="checkbox"
              checked={l[key]}
              onChange={() => patch({ [key]: !l[key] })}
            />
            {
              [
                "Adoptés admis à la succession",
                "Conjoint admissible",
                "Branches cadettes prioritaires",
                "Cumul des directions",
                "Autoriser les testaments",
                "Autoriser la renonciation",
              ][i]
            }
          </label>
        ))}
      </div>
      <h4>Testament et répartition des charges</h4>
      <div className="dynGrid">
        {(["will", "property", "seat", "keeper"] as const).map((key, i) => (
          <People
            key={key}
            text={
              [
                "Direction par testament",
                "Patrimoine",
                "Commandement",
                "Archives et engagements",
              ][i]
            }
            s={s}
            list={ids}
            value={ids.includes(l[key]) ? l[key] : ""}
            empty="Selon la règle"
            update={(v) => patch({ [key]: v })}
          />
        ))}
      </div>
      <small>
        La direction et les biens suivent la loi si les testaments sont
        désactivés. Le commandement et la garde des archives restent des charges
        distinctes.
      </small>
      <button
        className="primary"
        onClick={() =>
          send({
            kind: "Loi",
            home: h.id,
            law: {
              ...l,
              ...Object.fromEntries(
                (["will", "property", "seat", "keeper"] as const)
                  .filter((k) => !ids.includes(l[k]))
                  .map((k) => [k, ""]),
              ),
            },
          })
        }
      >
        Soumettre la loi
      </button>
    </>
  );
}
function Contracts({ s, h, w, send }: { send: Send } & Context) {
  const [kind, pick] = useState<Order["kind"]>("Union"),
    [second, other] = useState(""),
    [first, set] = useState(""),
    [recipient, to] = useState(""),
    [form, adopt] = useState<NonNullable<Order["form"]>>("Familiale"),
    [terms, edit] = useState(() => pact.parse({}));
  const v = ledger(s);
  const groups = s.houses.filter((g) => g.enabled && !g.shield);
  const group =
    groups.find((g) => g.id === second) ??
    groups.find((g) => g.id !== h.id && g.family) ??
    h;
  const union = kind === "Union",
    adoption = kind === "Adoption",
    both = union || adoption;
  const ids = roster(s, h)
    .map((m) => m.who)
    .filter(
      (id) =>
        free(w, s, id, kind !== "Révélation") &&
        (kind !== "Révélation" || v.sealed.has(id)) &&
        (kind !== "Séparation" || citizen(s, id)?.partner) &&
        (kind !== "Union" || !citizen(s, id)?.partner),
    );
  const who = ids.includes(first) ? first : ids[0];
  const targets = roster(s, group)
    .map((m) => m.who)
    .filter(
      (id) =>
        id !== who &&
        free(w, s, id, union) &&
        (!union || !citizen(s, id)?.partner),
    );
  const target = targets.includes(recipient) ? recipient : targets[0];
  const partner = citizen(s, who || "")?.partner;
  const former = v.unions.get(who);
  const home = former?.home === h.id ? former?.other : former?.home;
  return (
    <>
      <div className="dynGrid">
        <Select
          text="Acte à préparer"
          value={kind}
          list={[
            "Union",
            "Adoption",
            "Séparation",
            "Renonciation",
            "Révélation",
            "Revendication",
          ]}
          update={(x) => {
            pick(x);
            set("");
            to("");
          }}
        />
        <People
          text={adoption ? "Parent ou tuteur" : "Personne concernée"}
          s={s}
          list={ids}
          value={who ?? ""}
          update={set}
        />
        {both && (
          <>
            <People
              text="Seconde maison"
              list={groups.map((g) => g.id)}
              s={s}
              value={group.id}
              update={other}
            />
            <People
              text={adoption ? "Personne à accueillir" : "Futur conjoint"}
              s={s}
              list={targets}
              value={target ?? ""}
              update={to}
            />
          </>
        )}
        {adoption && (
          <Select
            text="Forme d’accueil"
            list={forms}
            value={form}
            update={adopt}
          />
        )}
        {union && (
          <>
            <Select
              text="Maison des enfants"
              list={homes}
              value={terms.home}
              update={(x) => edit({ ...terms, home: x })}
            />
            <label>
              Nom transmis
              <input
                placeholder="Nom de famille facultatif"
                value={terms.name}
                onChange={(e) => edit({ ...terms, name: e.target.value })}
              />
            </label>
            <Select
              text="Traité"
              value={terms.alliance}
              list={ties}
              update={(alliance) => edit({ ...terms, alliance })}
            />
            <label>
              Dot · {h.stock.Richesse ?? 0} disponibles
              <input
                type="number"
                min="0"
                max="100"
                value={terms.dot}
                onChange={(e) =>
                  edit({
                    ...terms,
                    dot: Math.min(
                      100,
                      Math.max(0, Math.floor(+e.target.value)),
                    ),
                  })
                }
              />
            </label>
            <Select
              text="En cas de séparation"
              list={[
                "Libérer les maisons",
                "Maintenir le traité",
                "Restituer la dot",
              ]}
              value={terms.divorce}
              update={(divorce) => edit({ ...terms, divorce })}
            />
            <label className="row">
              <input
                type="checkbox"
                checked={terms.titles}
                onChange={() => edit({ ...terms, titles: !terms.titles })}
              />
              Transmettre les titres
            </label>
          </>
        )}
      </div>
      {union && (
        <small>
          Chaque conjoint doit accepter. Les unions entre apparentés sont
          exclues. Une dot est prélevée à la signature, dans les limites des
          deux trésoreries.
        </small>
      )}
      {adoption && (
        <small>
          {form === "Tutelle"
            ? "Garde sans filiation."
            : form === "Honorifique"
              ? "Appartenance sans droit automatique."
              : "Le parent doit être majeur et plus âgé. Les origines sont conservées dans le dossier d’auteur."}
        </small>
      )}
      {kind === "Séparation" && partner && (
        <p>Conjoint · {label(s, partner)}</p>
      )}
      {kind === "Revendication" && (
        <small>
          Le prétendant doit avoir hérité d’une revendication toujours ouverte.
        </small>
      )}
      {(!who || (both && !target)) && (
        <small>
          Aucun candidat disponible pour cet acte dans cette sélection.
        </small>
      )}
      <button
        className="primary"
        disabled={!who || (both && !target)}
        onClick={() =>
          send({
            home: h.id,
            kind,
            who,
            ...(both ? { other: group.id, to: target } : {}),
            ...(union ? { pact: terms } : {}),
            ...(adoption ? { form } : {}),
            ...(kind === "Séparation" ? { other: home, to: partner } : {}),
          })
        }
      >
        Soumettre l’acte
      </button>
    </>
  );
}
function ClaimsPanel({
  s,
  h,
  w,
  split,
}: { split?: (t: number) => void } & Context) {
  const [chosen, set] = useState(""),
    v = ledger(s);
  const list = w.log
    .filter(
      (e) =>
        valid(e) &&
        e.tick < s.tick &&
        e.dyn?.home === h.id &&
        e.dyn?.claims?.length,
    )
    .reverse();
  const record =
    list.find((e) => e.id === chosen) ??
    (chosen === "now" ? undefined : list[0]);
  const office = v.offices.get(h.id),
    dispute = v.disputes.get(h.id),
    claim = v.pretenders.get(h.id);
  const rows =
    record?.dyn?.claims ??
    rank(w, s, h, h.leader || v.vacancies.get(h.id) || "");
  const principal = record?.dyn?.former;
  const estate =
    principal &&
    w.log.find(
      (e) =>
        valid(e) &&
        e.tick < record!.tick &&
        e.dyn?.kind === "Patrimoine" &&
        e.dyn.who === principal,
    );
  return (
    <>
      <h3>Qui aurait dû hériter ?</h3>
      <label>
        Comparer à la date de la décision
        <select
          value={record?.id || "now"}
          onChange={(e) => set(e.target.value)}
        >
          <option value="now">
            Si la direction devenait vacante aujourd’hui
          </option>
          {list.map((e) => (
            <option key={e.id} value={e.id}>
              An {elapsedYears(w, e.tick) + 1} · {e.dyn!.kind} · {e.what}
            </option>
          ))}
        </select>
      </label>
      {record && (
        <>
          <small>
            Les scores ont été conservés à l’ouverture du dossier. La couronne
            indique le titulaire retenu.
          </small>
          <p>
            {record.why} · {record.what}
          </p>
          <Details s={s} d={record.dyn!} />
          {estate && (
            <details>
              <summary>Patrimoine de {label(s, principal)}</summary>
              <Details s={s} d={estate.dyn!} />
            </details>
          )}
          {split && (
            <button onClick={() => split(record.tick)}>
              <GitFork /> Créer une variante avant cette décision
            </button>
          )}
        </>
      )}
      {!record && office && <Details s={s} d={office} />}
      {!record && dispute && <p>Contestation en cours · {dispute.why}</p>}
      {!record && claim && (
        <p>
          Revendication transmise ou en suspens · {label(s, claim.dyn?.rival)}
        </p>
      )}
      <Claims rows={rows} s={s} winner={record?.affair?.successor} />
    </>
  );
}
const pages = [
  "Arbre",
  "Successions",
  "Lois de la maison",
  "Pactes et adoption",
  "Chronique",
  "Salle des prétendants",
] as const;
const icons = [GitFork, Crown, Scale, Handshake, BookOpen, Drama];
export function Dynasties({
  open,
  desk,
  locked,
  split,
}: {
  open: (id: string) => void;
  desk: Desk;
  locked: boolean;
  split: (t: number) => void;
}) {
  const { w, change, book } = desk;
  const [focus, center] = useState<string>(),
    [at, move] = useState<number>(),
    [chosen, select] = useState(""),
    [page, go] = useState<string>(
      onCourt(w) ? "Salle des prétendants" : "Arbre",
    ),
    [notice, tell] = useState("");
  const tick = Math.min(at ?? w.tick, w.tick);
  const s = useMemo(() => snapshot(w, tick), [w, tick]);
  const groups = s.houses
    .filter((g) => g.since <= tick)
    .sort((a, b) => Number(dynastic(s, b)) - Number(dynastic(s, a)));
  const h =
    groups.find((g) => g.id === chosen) ??
    groups.find(
      (g) =>
        g.id ===
        (onCourt(w) && !w.dynasty?.opening.some((a) => a.kind === "Union")
          ? "maison-silas"
          : "maison-du-phare"),
    ) ??
    groups[0];
  const send: Send = (o) => {
    if (!contract(book, w, s, o)) {
      tell(
        "Acte impossible. Vérifiez la parenté, l’âge, les protections, les droits et les ressources des deux maisons.",
      );
      return;
    }
    change((d, b) => {
      request(b, d, o);
    });
    tell("Proposition à examiner en haut de la simulation.");
  };
  const v = ledger(s),
    ended = w.tick >= slots(w);
  if (!w.dynasty)
    return (
      <article className="dynHouse wBox">
        <header>
          <Crown />
          <h3>Ouvrir les dynasties</h3>
        </header>
        <p>
          Les prochains mariages, adoptions et successions suivront les lois des
          maisons. L’histoire déjà écrite reste en place. Sillage gardera une
          copie avant le passage au format 17.
        </p>
        {!w.society.generations && (
          <p>Activez d’abord la simulation des générations dans Générations.</p>
        )}
        {ended && (
          <p>Le calendrier sera prolongé d’un an pour permettre la reprise.</p>
        )}
        <button
          className="primary"
          disabled={locked || !w.society.generations}
          onClick={() =>
            change((d, b) => {
              enable(b, d);
            })
          }
        >
          {ended
            ? "Prolonger d’un an et activer les dynasties en B"
            : "Activer les dynasties en B"}
        </button>
      </article>
    );
  const past = tick < w.tick;
  const context = { s, w, h };
  const events = w.log.filter((e) => e.tick < tick && valid(e) && e.dyn);
  const fights = w.log.filter(
    (e) =>
      e.tick < tick &&
      valid(e) &&
      e.history?.stage === "Guerre" &&
      e.history.dynasty,
  );
  const year = elapsedYears(w, tick);
  const now = () => {
    move(undefined);
    tell("");
  };
  return (
    <section className="dynHouse wBox">
      <header>
        <Crown />
        <div>
          <small>Vue de l’auteur · secrets compris</small>
          <h3>Dynasties</h3>
        </div>
        <b>
          An {year.toLocaleString("fr")} · {w.mode}
        </b>
      </header>
      <div className="dynGrid">
        <label>
          Maison observée
          <select
            value={h?.id || ""}
            onChange={(e) => {
              select(e.target.value);
              center(undefined);
              tell("");
            }}
          >
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
                {g.enabled ? "" : " · éteinte"}
              </option>
            ))}
          </select>
        </label>
        <div>
          <small>
            {past ? "Consulter le passé" : "Aujourd’hui"} · {dayAt(w, tick)}
          </small>
          <div className="row dynDate">
            <input
              aria-label="Date de l’arbre"
              type="range"
              min={0}
              max={w.tick}
              value={tick}
              onChange={(e) => move(+e.target.value)}
            />
            <button disabled={!past} onClick={now}>
              Aujourd’hui
            </button>
          </div>
        </div>
      </div>
      {tick < w.dynasty.since && (
        <small>
          Les dynasties n’étaient pas encore actives. Les liens connus
          proviennent du journal antérieur.
        </small>
      )}
      {!h ? (
        <p>Ajoutez une famille ou un clan dans Organisations pour commencer.</p>
      ) : (
        <>
          <div className="dynBanner">
            <Landmark />
            <div>
              <strong>{h.name}</strong>
              <small>
                {policy(s, h).system} ·{" "}
                {h.enabled
                  ? "Direction · " + label(s, h.leader)
                  : "Maison dissoute"}
              </small>
            </div>
            {v.regents.has(h.id) && (
              <b>Régence pour {label(s, v.regents.get(h.id)?.to)}</b>
            )}
            {v.disputes.has(h.id) && <b>Succession contestée</b>}
          </div>
          <div className="row wrap dynTabs">
            {pages.map((k, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={k}
                  aria-pressed={page === k}
                  onClick={() => {
                    go(k);
                    tell("");
                  }}
                >
                  <Icon />
                  {k}
                </button>
              );
            })}
          </div>
          {notice && <p role="status">{notice}</p>}
          {page === "Salle des prétendants" ? (
            <CourtRoom
              key={w.path + h.id}
              desk={desk}
              s={s}
              h={h}
              open={open}
              locked={locked}
              split={split}
            />
          ) : page === "Arbre" ? (
            <Tree key={h.id} {...context} start={focus} />
          ) : page === "Successions" ? (
            <ClaimsPanel {...context} split={!locked ? split : undefined} />
          ) : page === "Chronique" ? (
            <Chronicle
              events={events}
              fights={fights}
              {...context}
              move={(e) => {
                move(e.tick + 1);
                select(e.dyn?.home ?? h.id);
                center(
                  e.dyn?.kind === "Adoption" || e.dyn?.kind === "Naissance"
                    ? e.dyn.to
                    : e.dyn?.who,
                );
                go("Arbre");
              }}
            />
          ) : (
            <>
              {(locked || past || ended || h.shield || !h.enabled) && (
                <p>
                  Lecture seule · revenez à aujourd’hui, terminez les arbitrages
                  et vérifiez le calendrier et les protections.
                </p>
              )}
              <fieldset
                className="dynForm"
                disabled={locked || past || ended || h.shield || !h.enabled}
                key={h.id + "-" + tick}
              >
                {page === "Lois de la maison" ? (
                  <Laws {...context} send={send} />
                ) : (
                  <Contracts {...context} send={send} />
                )}
              </fieldset>
            </>
          )}
        </>
      )}
    </section>
  );
}
function Chronicle({
  s,
  w,
  h,
  events,
  fights,
  move,
}: {
  events: Incident[];
  fights: Incident[];
  move: (e: Incident) => void;
} & Context) {
  const [kind, pick] = useState("Tous les actes"),
    [local, limit] = useState(true),
    [count, more] = useState(12);
  const all = [...events, ...fights].sort((a, b) => b.tick - a.tick);
  const titles = Array.from(
    new Set(all.map((e) => e.dyn?.kind || "Guerre de succession")),
  );
  const scope = all.filter(
    (e) =>
      !local ||
      [
        e.dyn?.home,
        e.dyn?.other,
        ...(e.dyn?.seats ?? []),
        ...(e.history?.pair ?? []),
      ].includes(h.id),
  );
  const rows = scope.filter(
    (e) =>
      kind === "Tous les actes" ||
      kind === (e.dyn?.kind || "Guerre de succession"),
  );
  return (
    <>
      <div className="dynGrid">
        <Select
          text="Type d’événement"
          list={["Tous les actes", ...titles]}
          value={kind}
          update={pick}
        />
        <label className="row">
          <input
            type="checkbox"
            checked={local}
            onChange={() => limit(!local)}
          />
          Uniquement cette maison
        </label>
      </div>
      <div className="dynFacts">
        {[
          "Union",
          "Adoption",
          "Régence",
          "Contestation",
          "Verdict",
          "Guerre de succession",
        ].map((k) => (
          <article key={k}>
            <small>{k}</small>
            <b>
              {
                scope.filter(
                  (e) => (e.dyn?.kind || "Guerre de succession") === k,
                ).length
              }
            </b>
          </article>
        ))}
      </div>
      <small>{rows.length} actes, des plus récents aux plus anciens</small>
      {rows.slice(0, count).map((e) => (
        <details key={e.id}>
          <summary>
            An {elapsedYears(w, e.tick) + 1} · {e.private ? "Secret · " : ""}
            {e.what}
          </summary>
          <p>{e.why}</p>
          {e.dyn && <Details s={s} d={e.dyn} />}
          <button onClick={() => move(e)}>Voir la famille à cette date</button>
        </details>
      ))}
      {rows.length > count && (
        <button onClick={() => more(count + 20)}>Afficher la suite</button>
      )}
    </>
  );
}
export function Decision({ desk: { w, change }, s }: { desk: Desk; s: State }) {
  const e = w.pending!,
    d = e.dyn!,
    h = s.houses.find((g) => g.id === d.home),
    v = ledger(s);
  const prior = h && v.disputes.get(h.id);
  const [error, warn] = useState(false);
  const replace = (who: string, choice?: Order["choice"]) => {
    change((draft, b) => {
      warn(!reconsider(b, draft, who, choice));
    });
  };
  return (
    <div className="dynHouse">
      <Details s={s} d={d} />
      {d.kind === "Verdict" && h && prior && (
        <div className="dynGrid">
          <Select
            text="Issue de la contestation"
            value={d.choice!}
            list={settlements(s, h, prior, w)}
            update={(choice) => replace("", choice)}
          />
        </div>
      )}
      {h &&
        d.claims &&
        (d.kind !== "Verdict" || prior) &&
        ["Succession", "Majorité", "Régence", "Verdict"].includes(d.kind) && (
          <People
            text={d.kind === "Régence" ? "Régent retenu" : "Titulaire retenu"}
            s={s}
            list={(onCourt(w)
              ? slate(w, s, h, d.former || "")
              : rank(w, s, h, d.former || "")
            )
              .filter((c) => !c.minor)
              .map((c) => c.id)}
            value={d.who!}
            update={(who) => replace(who)}
          />
        )}
      {error && (
        <small role="alert">
          Cette combinaison n’est pas admissible. L’arbitrage précédent est
          conservé.
        </small>
      )}
      {d.claims && (
        <details>
          <summary>Comparer les prétendants</summary>
          <Claims s={s} rows={d.claims} winner={e.affair?.successor} />
        </details>
      )}
    </div>
  );
}
export function FamilyCard({ book, id }: { book: Book; id: string }) {
  const [show, toggle] = useState(false);
  const worlds = book.worlds.filter(
    (w) =>
      w.dynasty &&
      (w.society.lives.some((p) => p.who === id) ||
        w.society.houses.some((h) => h.id === id) ||
        w.society.promotions.some((p) => p.card === id)),
  );
  if (!worlds.length) return null;
  return (
    <>
      <button onClick={() => toggle(true)}>
        <Crown />
        Dynasties
      </button>
      {show && (
        <Modal title="Dynasties · vue de l’auteur" close={() => toggle(false)}>
          <FamilyView worlds={worlds} id={id} book={book} />
        </Modal>
      )}
    </>
  );
}
function FamilyView({
  worlds,
  id,
  book,
}: {
  worlds: World[];
  id: string;
  book: Book;
}) {
  const [index, focus] = useState(0),
    [t, set] = useState<number>();
  const w = worlds[index],
    pid = w.society.promotions.find((p) => p.card === id)?.person || id;
  const s = useMemo(() => snapshot(w, t), [w, t]),
    h =
      s.houses.find(
        (g) => g.id === id || g.members.some((m) => m.who === pid),
      ) ?? s.houses[0];
  return (
    <div className="dynHouse">
      <label>
        Parcours
        <select
          value={index}
          onChange={(e) => {
            focus(+e.target.value);
            set(undefined);
          }}
        >
          {worlds.map((o, i) => (
            <option key={o.path} value={i}>
              {worldTrack(book, o).name}
            </option>
          ))}
        </select>
      </label>
      <label>
        An {elapsedYears(w, s.tick)} · {dayAt(w, s.tick)}
        <input
          type="range"
          value={s.tick}
          min={0}
          max={w.tick}
          onChange={(e) => set(+e.target.value)}
        />
      </label>
      {h && (citizen(s, pid) || h.id === id) ? (
        <Tree
          key={w.path + id}
          w={w}
          s={s}
          h={h}
          start={pid === h.id ? undefined : pid}
        />
      ) : (
        <p>Cette personne ou maison n’apparaît pas encore à cette date.</p>
      )}
    </div>
  );
}
