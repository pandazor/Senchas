import { useState, useMemo } from "react";
import { ArrowRight, LockKeyhole, RotateCcw, Hourglass } from "lucide-react";
import {
  type Book,
  type Discovery,
  learn,
  type Scene,
  type Line,
  type Choice,
  allowed,
  usable,
  canSpeak,
  effects,
  who,
  nextScene,
} from "./model";
import { campaignOf, questOf, initialGoods } from "./quests";
import { gate } from "./gates";
import { recommend, reaction, spoken } from "./agents";
import { Avatar, NumberBox, Combo, options } from "./ui";
import { picture } from "./example";
function Talk({
  b,
  lines,
  trusted,
}: {
  b: Book;
  lines: Line[];
  trusted: boolean;
}) {
  return lines
    .filter((l) => canSpeak(b, l, trusted))
    .map((l) => {
      const c = b.cards.find((c) => c.id === l.speaker);
      return (
        <div key={l.id} className="talk">
          {c && <Avatar c={c} />}
          <div>
            <b style={{ color: c?.color }}>{who(b, l.speaker)}</b>
            <p>{l.line}</p>
          </div>
        </div>
      );
    });
}
const initial = {
  flags: [] as string[],
  history: [] as Discovery[],
  goods: initialGoods,
  credits: 0,
  trade: 0,
  under: 0,
  seconds: 0,
  elapsed: 0,
  count: 0,
  done: [] as string[],
  routes: {} as Record<string, string>,
};
export function Preview({
  b,
  start,
  s,
  go,
}: {
  b: Book;
  start: Scene;
  s: Scene;
  go: (id: string) => void;
}) {
  const [state, set] = useState(initial);
  const [answer, reply] = useState("");
  const [advisor, choose] = useState("");
  const [trusted, trust] = useState(false);
  const [response, react] = useState("");
  const context = useMemo(() => learn(b, state.history), [b, state.history]);
  const c = s.choices.find((x) => x.id === answer);
  const n = c && nextScene(b, s, c);
  const group = campaignOf(b, s.id),
    quest = questOf(group, s.id);
  const flags = state.flags;
  const agent = b.cards.find((o) => o.id === advisor && o.agent);
  const recommended = agent && recommend(agent, s, flags, state.goods);
  const expired = !!s.duration && state.elapsed >= s.duration;
  const ready =
    (!s.after || state.done.includes(s.after)) &&
    allowed([s.when], flags) &&
    state.seconds >= s.delay;
  function take(choice: Choice) {
    if (!usable(choice, flags, state.goods) || !ready || answer || expired)
      return;
    reply(choice.id);
    react(agent ? reaction(agent, choice, recommended) : "");
    set({
      ...state,
      goods: state.goods - choice.cost,
      credits: state.credits + choice.reward,
      trade: state.trade + choice.trade,
      under: state.under + choice.under,
      routes:
        choice.route && choice.access
          ? {
              ...state.routes,
              [choice.route]: choice.access === "Ouvrir" ? "ouverte" : "fermée",
            }
          : state.routes,
      flags: [...new Set([...flags, ...choice.set])],
      count: state.count + 1,
      done: state.done.includes(s.id) ? state.done : [...state.done, s.id],
    });
  }
  const keys = [
    ...new Set([
      ...s.when,
      ...s.choices.flatMap((c) => c.need.flat()),
      ...flags,
    ]),
  ];
  const toggle = (a: string[], k: string) =>
    a.includes(k) ? a.filter((t) => t !== k) : [...a, k];
  return (
    <div className="sheet preview">
      <div className="row wrap">
        <h2 className="fill">Lecture interactive</h2>
        <button
          onClick={() => {
            go(start.id);
            set(initial);
            reply("");
            react("");
          }}
        >
          <RotateCcw />
          Rejouer
        </button>
      </div>
      {group && quest && (
        <p className="caption">
          {group.title} · {quest.title} · {state.count} choix effectués
        </p>
      )}
      <label className="check">
        <input
          type="checkbox"
          checked={trusted}
          onChange={(e) => trust(e.target.checked)}
        />
        Jouer en tant que confident
      </label>
      <details key={s.id} open={!!(s.after || s.delay || s.when.length)}>
        <summary>Contexte d’essai · {state.goods} biens disponibles</summary>
        <fieldset disabled={!!answer}>
          <div className="grid">
            <NumberBox
              label="Biens disponibles"
              value={state.goods}
              set={(goods) => set({ ...state, goods })}
            />
            {s.delay > 0 && (
              <NumberBox
                label={"Avant ouverture (s) · " + s.delay + " requis"}
                value={state.seconds}
                set={(seconds) => set({ ...state, seconds })}
              />
            )}
            {s.duration > 0 && (
              <NumberBox
                label={"Temps écoulé (s) · limite " + s.duration}
                value={state.elapsed}
                set={(elapsed) => set({ ...state, elapsed })}
              />
            )}
          </div>
          {s.after && (
            <label className="check">
              <input
                type="checkbox"
                checked={state.done.includes(s.after)}
                onChange={() =>
                  set({ ...state, done: toggle(state.done, s.after) })
                }
              />
              Scène terminée · {b.scenes.find((n) => n.id === s.after)?.title}
            </label>
          )}
          {keys.map((k) => (
            <label key={k} className="check">
              <input
                type="checkbox"
                checked={flags.includes(k)}
                onChange={() => set({ ...state, flags: toggle(flags, k) })}
              />
              {gate(k)}
            </label>
          ))}
        </fieldset>
        <p>
          Les conditions sont simulées à la main. Le délai aléatoire du jeu est
          neutralisé.
        </p>
      </details>
      <p className="caption">
        Crédits {state.credits} · Marchand {state.trade} · Receleur{" "}
        {state.under}{" "}
        {Object.entries(state.routes).map(([k, v]) => " · " + k + " " + v)}
      </p>
      {!ready ? (
        <p role="alert">
          Scène en attente. Vérifiez le délai, la scène précédente et les
          conditions du contexte.
        </p>
      ) : (
        <>
          {s.image && <img className="banner" src={picture(s.image)} alt="" />}
          <h2>{s.title}</h2>
          <p className="story">{s.body}</p>
          <Talk b={context} lines={s.lines} trusted={trusted} />
          {!expired &&
            !answer &&
            !s.choices.some((c) => usable(c, flags, state.goods)) && (
              <p role="alert">
                Aucun choix disponible. Vérifiez le contexte d’essai ou rejouez
                depuis le début.
              </p>
            )}
          {!expired && !answer && b.cards.some((o) => o.agent) && (
            <>
              <Combo
                label="Demander conseil"
                options={options(b.cards.filter((o) => o.agent))}
                value={advisor}
                set={choose}
                blank="Aucun agent"
              />
              {agent && (
                <div className="talk">
                  <Avatar c={agent} />
                  <p>
                    {recommended
                      ? spoken(
                          agent,
                          "Je choisirais « " + recommended.label + " »",
                        )
                      : "Je ne vois aucune option accessible."}
                  </p>
                </div>
              )}
            </>
          )}
          {expired ? (
            <p>
              <Hourglass /> {s.timeout || "Le délai est écoulé."}
            </p>
          ) : c ? (
            <article>
              <small>Votre choix</small>
              <h3>{c.label}</h3>
              <p className="story">{c.result}</p>
              <Talk
                b={learn(context, c.learn)}
                lines={c.lines}
                trusted={trusted}
              />
              {agent && response && (
                <div className="talk simulated">
                  <Avatar c={agent} />
                  <div>
                    <small>Réaction simulée · {agent.name}</small>
                    <p>{response}</p>
                  </div>
                </div>
              )}
              <p className="accent">{effects(c)}</p>
              {c.learn.map((item) => (
                <p key={item.id} className="caption">
                  Transmission · {who(b, item.who)} · {item.level}
                </p>
              ))}
              {n ? (
                <button
                  className="primary"
                  onClick={() => {
                    go(n.id);
                    reply("");
                    set({
                      ...state,
                      elapsed: 0,
                      seconds: 0,
                      history: [...state.history, ...c.learn],
                    });
                  }}
                >
                  Suite · {n.title}
                  <ArrowRight />
                </button>
              ) : (
                <p>Fin du parcours</p>
              )}
            </article>
          ) : (
            s.choices.map((a) => {
              const ok = usable(a, flags, state.goods);
              if (!ok && a.hidden) return null;
              return (
                <button
                  key={a.id}
                  className="block"
                  disabled={!ok}
                  onClick={() => take(a)}
                >
                  <span>
                    {a.label}
                    {!ok && (
                      <small>
                        {" "}
                        {allowed(a.need, flags)
                          ? ""
                          : a.need
                              .map((g) => g.map(gate).join(" et "))
                              .join(" ou ")}{" "}
                        {state.goods < a.cost
                          ? " · " + a.cost + " biens requis"
                          : ""}
                      </small>
                    )}
                  </span>
                  {ok ? <ArrowRight /> : <LockKeyhole />}
                </button>
              );
            })
          )}
        </>
      )}
    </div>
  );
}
