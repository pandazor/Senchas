import { useState } from "react";
import { GitBranch, LockKeyhole, ArrowRight, Plus, Drama } from "lucide-react";
import { type Desk } from "./WorldForms";
import { PlotSettings } from "./PlotSettings";
import { chapter, Chronicle } from "./Chronicle";
import {
  stepCost,
  dossiers,
  ongoing,
  plotView,
  type Dossier,
  period,
} from "./plotsCore";
import { kinds, phases } from "./plotModel";
import { items } from "./Time";
import { Combo, Text } from "./ui";
import { freshScene } from "./model";
import { snapshot, personName } from "./society";
import { dateLabel } from "./story";
import { steer } from "./world";
import { slots, dayAt } from "./worldModel";
import "./plots.css";

type Tools = {
  desk: Desk;
  locked: boolean;
  open: (id: string) => void;
  split: (t: number) => void;
};
function File({
  desk,
  d,
  linked,
  choose,
  open,
  split,
  locked,
}: Tools & { d: Dossier; linked: Dossier[]; choose: (id: string) => void }) {
  const { w, book, change } = desk,
    p = d.plan,
    t = d.last.plot,
    s = snapshot(w);
  const [note, write] = useState(""),
    [message, notify] = useState("");
  const name = (key: string) =>
    book.cards.find((c) => c.id === key)?.name || personName(s, key);
  const date = (at: number) => dateLabel(book, at);
  const age = Math.floor(
    (d.last.tick - d.events[0].tick + (ongoing(d) ? w.tick - d.last.tick : 0)) /
      period(w),
  );
  const full = d.events
    .map(
      (e) =>
        date(e.at) + " · " + name(e.actor) + " · " + e.act + " — " + e.what,
    )
    .join("\n");
  const allies = [
    ...new Set(d.events.map((e) => e.plot.helper).filter(Boolean)),
  ];
  const meeting = d.events.find((e) => e.meeting);
  const total = Math.round((t.stage / 4) * 100);
  const frozen = t.due === Number.MAX_SAFE_INTEGER;
  return (
    <article className="wBox storyStack plotFile">
      <div className="row wrap">
        <span className="eyebrow fill">
          {p.kind} · {p.motive} · {age} an{age > 1 ? "s" : ""}
        </span>
        <span className="wTag">{frozen ? "Suspendue" : t.status}</span>
        {p.secret && <LockKeyhole aria-label="Secrète" />}
      </div>
      <h2>{p.title}</h2>
      <p>
        {name(p.owner)} → {name(p.target)} · {date(d.events[0].at)}
      </p>
      <div className="plotCause">
        <small>Déclencheur</small>
        <p>{p.cause}</p>
      </div>
      <div className="plotStats">
        <div>
          <strong>{total} %</strong>
          <small>Progression</small>
        </div>
        <div>
          <strong>{t.risk} %</strong>
          <small>Risque de découverte</small>
        </div>
        <div>
          <strong>
            {t.spent} / {p.budget}
          </strong>
          <small>Budget utilisé</small>
        </div>
      </div>
      <ol className="plotSteps">
        {p.steps.map((label, i) => (
          <li
            key={i}
            className={
              i < t.stage
                ? "complete"
                : i === t.stage && ongoing(d)
                  ? "current"
                  : ""
            }
          >
            <b>{i + 1}</b>
            {label}
          </li>
        ))}
      </ol>
      {ongoing(d) && (
        <div className="plotFork">
          <span>Si le plan aboutit</span>
          <p>{p.fulfilled || p.steps[3]}</p>
          <span>En cas de blocage</span>
          <p>
            {p.abandon ||
              (p.inherit
                ? "Chercher un autre appui, puis attendre une occasion de reprendre."
                : "Chercher un autre appui, puis renoncer sans transmettre.")}
          </p>
        </div>
      )}
      {ongoing(d) && !frozen && (
        <small>
          {t.status === "Dormante"
            ? "Attente d’une découverte ou d’une succession"
            : "Prochaine occasion à partir du " + date(dayAt(w, t.due))}{" "}
          {t.status === "Active" &&
            stepCost(p, t) > 0 &&
            " · Coût prévu " + stepCost(p, t)}
        </small>
      )}
      <div>
        <b>Porteur actuel · {name(t.holder)}</b>
        {allies.map((k) => (
          <p key={k}>
            {name(k)} ·{" "}
            {d.events.filter((e) => e.plot.helper === k).at(-1)?.plot.informed
              ? "Initié"
              : "Aide partielle"}{" "}
            · loyauté {d.events.find((e) => e.plot.helper === k)?.plot.loyalty}
            /5
          </p>
        ))}
        <small>
          Au courant de la dernière action ·{" "}
          {[...new Set(t.knows)].map(name).join(", ")}
        </small>
      </div>
      <div className="plotTree">
        {d.events.map((e) => (
          <div className="plotNode" key={e.id}>
            <span className="eyebrow">
              {date(e.at)} · {name(e.actor)}
            </span>
            <b>{e.act}</b>
            <p>{e.what}</p>
            {e.plot.fallback && (
              <div className="plotBranch">
                <GitBranch />
                {e.plot.fallback}
              </div>
            )}
            {e.plot.hire && (
              <small>
                {e.plot.hire.history} · {e.plot.hire.goal}
              </small>
            )}
            {e.affair?.outcome && <p>{e.affair.outcome}</p>}
            {e.plot.defector && (
              <small>Défection · {name(e.plot.defector)}</small>
            )}
            {e.plot.clue && (
              <small>
                Indice reçu par {name(e.plot.notice)} · {e.plot.clue}
              </small>
            )}
            {linked
              .filter((k) => k.plan.origin === e.id)
              .map((k) => (
                <button
                  key={k.id}
                  className="plotBranch"
                  onClick={() => choose(k.id)}
                >
                  <GitBranch />
                  Riposte de {name(k.plan.owner)} · {k.last.plot.status}
                  <ArrowRight />
                </button>
              ))}
            <details>
              <summary>Dans les coulisses</summary>
              <p>{e.why}</p>
              {e.affair &&
                [e.affair.changes, e.affair.impact].map(
                  (delta, i) =>
                    Object.keys(delta).length > 0 && (
                      <small key={i}>
                        {name(i ? e.affair!.other : e.affair!.house)} ·{" "}
                        {Object.entries(delta)
                          .map(([k, v]) => k + " " + (v! > 0 ? "+" : "") + v)
                          .join(" · ")}
                      </small>
                    ),
                )}
              <button disabled={locked} onClick={() => split(e.tick)}>
                <GitBranch />
                Créer une variante avant ce fait
              </button>
            </details>
          </div>
        ))}
      </div>
      {linked
        .filter((k) => k.id === p.counter)
        .map((k) => (
          <button key={k.id} onClick={() => choose(k.id)}>
            Remonter à l’intrigue · {k.plan.title}
          </button>
        ))}
      {ongoing(d) && w.tick < slots(w) && (
        <details>
          <summary>Intervenir sur la suite</summary>
          <Text label="Motif ou indice transmis" value={note} set={write} />
          <div className="row wrap">
            {[
              t.status === "Dormante" ? "Reprendre" : "Suspendre",
              ...(frozen ? [] : ["Divulguer"]),
              "Abandonner",
            ].map((a) => (
              <button
                key={a}
                disabled={locked}
                onClick={() => {
                  change((v, b) => steer(b, v, d.id, a, note));
                  write("");
                }}
              >
                {a}
              </button>
            ))}
          </div>
          <small>
            Chaque intervention occupe un instant. Divulguer communique l’indice
            à la cible.
          </small>
        </details>
      )}
      <div className="row wrap">
        {meeting && (
          <button disabled={locked} onClick={() => open(meeting.meeting!)}>
            Continuer à la table ronde
          </button>
        )}
        <button
          disabled={locked}
          onClick={() => {
            change((_, b) => {
              const a = freshScene();
              a.title = p.title;
              a.body = full;
              a.participants = b.cards
                .filter((c) => [p.agent, t.holder, ...allies].includes(c.id))
                .map((c) => c.id);
              b.scenes.unshift(a);
            });
            notify("Brouillon ajouté aux scènes.");
          }}
        >
          <Plus />
          Brouillon de scène
        </button>
        <button
          disabled={locked}
          onClick={() => {
            change((_, b) => chapter(b, p.title, full));
            notify("Chapitre privé ajouté au Lore.");
          }}
        >
          <Plus />
          Chapitre privé
        </button>
      </div>
      {message && <small role="status">{message}</small>}
    </article>
  );
}
export function Plots(props: Tools) {
  const { desk, locked } = props,
    { w, book } = desk;
  const [id, select] = useState(""),
    [filter, set] = useState(""),
    [observer, view] = useState("");
  const all = dossiers(w).reverse(),
    s = snapshot(w);
  const names = new Map<string, string>();
  for (const p of w.people)
    names.set(
      p.who,
      book.cards.find((c) => c.id === p.who)?.name || "Personnage",
    );
  for (const h of s.houses) names.set(h.id, h.name);
  for (const l of s.lives) names.set(l.who, l.name);
  const options = [...names.entries()];
  const shown = all.filter(
    (d) =>
      !filter ||
      d.plan.kind === filter ||
      d.last.plot.status === filter ||
      (filter === "Secrète" && d.plan.secret) ||
      (filter === "Riposte" && d.plan.counter),
  );
  const current = shown.find((d) => d.id === id) || shown[0];
  const facts = observer
    ? all
        .flatMap((d) => plotView(d, observer === "*" ? "" : observer))
        .sort((a, b) => b.at - a.at)
    : [];
  return (
    <div className="storyStack plots">
      <div className="plotHeader">
        <div>
          <span className="eyebrow">Vie du monde</span>
          <h2>Intrigues</h2>
        </div>
        <Combo
          label="Regard sur les intrigues"
          blank="Auteur · toutes les pistes"
          value={observer}
          set={view}
          options={[["*", "Public"], ...options]}
        />
      </div>
      {observer ? (
        <section className="wBox storyStack">
          <h3>Faits accessibles · {facts.length}</h3>
          <small>
            Les mobiles, les plans futurs et les rapprochements de l’auteur sont
            masqués.
          </small>
          {facts.map((f, i) => (
            <div className="plotCause" key={i}>
              <small>
                {dateLabel(book, f.at)} · {f.act}
              </small>
              <p>{f.what}</p>
            </div>
          ))}
        </section>
      ) : (
        <>
          <PlotSettings desk={desk} options={options} locked={locked} />
          {w.tick > 0 && <Chronicle desk={desk} all={all} locked={locked} />}
          <div className="plotHeader">
            <span>
              {all.filter(ongoing).length} en cours · {all.length} au total
            </span>
            <Combo
              label="Filtrer les dossiers"
              blank="Toutes les intrigues"
              options={items([...kinds, "Secrète", "Riposte", ...phases])}
              value={filter}
              set={set}
            />
          </div>
          {!current ? (
            <div className="wBox storyStack">
              <Drama />
              <h3>
                {all.length
                  ? "Aucun dossier dans cette sélection"
                  : "Les premières initiatives apparaîtront ici"}
              </h3>
              <p>
                {w.plots.enabled
                  ? "Avance le temps. Chaque dossier montrera son origine, ses étapes et les réactions qu’il suscite."
                  : "Active les intrigues dans les règles pour poursuivre ce parcours avec le nouveau moteur."}
              </p>
            </div>
          ) : (
            <div className="plotBody">
              <div className="plotList">
                {shown.map((d) => (
                  <button
                    key={d.id}
                    aria-pressed={current === d}
                    onClick={() => select(d.id)}
                  >
                    <small>
                      {names.get(d.plan.owner)} ·{" "}
                      {d.plan.counter ? "Riposte" : d.plan.kind}
                    </small>
                    <strong>{d.plan.title}</strong>
                    <small>{dateLabel(book, d.events[0].at)}</small>
                    <small>
                      {d.last.plot.status} · {d.last.plot.stage}/4
                    </small>
                  </button>
                ))}
              </div>
              <File
                {...props}
                key={current.id}
                d={current}
                linked={all.filter(
                  (d) =>
                    d.plan.counter === current.id ||
                    current.plan.counter === d.id,
                )}
                choose={(v) => {
                  select(v);
                  set("");
                }}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
