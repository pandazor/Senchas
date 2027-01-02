import { useMemo, useState } from "react";
import {
  GitBranch,
  ScrollText,
  Archive,
  CornerDownRight,
  Landmark,
  Shield,
  HeartHandshake,
  Eye,
  ArrowLeft,
} from "lucide-react";
import { type Book } from "./model";
import { type World, slots } from "./worldModel";
import { type State, age, rule, living, personName } from "./society";
import { ancestors, free } from "./lineage";
import { person, storyOf } from "./incarnation";
import {
  found,
  deeds,
  price,
  answersFor,
  selectAnswer,
  viewpoint,
  openings,
  impact,
  prepareLegacy,
  changeName,
  reputation,
} from "./heritage";
import {
  names,
  media,
  occasions,
  bequests,
  type Clause,
  type NameAction,
} from "./heritageModel";
import { elapsedYears } from "./society";
import "./familyTraces.css";

type Change = (fn: (b: Book, w: World) => void) => void;
type Data = { w: World; s: State };
export type Fork = (path: string, tick?: number) => void;
const year = (w: World, t: number) =>
  "An " +
  (elapsedYears(w, Math.min(t, slots(w) - 1)) + 1).toLocaleString("fr-FR");
export function Choices({ w, change }: { w: World; change: Change }) {
  const row = w.pending!,
    a = row.echo;
  if (!a) return null;
  const options = answersFor(w);
  const theme = w.heritage?.story;
  return (
    <>
      {options.length > 0 && (
        <>
          {theme !== undefined && a.stage === "Fondation" && (
            <p>{openings[theme].hook}</p>
          )}
          <div className="heOptions">
            {options.map((label, i) => (
              <button
                key={label}
                aria-pressed={a.choice === i}
                onClick={() =>
                  change((_, d) => {
                    selectAnswer(d, i);
                  })
                }
              >
                {label}
              </button>
            ))}
          </div>
        </>
      )}
      {a.clause && <blockquote>{a.clause.text}</blockquote>}
      {a.stage === "Réponse" && (
        <small>
          Génération {a.generation} · {a.medium} · {row.why}
        </small>
      )}
      {impact(a) && <small className="heEffects">{impact(a)}</small>}
      {options.length > 0 && (
        <small>
          Confirmez votre choix. Refuser écarte entièrement cette décision.
        </small>
      )}
    </>
  );
}
function Wills({ w, s, change }: { change: Change } & Data) {
  const p = person(w, s),
    [will, set] = useState<Clause>({
      kind: "Lettre",
      medium: "Archives",
      depth: 1,
      years: 0,
      condition: "Délai",
      text: "",
    }),
    [action, choose] = useState<NameAction>("Fonder une branche"),
    [deed, selectDeed] = useState<(typeof deeds)[number]>(deeds[0]),
    [chosen, selectPerson] = useState(""),
    [proof, writeProof] = useState(""),
    [name, rename] = useState(""),
    [error, warn] = useState("");
  const eligible = s.lives.filter(
    (k) => k !== p && free(w, s, k.who) && !w.plots.protected.includes(k.who),
  );
  const target =
    eligible.find((k) => k.who === chosen)?.who ?? eligible[0]?.who ?? "";
  const elders = Array.from(ancestors(s, p.who)).filter((id) => id !== p.who);
  const canSpend =
    will.kind !== "Legs conditionnel" ||
    (p.wealth >= 5 && age(w, p) >= rule(w, p).adult);
  const disabled =
    !!w.pending ||
    (w.heritage?.story !== undefined && !w.tick) ||
    storyOf(w, p.who).until > w.tick ||
    !free(w, s, p.who);
  function patch(x: Partial<Clause>) {
    set({ ...will, ...x });
  }
  function send(fn: (d: World) => boolean) {
    const preview = { ...w };
    if (!fn(preview)) {
      warn("Vérifiez les conditions de cet acte.");
      return;
    }
    warn("");
    change((_, d) => {
      d.pending = preview.pending;
    });
  }
  return (
    <>
      <details>
        <summary>Un acte fondateur</summary>
        <p>
          Inscrivez un geste décisif dans le récit familial. La deuxième
          génération pourra en répondre.
        </p>
        <fieldset disabled={disabled || age(w, p) < rule(w, p).adult}>
          <label>
            Acte à transmettre
            <select
              value={deed}
              onChange={(e) => selectDeed(e.target.value as typeof deed)}
            >
              {deeds.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Personne concernée
            <select
              value={target}
              onChange={(e) => selectPerson(e.target.value)}
            >
              {eligible.map((k) => (
                <option key={k.who} value={k.who}>
                  {k.name} · {age(w, k)} ans
                </option>
              ))}
            </select>
          </label>
          <label>
            Preuve ou objet facultatif
            <input
              maxLength={250}
              placeholder="Un reçu signé, une bague…"
              value={proof}
              onChange={(e) => writeProof(e.target.value)}
            />
          </label>
          {!!price(deed) && (
            <small>
              Coût · {price(deed)} pièces · Fortune disponible · {p.wealth}
            </small>
          )}
          {!target && <small>Aucun autre personnage disponible.</small>}
          <button
            disabled={!target || p.wealth < price(deed)}
            onClick={() => send((d) => found(d, deed, target, proof))}
          >
            Préparer l’acte
          </button>
        </fieldset>
      </details>
      <details>
        <summary>Mes dernières volontés</summary>
        <p>
          Un pli passe de main en main après votre décès. Seul le dépositaire
          qui remplit toutes les conditions peut en lire le contenu.
        </p>
        <fieldset disabled={disabled}>
          <div className="lvRow">
            <label>
              Nature du legs
              <select
                value={will.kind}
                onChange={(e) =>
                  patch({ kind: e.target.value as Clause["kind"] })
                }
              >
                {bequests.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Support
              <select
                value={
                  will.kind === "Objet de famille"
                    ? "Objet"
                    : will.kind === "Secret de famille"
                      ? "Secret"
                      : will.medium
                }
                disabled={
                  will.kind === "Objet de famille" ||
                  will.kind === "Secret de famille"
                }
                onChange={(e) =>
                  patch({ medium: e.target.value as Clause["medium"] })
                }
              >
                {media.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Premier dépositaire
            <select
              value={will.recipient ?? ""}
              onChange={(e) =>
                patch({ recipient: e.target.value || undefined })
              }
            >
              <option value="">Descendance, adoption comprise</option>
              {eligible.map((k) => (
                <option key={k.who} value={k.who}>
                  {k.name} · {age(w, k)} ans
                </option>
              ))}
            </select>
          </label>
          <label>
            Événement d’ouverture
            <select
              value={will.condition}
              onChange={(e) =>
                patch({ condition: e.target.value as Clause["condition"] })
              }
            >
              {occasions.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <div className="lvRow">
            <label>
              Génération minimale
              <input
                type="number"
                min={1}
                max={100}
                value={will.depth}
                onChange={(e) => patch({ depth: Number(e.target.value) })}
              />
            </label>
            <label>
              Années après dépôt
              <input
                type="number"
                min={0}
                max={10000}
                value={will.years}
                onChange={(e) => patch({ years: Number(e.target.value) })}
              />
            </label>
          </div>
          <small>
            1 désigne le premier dépositaire. « Délai » suffit pour une
            ouverture sans autre événement. Le pli peut se perdre si la lignée
            s’éteint.
          </small>
          <label>
            Texte du pli
            <textarea
              value={will.text}
              maxLength={1200}
              placeholder="Si tu portes un jour la couronne, ouvre le coffre de ta grand-mère…"
              onChange={(e) => patch({ text: e.target.value })}
            />
          </label>
          {will.kind === "Legs conditionnel" && (
            <small>
              Cinq pièces seront mises de côté au dépôt. Il faut être majeur et
              disposer de cette somme.
            </small>
          )}
          <button
            disabled={!will.text.trim() || !canSpend}
            onClick={() => send((d) => prepareLegacy(d, will))}
          >
            Préparer le dépôt
          </button>
        </fieldset>
      </details>
      <details>
        <summary>Mon nom et ma lignée</summary>
        <p>
          Un nom d’usage affecte votre réputation et peut se transmettre. Votre
          filiation légale reste inscrite dans le registre.
        </p>
        <fieldset disabled={disabled || age(w, p) < rule(w, p).adult}>
          <label>
            Choix de nom
            <select
              value={action}
              onChange={(e) => {
                choose(e.target.value as NameAction);
                rename("");
                warn("");
              }}
            >
              {names.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          {action === "Revendiquer un ancêtre" ? (
            <label>
              Ascendant
              <select value={name} onChange={(e) => rename(e.target.value)}>
                <option value="">Choisir…</option>
                {elders.map((id) => (
                  <option key={id} value={id}>
                    {personName(s, id)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            ["Fonder une branche", "Usurper un nom"].includes(action) && (
              <label>
                Nom d’usage
                <input
                  maxLength={90}
                  value={name}
                  onChange={(e) => rename(e.target.value)}
                />
              </label>
            )
          )}
          {action === "Prendre le nom du conjoint" && !p.partner && (
            <small>Vous devez avoir un conjoint.</small>
          )}
          <button onClick={() => send((d) => changeName(d, action, name))}>
            Préparer ce choix
          </button>
        </fieldset>
      </details>
      {disabled && (
        <small>
          Terminez la décision ou l’activité en cours avant de déposer un acte.
        </small>
      )}
      {error && <small role="alert">{error}</small>}
    </>
  );
}
export function FamilyPanel({
  w,
  s,
  change,
  show,
  fork,
}: Data & { change: Change; show: () => void; fork: Fork }) {
  const p = person(w, s);
  if (!w.heritage)
    return (
      <div className="lvBox">
        <h2>
          <GitBranch /> Les héritages
        </h2>
        <p>
          Continuez cette vie avec les souvenirs de famille et les dernières
          volontés. Les nouveaux actes compteront à partir d’aujourd’hui.
        </p>
        <button disabled={!!w.pending} onClick={() => fork(w.path)}>
          Activer les héritages sur une copie
        </button>
        <small>
          {w.pending
            ? "Terminez la décision en cours."
            : "L’original reste disponible. La copie démarre en B au format 20 ou supérieur."}
        </small>
      </div>
    );
  const r = reputation(w, p.who);
  return (
    <div className="lvBox hePanel">
      <h2>
        <Landmark /> Le poids du nom
      </h2>
      {r.name && <strong>{r.name}</strong>}
      <div className="heScores">
        {(
          [
            ["Personnelle", r.personal],
            ["Familiale", r.family],
            ["Locale", r.local],
            ["Institutionnelle", r.institution],
          ] as const
        ).map(([label, n]) => (
          <div key={label}>
            <div>
              {label} <b>{n}</b>
            </div>
            <meter min={0} max={100} value={n} aria-label={label} />
          </div>
        ))}
      </div>
      {r.customs.size > 0 && (
        <span>Traditions · {[...r.customs].join(" · ")}</span>
      )}
      <button onClick={show}>
        <GitBranch /> Les traces du passé
      </button>
      {living(p) && w.tick < slots(w) && (
        <Wills key={p.who} {...{ w, s, change }} />
      )}
    </div>
  );
}
export function TraceTree({
  w,
  s,
  fork,
  back,
}: Data & { fork: Fork; back: () => void }) {
  const p = person(w, s),
    [author, set] = useState(false),
    [id, pick] = useState(""),
    [search, find] = useState("");
  const list = useMemo(
    () => viewpoint(w, p.who, author).reverse(),
    [w, p.who, author],
  );
  const filtered = list.filter((a) =>
    [
      a.title,
      a.facts?.evidence,
      ...a.links.map((x) => x.act + " " + x.text),
      ...a.steps.map(
        (e) => personName(s, e.holder) + " " + e.account + " " + e.medium,
      ),
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const selected = filtered.find((t) => t.id === id) ?? filtered[0],
    facts = selected?.facts;
  const who = (ids?: string[]) =>
    ids?.map((i) => personName(s, i)).join(", ") || "—";
  return (
    <section className="heTree lvBox">
      <div className="lvRow">
        <button onClick={back}>
          <ArrowLeft /> Retour à ma vie
        </button>
        <div className="lvKicker">Incarnation · {p.name}</div>
      </div>
      <h1>Les traces du passé</h1>
      <div className="lvRow">
        <label>
          Regard sur le passé
          <select
            value={author ? "a" : "p"}
            onChange={(e) => {
              set(e.target.value === "a");
              pick("");
              find("");
            }}
          >
            <option value="p">Personnage</option>
            <option value="a">Coulisses de l’auteur</option>
          </select>
        </label>
        <label>
          Rechercher une trace
          <input
            type="search"
            value={search}
            onChange={(e) => find(e.target.value)}
            placeholder="Acte, archive, guerre…"
          />
        </label>
        {selected && (
          <label>
            Acte d’origine
            <select value={selected.id} onChange={(e) => pick(e.target.value)}>
              {filtered.map((t) => (
                <option key={t.id} value={t.id}>
                  {year(w, t.steps[0].tick)} · {t.title}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <p>
        {author
          ? "Vous consultez les causes, les actes sous scellés et les choix des autres vies."
          : "Vous voyez vos traces, les récits reçus et les révélations publiques."}
      </p>
      {!selected ? (
        <p>
          Aucune trace disponible pour ce regard. Un geste marquant ou une
          lettre peut ouvrir une nouvelle histoire.
        </p>
      ) : (
        <div className="heBranch">
          <div>
            {selected.steps.map((step, i) => (
              <article
                className={"heNode " + (i === 0 ? "first" : "")}
                key={step.tick}
              >
                <div className="heGlyph">
                  {i === 0 ? (
                    <Archive />
                  ) : step.stage === "Réponse" ? (
                    <HeartHandshake />
                  ) : (
                    <CornerDownRight />
                  )}
                </div>
                <small>
                  {year(w, step.tick)} · {step.stage} · {step.medium} · G
                  {step.generation}
                </small>
                <h2>{personName(s, step.holder)}</h2>
                <p>{step.account}</p>
                <small>{step.why}</small>
                {step.opening && (
                  <small>
                    Ouverture · {step.opening}
                    {step.recipient && " · " + personName(s, step.recipient)}
                  </small>
                )}
                {step.effects && (
                  <div className="heEffects">{step.effects}</div>
                )}
                {author && step.stage !== "Perte" && (
                  <button onClick={() => fork(w.path, step.tick)}>
                    <GitBranch /> Rejouer avant cet acte
                  </button>
                )}
              </article>
            ))}
            {selected.links.map((e) => (
              <article className="heNode heOffshoot" key={e.tick}>
                <div className="heGlyph">
                  <Shield />
                </div>
                <small>
                  {year(w, e.tick)} · {e.act}
                </small>
                <p>{e.text}</p>
              </article>
            ))}
          </div>
          <div className="heEvidence">
            {facts ? (
              <>
                <h2>
                  <Eye /> Dossier d’origine
                </h2>
                <p>{facts.truth}</p>
                <h3>Preuve ou objet</h3>
                <p>{facts.evidence || "Aucune pièce conservée."}</p>
                <h3>Témoins</h3>
                <p>{who(facts.witnesses)}</p>
                <h3>Bénéficiaires</h3>
                <p>{who(facts.benefit)}</p>
                <h3>Victimes</h3>
                <p>{who(facts.victims)}</p>
                <small>
                  La variante remonte au moment précédant l’acte. Le projet
                  source garde sa suite.
                </small>
              </>
            ) : (
              <>
                <h2>
                  <ScrollText /> Mon témoignage
                </h2>
                <p>
                  Le récit transmis peut se déformer. Une confidence reste sous
                  scellés jusqu’à son ouverture.
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
