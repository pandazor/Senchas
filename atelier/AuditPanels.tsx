import { useState } from "react";
import { Combo, Text, NumberBox } from "./ui";
import { pairs } from "./WritingRoom";
import {
  decide,
  flag,
  historyAt,
  ageAt,
  localStyle,
  newFact,
  pending,
  threads,
  titleOf,
  topic,
  uid,
  type Finding,
} from "./continuity";
import {
  families,
  genres,
  modes,
  flow,
  resolutions,
  assistants,
  dials,
  type Thread,
  type Fact,
} from "./pressModel";
import { sequence } from "./manuscriptCore";
import type { PressProps } from "./PressRoom";
import { blocked } from "./edition";
import { groups } from "./edition";

export function Alerts({
  desk,
  items,
  style = false,
}: {
  desk: PressProps;
  items: Finding[];
  style?: boolean;
}) {
  const { m, change, revise, go, schedule } = desk;
  const [category, filter] = useState(""),
    [status, show] = useState("À traiter"),
    [key, choose] = useState("");
  const list = items.filter(
    (f) =>
      (!category || f.family === category) &&
      (status === "Toutes" || pending(f) === (status === "À traiter")),
  );
  const f = list.find((f) => f.id === key) || list[0],
    p = m.pages.find((p) => p.id === f?.page);
  function evidence(id: string, quote: string, label: string) {
    const src = m.pages.find((q) => q.id === id);
    const i = quote && src ? src.text.indexOf(quote) : -1;
    return (
      <div className="prEvidence">
        <div className="eyebrow">{label}</div>
        <b>{titleOf(m, id)}</b>
        {src && (
          <>
            <blockquote>
              {i >= 0 ? (
                <>
                  {i > 98 && "…"}
                  {src.text.slice(Math.max(0, i - 98), i)}
                  <mark>{quote}</mark>
                  {src.text.slice(i + quote.length, i + quote.length + 115)}
                  {src.text.length > i + quote.length + 115 && "…"}
                </>
              ) : (
                src.text.slice(0, 320)
              )}
            </blockquote>
            {i < 0 && quote && <small>Ancienne citation · {quote}</small>}
            <button onClick={() => go(id)}>Ouvrir cette scène</button>
          </>
        )}
      </div>
    );
  }
  return (
    <div className="edColumns">
      <div className="nvPile">
        <Combo
          label="Famille"
          options={pairs(style ? assistants : families)}
          value={category}
          blank="Toutes les familles"
          set={filter}
        />
        <Combo
          label="Suivi"
          options={pairs(["À traiter", "Arbitrées", "Toutes"])}
          value={status}
          set={show}
        />
        <strong>
          {list.length} point(s) sur {items.length}
        </strong>
        <div className="edCards">
          {list.map((v) => (
            <button
              key={v.id}
              aria-pressed={v === f}
              onClick={() => choose(v.id)}
            >
              <small>
                {v.family} · {v.decision?.state || "À vérifier"}
              </small>
              <span>{v.message.slice(0, 125)}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="nvPile">
        {f ? (
          <>
            <div className="eyebrow">
              {f.family} · {f.type}
            </div>
            <h3>{f.message}</h3>
            <div className={f.before ? "prPair" : ""}>
              {f.before && evidence(f.before, f.prior, "Premier repère")}
              {evidence(f.page, f.quote, "À contrôler")}
            </div>
            <Text
              label="Justification ou piste de correction"
              multi
              value={f.decision?.note || ""}
              set={(note) =>
                change(
                  (x) => decide(x, f, f.decision?.state || "À vérifier", note),
                  "note" + f.id,
                )
              }
            />
            <Combo
              label="Décision"
              options={pairs(resolutions)}
              value={f.decision?.state || "À vérifier"}
              set={(state) =>
                change((x) =>
                  decide(
                    x,
                    f,
                    state as (typeof resolutions)[number],
                    f.decision?.note || "",
                  ),
                )
              }
            />
            <small>
              Une décision classée rejoint « Arbitrées ». Modifier un passage
              concerné rouvre la vérification.
            </small>
            {p && (
              <div className="row wrap">
                <button
                  className="primary"
                  onClick={() => {
                    let id = "";
                    change((x) => {
                      id = flag(x, f).id;
                    });
                    revise(id);
                  }}
                >
                  Créer une fiche de révision
                </button>
                {m.press.mode !== "A" && !style && (
                  <button
                    disabled={
                      !!m.press.queue.length ||
                      blocked(m, p) ||
                      p.text.length > 6600
                    }
                    onClick={() =>
                      schedule("Raccords", p.id, f.message, f.before)
                    }
                  >
                    Proposer trois raccords
                  </button>
                )}
              </div>
            )}
            {!style && (
              <small>
                Raccords IA sur une scène modifiable de 6 600 caractères
                maximum. Les justifications restent privées.
              </small>
            )}
          </>
        ) : (
          <div className="prEvidence">
            <h3>Aucun point dans cette sélection</h3>
            <p>
              Les contrôles locaux comparent les repères renseignés, les
              citations et les liens de la bible. Une relecture reste utile pour
              les sous-entendus.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export function History({ desk }: { desk: PressProps }) {
  const { m, b, change, page, options, pick } = desk,
    x = m.press;
  const [who, as] = useState(() => topic(page)),
    [until, when] = useState<number | undefined>(),
    [active, set] = useState("");
  const subject = who || topic(page),
    date = until ?? page.at ?? Infinity;
  const names = [
    ...new Set([
      subject,
      ...x.facts.map((f) => f.subject),
      ...b.cards.map((c) => c.name),
      ...m.studio.entries.map((e) => e.title),
      ...sequence(m).flatMap((q) => q.cast.map((a) => a.name)),
    ]),
  ]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "fr"));
  const events = historyAt(b, subject, date, page.path);
  const age = ageAt(b.clock, events, date);
  const facts = x.facts.filter((f) => f.subject === subject || f.id === active);
  const fact = facts.find((f) => f.id === active) || facts[0];
  const patch = (val: Partial<Fact>) =>
    change(
      (d) => {
        Object.assign(
          d.press.facts.find((r) => r.id === fact.id)!,
          val,
        );
      },
      fact.id + Object.keys(val)[0],
    );
  const scene = m.pages.find((p) => p.id === fact?.page);
  return (
    <>
      <div className="prPair">
        <Combo
          label="Personnage, objet, lieu ou organisation"
          value={subject}
          set={(v) => {
            as(v);
            set("");
          }}
          options={pairs(names)}
        />
        <Combo
          label="Jusqu’à la scène"
          value={page.id}
          options={options}
          set={(v) => {
            pick(v);
            when(undefined);
          }}
        />
      </div>
      <div className="edColumns">
        <div className="nvPile">
          <div className="row wrap">
            <NumberBox
              label="Date du récit"
              min={-1000000000}
              max={1000000000}
              value={Number.isFinite(date) ? date : 0}
              set={when}
            />
            <button onClick={() => when(Infinity)}>Toute la vie</button>
          </div>
          <h3>
            {subject} · {events.length} repères
            {age !== undefined &&
              " · " +
                age +
                " an" +
                (age > 1 ? "s" : "") +
                (b.clock === "Jour" ? " (365 jours par an)" : "")}
          </h3>
          <small>
            {Number.isFinite(date) ? "Jusqu’à " + date : "Toutes dates"} · dates
            de la chronologie, y compris les retours en arrière. Les faits non
            datés restent dans le registre.
          </small>
          <div className="prHistory">
            {events.map((v, i) => (
              <div key={i}>
                <small>
                  {v.at} · {v.kind}
                </small>
                <strong>{v.label}</strong>
                <p>{v.value}</p>
                {v.page && (
                  <button onClick={() => desk.go(v.page)}>Source</button>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="nvPile">
          <div className="row wrap">
            <h3 className="fill">Registre de continuité</h3>
            <button
              onClick={() => {
                const f = { ...newFact(page), subject };
                change((d) => d.press.facts.unshift(f));
                set(f.id);
              }}
            >
              Ajouter un repère
            </button>
          </div>
          <small>
            Pour comparer deux passages, reprenez le même sujet, la même famille
            et la même propriété. « Évolution » remplace la valeur précédente.
            Les croyances et les mensonges restent distincts des faits. Un
            repère « Naissance » daté permet de calculer l’âge en mode Jour ou
            Année.
          </small>
          {fact && (
            <>
              <Combo
                label="Repère à modifier"
                options={facts.map((f) => [
                  f.id,
                  f.attribute + " · " + f.value,
                ])}
                value={fact.id}
                set={set}
              />
              <Combo
                label="Scène source"
                options={options}
                value={fact.page}
                set={(page) => patch({ page })}
              />
              <div className="prPair">
                <Text
                  label="Sujet"
                  value={fact.subject}
                  set={(v) => {
                    set(fact.id);
                    as(v);
                    patch({ subject: v });
                  }}
                />
                <Combo
                  label="Famille du repère"
                  value={fact.family}
                  options={pairs(families)}
                  set={(v) => patch({ family: v as Fact["family"] })}
                />
                <Text
                  label="Propriété"
                  placeholder="Lieu de naissance"
                  value={fact.attribute}
                  set={(attribute) => patch({ attribute })}
                />
                <Text
                  label={
                    fact.kind === "Délai minimum"
                      ? "Nombre d’unités requises"
                      : "Valeur"
                  }
                  value={fact.value}
                  set={(value) => patch({ value })}
                />
                <Combo
                  label="Nature"
                  value={fact.kind}
                  options={pairs(modes)}
                  set={(v) => patch({ kind: v as Fact["kind"] })}
                />
                <label>
                  Date connue ou apprise
                  <input
                    type="number"
                    placeholder={String(scene?.at ?? "Non daté")}
                    value={fact.learned ?? ""}
                    onChange={(ev) =>
                      patch({
                        learned:
                          ev.target.value === ""
                            ? undefined
                            : Math.trunc(+ev.target.value),
                      })
                    }
                  />
                </label>
              </div>
              <details>
                <summary>Lire la source pour copier un extrait</summary>
                <p className="litProse">{scene?.text}</p>
              </details>
              <Text
                label="Citation exacte"
                value={fact.quote}
                set={(quote) => patch({ quote })}
              />
              <button
                className="danger"
                onClick={() => {
                  change((d) => {
                    d.press.facts = d.press.facts.filter(
                      (f) => f.id !== fact.id,
                    );
                  });
                  set("");
                }}
              >
                Retirer ce repère
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
export function Arcs({ desk }: { desk: PressProps }) {
  const { m, change, options, page } = desk,
    all = threads(m),
    chapters = groups(m),
    [chosen, set] = useState("");
  const t = all.find((h) => h.id === chosen) || all[0];
  const patch = (data: Partial<Thread>) =>
    change(
      (d) => {
        const target = d.press.plots.find((h) => h.id === t.id);
        if (target) Object.assign(target, data);
        else d.press.plots.push({ ...t, ...data });
      },
      t.id + Object.keys(data)[0],
    );
  const at = (id: string) =>
    chapters.findIndex((g) => g.id === id || g.pages.some((q) => q.id === id));
  const pct = (n: number) =>
    (Math.max(0, n) * 100) / Math.max(1, chapters.length - 1) + "%";
  return (
    <>
      <div className="row wrap">
        <h3 className="fill">Promesses du récit</h3>
        <button
          onClick={() => {
            const id = uid();
            change((d) =>
              d.press.plots.unshift({
                id,
                title: "Nouveau fil",
                start: page.id,
                end: "",
                category: "Mystère",
                status: "En cours",
              }),
            );
            set(id);
          }}
        >
          Ajouter un fil
        </button>
      </div>
      <small>
        ● Introduction · ◆ Résolution · ◇ Fin ouverte · ? À vérifier · ·
        Sélectionnez une ligne pour régler ses jalons.
      </small>
      <div className="prArcs">
        <div>
          <small>{chapters.length} chapitres</small>
          <span>
            {chapters.map((c, i) =>
              !i || c.tome !== chapters[i - 1].tome ? (
                <small key={c.id} style={{ left: pct(i) }}>
                  {c.tome.split(" · ")[0] || "Début"}
                </small>
              ) : null,
            )}
          </span>
        </div>
        {all.map((v) => {
          const a = at(v.start),
            z = at(v.end);
          return (
            <button key={v.id} aria-pressed={t === v} onClick={() => set(v.id)}>
              <b>{v.title}</b>
              <span>
                <i
                  style={{
                    left: pct(a),
                    right:
                      z >= 0
                        ? 100 -
                          (z * 100) / Math.max(1, chapters.length - 1) +
                          "%"
                        : "0%",
                  }}
                >
                  <em>●</em>
                  <em>
                    {v.status === "Fin ouverte" ? "◇" : z >= 0 ? "◆" : "?"}
                  </em>
                </i>
              </span>
            </button>
          );
        })}
      </div>
      {t && (
        <>
          <div className="prPair">
            <Text
              label="Titre du fil"
              value={t.title}
              set={(title) => patch({ title })}
            />
            <Combo
              label="Nature du fil"
              value={t.category}
              set={(v) => patch({ category: v as Thread["category"] })}
              options={pairs(genres)}
            />
            <Combo
              label="Introduction"
              value={t.start}
              set={(start) => patch({ start })}
              options={options}
            />
            <Combo
              label="Résolution"
              blank="Sans résolution"
              value={t.end}
              set={(end) =>
                patch({ end, status: end ? "Résolue" : "En cours" })
              }
              options={options}
            />
            <Combo
              label="État du fil"
              value={t.status}
              set={(status) => patch({ status: status as Thread["status"] })}
              options={pairs(flow)}
            />
            {m.press.plots.some((x) => x.id === t.id) && (
              <button
                onClick={() =>
                  change((d) => {
                    d.press.plots = d.press.plots.filter((r) => r.id !== t.id);
                  })
                }
              >
                {m.studio.entries.some((v) => v.id === t.id)
                  ? "Revenir à la bible"
                  : "Retirer ce fil"}
              </button>
            )}
          </div>
          <small>
            Les jalons éditoriaux sont indépendants de la bible. Une fin ouverte
            reste un choix de l’auteur.
          </small>
        </>
      )}
    </>
  );
}

export function Corrector({ desk }: { desk: PressProps }) {
  const { m, change } = desk,
    x = m.press;
  const items = sequence(m).flatMap((p) => localStyle(m, p));
  return (
    <>
      <h3>Préserver la voix de l’auteur</h3>
      <div className="row wrap">
        {assistants.map((v) => (
          <label key={v}>
            <input
              type="checkbox"
              checked={x.assistants.includes(v)}
              onChange={() =>
                change((d) => {
                  const a = d.press.assistants;
                  if (a.includes(v)) a.splice(a.indexOf(v), 1);
                  else a.push(v);
                })
              }
            />
            {v}
          </label>
        ))}
      </div>
      <details>
        <summary>Voix et dictionnaire · consignes du correcteur IA</summary>
        <div className="prPair">
          {dials.map((v, i) => (
            <label key={v}>
              {v} · {x.dials[i]} %
              <input
                type="range"
                min={0}
                max={100}
                value={x.dials[i]}
                onChange={(e) =>
                  change((d) => {
                    d.press.dials[i] = +e.target.value;
                  }, "dial" + i)
                }
              />
            </label>
          ))}
        </div>
        <Text
          multi
          label="Mots protégés · un par ligne"
          value={x.dictionary}
          set={(v) =>
            change((d) => {
              d.press.dictionary = v;
            }, "dict")
          }
        />
      </details>
      <small>
        Hors ligne, ces indices de forme invitent à relire le texte. Pour une
        correction détaillée sur les axes cochés, ouvrez Assistants. Chaque
        correction reste une variante.
      </small>
      <Alerts desk={desk} items={items} style />
    </>
  );
}
