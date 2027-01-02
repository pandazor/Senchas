import { useState } from "react";
import {
  Crown,
  Drama,
  Eye,
  LockKeyhole,
  MessagesSquare,
  ScrollText,
  Shield,
  Vote,
} from "lucide-react";
import {
  publicRecord,
  candidatesFor,
  available,
  balance,
  camps,
  intentions,
  petition,
  slate,
  visibleCourt,
} from "./court";
import { moves, type Move } from "./courtModel";
import {
  type State,
  personName,
  elapsedYears,
  roster,
  living,
} from "./society";
import { type House } from "./societyModel";
import { ledger, rank } from "./lineage";
import { openCourt } from "./dynasty";
import { eligible, reunion } from "./inheritance";
import type { Desk } from "./WorldForms";
import { slots } from "./worldModel";
import "./court.css";

const guidance: Record<Move, string> = {
  Proclamer:
    "Une voix publique peut porter un nom absent du testament. Il faudra encore convaincre le conseil.",
  "Financer en secret":
    "Cinq unités de fortune personnelle. Seuls le mécène et son bénéficiaire le savent. Une promesse publique peut subsister.",
  "Changer de camp":
    "Briser un serment public au profit d’un autre camp affaiblit la stabilité de la maison.",
  Protéger:
    "Faire échouer une manœuvre dirigée contre cette personne si vous intervenez à temps.",
  Négocier:
    "Proposer une charge au rival. Un compromis peut épargner une guerre ou éviter un exil.",
  Dénoncer:
    "Contester publiquement ce nom. La réputation du candidat en souffrira au conseil.",
};
export function CourtRoom({
  desk,
  s,
  h,
  locked,
  open,
  split,
}: {
  desk: Desk;
  s: State;
  h: House;
  locked: boolean;
  open: (id: string) => void;
  split: (tick: number) => void;
}) {
  const { w, book: b, change } = desk;
  const [look, see] = useState("*"),
    [identity, play] = useState(""),
    [chosen, choose] = useState(""),
    [move, setMove] = useState<Move>("Proclamer"),
    [reason, write] = useState(""),
    [notice, tell] = useState(""),
    [limit, more] = useState(12),
    [filter, show] = useState(""),
    [guests, invite] = useState<string[]>();
  const now = s.tick === w.tick,
    ended = w.tick >= slots(w);
  if (w.dynasty?.court === undefined)
    return (
      <article className="dynForm">
        <h3>Les guerres de la couronne</h3>
        <p>
          Les prétendants pourront recruter des partisans, comploter et se
          disputer la couronne. Le passé reste intact.
        </p>
        <small>
          Activation en B au format 18. Sillage crée un point de sécurité avant
          conversion. Gardez un export pour la version 0.22.
        </small>
        <button
          className="primary"
          disabled={!now || locked || !w.society.generations}
          onClick={() =>
            change((d, book) => {
              openCourt(book, d);
            })
          }
        >
          {ended
            ? "Prolonger d’un an et activer la cour"
            : "Activer la cour en B"}
        </button>
      </article>
    );
  if (s.tick < w.dynasty.court)
    return <p>La cour n’était pas encore active à cette date.</p>;
  const name = (id: string) => personName(s, id);
  const people = s.lives.filter((p) => living(p) && available(w, s, p.who));
  const members = roster(s, h).map((m) => m.who);
  const actors = people
    .filter(
      (p) =>
        members.includes(p.who) ||
        s.houses.some(
          (g) =>
            g.enabled && !g.shield && roster(s, g).some((m) => m.who === p.who),
        ),
    )
    .sort(
      (a, b) =>
        Number(members.includes(b.who)) - Number(members.includes(a.who)),
    );
  const viewer = look === "*" ? undefined : look,
    author = viewer === undefined;
  const events = visibleCourt(w, h.id, viewer, s.tick).reverse();
  const entries = events.filter((e) => !filter || e.court!.stage === filter);
  const endorsements = camps(w, h, viewer, s.tick);
  const last = events[0];
  const v = ledger(s),
    dispute = v.disputes.get(h.id);
  const former = dispute?.dyn?.former ?? h.leader;
  const legal = rank(w, s, h, former);
  const pool = author ? slate(w, s, h, former) : legal;
  const score = author ? balance(w, s, h, pool) : [];
  const goals = author ? intentions(b, w, s, h, pool) : [];
  const speaker =
    viewer ||
    actors.find((a) => a.who === identity)?.who ||
    actors[0]?.who ||
    "";
  const embodies = author || (!!viewer && actors.some((p) => p.who === viewer));
  const ballot =
    now && !ended && embodies
      ? candidatesFor(
          w,
          s,
          h,
          people.map((p) => p.who),
        )
      : undefined;
  const candidates = people
    .filter((p) => ballot?.has(p.who))
    .sort(
      (a, b) =>
        Number(members.includes(b.who)) - Number(members.includes(a.who)),
    );
  const candidate =
    candidates.find((p) => p.who === chosen)?.who ??
    candidates.find((p) => p.who !== speaker)?.who ??
    "";
  const send = () => {
    if (!candidate || !speaker || !embodies) return;
    change((d, book) => {
      const ok = petition(book, d, h.id, speaker, candidate, move, reason);
      tell(
        ok
          ? "Proposition en haut de la simulation. Autorisez-la ou refusez-la."
          : "Geste impossible. Vérifiez les droits, protections, fonds et engagements précédents. Une même initiative ne peut être jouée qu’une fois par personne et par succession.",
      );
    });
  };
  const possible = actors.filter((p) => eligible(b, s, p.who));
  const group = (
    guests ??
    possible
      .filter((p) => members.includes(p.who))
      .slice(0, 5)
      .map((p) => p.who)
  ).filter((id) => possible.some((p) => p.who === id));
  const meet = () =>
    change((d, book) => {
      const id = reunion(book, d, group, "Conseil de succession · " + h.name);
      const m = book.meetings.find((x) => x.id === id);
      if (m && id) {
        m.topic =
          "À qui confier la direction de " +
          h.name +
          " ? Débattez des droits et des promesses publiques. " +
          publicRecord(w, h.id, s.tick).join(" ");
        open(id);
      }
    });
  const names = (list: typeof people) =>
    list.map((p) => (
      <option key={p.who} value={p.who}>
        {p.name}
      </option>
    ));
  const readings = new Set(events.map((e) => e.court!.stage));
  return (
    <div className="courtRoom">
      <div className="courtHead">
        <div>
          <small>
            <Crown />{" "}
            {dispute
              ? "Succession contestée"
              : (last?.court!.stage ?? "Avant la succession")}
          </small>
          <h3>{h.leader ? name(h.leader) : "Siège vacant"}</h3>
          <p>{last?.what ?? "Aucun acte connu à cette date."}</p>
        </div>
        <label>
          Regard sur la cour
          <select
            value={look}
            onChange={(e) => {
              see(e.target.value);
              choose("");
              write("");
              setMove("Proclamer");
              show("");
              more(12);
              tell("");
            }}
          >
            <option value="*">Auteur · tous les secrets</option>
            <option value="">Public</option>
            {names(s.lives)}
          </select>
        </label>
      </div>
      {author ? (
        <>
          <h4>
            <Vote /> Droit et influence
          </h4>
          <small>
            Le rang légal suit la loi de la maison. Les points politiques
            cumulent les forces et les engagements. Le premier rang ne garantit
            pas la victoire.
          </small>
          <div className="courtPeople">
            {pool.map((c, i) => {
              const force = score.find((x) => x.id === c.id)?.force;
              const standing = legal.findIndex((x) => x.id === c.id);
              return (
                <section
                  key={c.id}
                  className={
                    "courtClaim" + (score[0]?.id === c.id ? " fav" : "")
                  }
                >
                  <header>
                    <strong>{name(c.id)}</strong>
                    <b>
                      {standing === -1 ? "Hors liste" : "N° " + (standing + 1)}
                    </b>
                  </header>
                  <small>{c.minor ? "Sous régence" : goals[i]}</small>
                  <div className="courtScore">
                    {force === undefined ? "Mineur" : force + " pts"}
                    <span>{c.reason}</span>
                  </div>
                  {(
                    [
                      ["Légitimité", c.legitimacy],
                      ["Conseil", c.support],
                      ["Armée", c.army],
                      ["Fortune", c.money],
                      ["Popularité", c.popularity],
                    ] as const
                  ).map(([k, n]) => (
                    <div key={k} className="courtMeter">
                      <span>{k}</span>
                      <meter min={0} max={100} value={n} aria-label={k} />
                      <span>{n}</span>
                    </div>
                  ))}
                </section>
              );
            })}
          </div>
          {!pool.length && <p>Aucun successeur admissible à cette date.</p>}
        </>
      ) : (
        <small>
          <Eye /> Cette lecture limite la salle aux actes publics et aux
          confidences reçues. Le reste de l’atelier conserve la vue de l’auteur.
        </small>
      )}
      <div className="courtCamp">
        <h4>
          <Shield /> Serments et alliances
        </h4>
        {!endorsements.length && (
          <small>Aucun soutien connu pour cette succession.</small>
        )}
        {endorsements.map((e) => (
          <div key={e.id} className="courtVow">
            <span>
              {e.private && <LockKeyhole />} {name(e.court!.speaker)} ·{" "}
              {e.court!.faction}
            </span>
            <b>→ {name(e.court!.candidate)}</b>
            <small>{e.court!.motive}</small>
          </div>
        ))}
      </div>
      {now && !ended && embodies && (
        <fieldset
          className="courtPlay"
          disabled={locked || h.shield || !h.enabled}
        >
          <legend>
            <Drama /> Incarner un personnage
          </legend>
          <div className="dynGrid">
            <label>
              Incarner
              <select
                disabled={!author}
                value={speaker}
                onChange={(e) => {
                  play(e.target.value);
                  write("");
                  tell("");
                }}
              >
                {names(actors)}
              </select>
            </label>
            <label>
              Personne à soutenir
              <select
                value={candidate}
                onChange={(e) => choose(e.target.value)}
              >
                {names(candidates)}
              </select>
            </label>
            <label>
              Initiative
              <select
                value={move}
                onChange={(e) => setMove(e.target.value as Move)}
              >
                {moves.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
          </div>
          {!candidates.length ? (
            <small>Aucun candidat admissible à cette date.</small>
          ) : (
            <small>{guidance[move]}</small>
          )}
          <label>
            Motif du geste
            <input
              value={reason}
              onChange={(e) => write(e.target.value)}
              placeholder="Facultatif · une dette, un mariage, une promesse…"
            />
          </label>
          <div className="row wrap">
            <button
              className="primary"
              onClick={send}
              disabled={!speaker || !candidate}
            >
              Soumettre mon geste
            </button>
            <small>
              {locked
                ? "Terminez d’abord l’arbitrage en cours."
                : "L’arbitrage précède l’acte, même en mode C."}
            </small>
          </div>
        </fieldset>
      )}
      {notice && <p role="status">{notice}</p>}
      {author && now && (
        <>
          <details>
            <summary>Convives du conseil · {group.length}/6</summary>
            <div className="dynGrid">
              {possible.map((p) => (
                <label className="row" key={p.who}>
                  <input
                    type="checkbox"
                    checked={group.includes(p.who)}
                    disabled={!group.includes(p.who) && group.length >= 6}
                    onChange={(e) =>
                      invite(
                        e.target.checked
                          ? [...group, p.who]
                          : group.filter((k) => k !== p.who),
                      )
                    }
                  />
                  {p.name}
                </label>
              ))}
            </div>
          </details>
          <button
            disabled={locked || !w.tick || group.length < 2}
            onClick={meet}
          >
            <MessagesSquare />
            Réunir le conseil à la table ronde
          </button>
          {(!w.tick || group.length < 2) && (
            <small>
              Avancez d’au moins un pas et sélectionnez deux personnes vivantes
              disponibles.
            </small>
          )}
        </>
      )}
      <div className="courtHead">
        <h4>
          <ScrollText /> Chronique de cour
        </h4>
        <label>
          Filtrer les actes
          <select
            value={filter}
            onChange={(e) => {
              show(e.target.value);
              more(12);
            }}
          >
            <option value="">Tous les actes</option>
            {[...readings].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
      </div>
      {entries.slice(0, limit).map((e) => {
        const c = e.court!,
          repute = c.reputation;
        return (
          <article key={e.id} className="courtFact">
            <small>
              An {elapsedYears(w, e.tick) + 1} · {c.stage}
              {e.private ? " · Secret" : ""}
            </small>
            <strong>{e.what}</strong>
            {(!repute || author || viewer === c.speaker) && <p>{c.motive}</p>}
            {c.evidence && (!repute || author || viewer === c.speaker) && (
              <small>{c.evidence}</small>
            )}
            {repute && (
              <div className="dynRelations">
                <span>Chronique officielle · {repute.official}</span>
                {author && (
                  <>
                    <span>Partisans · {repute.loyal}</span>
                    <span>Famille · {repute.family}</span>
                    <b>Vérité de l’auteur · {repute.truth}</b>
                  </>
                )}
              </div>
            )}
            {author && (
              <details>
                <summary>Dans les coulisses</summary>
                <p>
                  {name(c.speaker)} → {name(c.candidate)} · effet politique{" "}
                  {c.force > 0 ? "+" : ""}
                  {c.force}
                </p>
                {c.target && <p>Autre protagoniste · {name(c.target)}</p>}
                {c.source && (
                  <p>
                    Origine ·{" "}
                    {w.log.find((x) => x.id === c.source && x.tick < e.tick)
                      ?.what ?? "Acte antérieur"}
                  </p>
                )}
                <button disabled={locked} onClick={() => split(e.tick)}>
                  Rejouer avant cet acte
                </button>
              </details>
            )}
          </article>
        );
      })}
      {!entries.length && <small>Aucun acte visible pour ce regard.</small>}
      {entries.length > limit && (
        <button onClick={() => more(limit + 15)}>Afficher la suite</button>
      )}
    </div>
  );
}
