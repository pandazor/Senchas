import { useState } from "react";
import { FileText, Plus, LockKeyhole } from "lucide-react";
import { type Desk } from "./WorldForms";
import { Combo, NumberBox, Text } from "./ui";
import { Tick, items } from "./Time";
import {
  newRelic,
  type Relic,
  type Move,
  movements,
  authenticity,
} from "./sagaModel";
import { objectsAt, transfer } from "./relics";
import { snapshot, personName, living, valid } from "./society";
import { dayAt, slots } from "./worldModel";

export function SagaObjects({
  desk: { w, change, book },
  locked,
}: {
  desk: Desk;
  locked: boolean;
}) {
  const [selected, select] = useState(""),
    [act, pick] = useState<Move["act"]>("Don"),
    [to, target] = useState(""),
    [copy, write] = useState("");
  const s = snapshot(w),
    list = objectsAt(w),
    r = list.find((x) => x.id === selected) || list[0],
    choices: [string, string][] = [
      ...s.lives.filter(living).map((l) => [l.who, l.name] as [string, string]),
      ...s.houses
        .filter((h) => h.enabled)
        .map((h) => [h.id, h.name] as [string, string]),
    ];
  for (const a of w.people)
    if (!s.lives.some((l) => l.who === a.who))
      choices.push([
        a.who,
        book.cards.find((c) => c.id === a.who)?.name || "Personnage",
      ]);
  const name = (k: string) =>
    choices.find(([id]) => id === k)?.[1] || personName(s, k);
  const entries = w.log.filter(
    (e) =>
      valid(e) &&
      e.moves?.some((m) => m.object === r?.id || m.copy?.id === r?.id),
  );
  const frozen = locked || w.tick >= slots(w);
  const original = r && w.saga.objects.find((x) => x.id === r.id);
  const editable = original && original.since === w.tick && !frozen;
  function set(data: Partial<Relic>) {
    if (editable)
      change(
        (d) =>
          Object.assign(
            d.saga.objects.find((x) => x.id === r.id)!,
            data,
          ),
        "objet-" + r.id + Object.keys(data)[0],
      );
  }
  const op = r?.lost ? "Redécouverte" : act === "Redécouverte" ? "Don" : act;
  const needs = !["Perte", "Destruction", "Lecture"].includes(op);
  const recipient = choices.some(([id]) => id === to) ? to : "";
  const invalid =
    (needs && !recipient) ||
    (op === "Lecture" && (!r?.holder || r.known.includes(r.holder))) ||
    (op === "Falsification" && !copy.trim()) ||
    (!r?.holder && !recipient && !r?.owner);
  function choose(id: string) {
    select(id);
    pick("Don");
    target("");
    write("");
  }
  return (
    <div className="plotBody">
      <div className="plotList">
        <button
          className="primary"
          disabled={frozen}
          onClick={() => {
            const added = newRelic("Nouvelle pièce", w.tick);
            change((d) => d.saga.objects.push(added));
            choose(added.id);
          }}
        >
          <Plus />
          Créer une pièce
        </button>
        {list.map((x) => (
          <button
            key={x.id}
            aria-pressed={x === r}
            onClick={() => choose(x.id)}
          >
            <b>{x.title || "Sans titre"}</b>
            <small>
              {x.destroyed ? "Détruite" : x.lost ? "Perdue" : name(x.holder)} ·{" "}
              {x.authenticity}
            </small>
          </button>
        ))}
      </div>
      {r ? (
        <div className="wBox storyStack">
          <span className="eyebrow">
            <FileText /> {r.category} · {w.clock} {dayAt(w, r.since)}
          </span>
          {editable ? (
            <>
              <div className="wGrid">
                <Text
                  label="Titre de la pièce"
                  value={r.title}
                  set={(title) => set({ title })}
                />
                <Text
                  label="Nature de la pièce"
                  value={r.category}
                  set={(category) => set({ category })}
                />
                {(
                  [
                    ["creator", "Créateur"],
                    ["owner", "Propriétaire"],
                    ["holder", "Détenteur"],
                  ] as const
                ).map(([field, label]) => (
                  <Combo
                    key={field}
                    label={label}
                    blank="Inconnu"
                    options={choices}
                    value={r[field]}
                    set={(v) => set({ [field]: v })}
                  />
                ))}
                <Combo
                  label="Authenticité"
                  options={items(authenticity)}
                  value={r.authenticity}
                  set={(v) => set({ authenticity: v as Relic["authenticity"] })}
                />
              </div>
              <Text
                label="Contenu apparent"
                value={r.content}
                set={(content) => set({ content })}
                multi
              />
              <Tick
                label="Le contenu apparent est public"
                value={r.public}
                set={(v) => set({ public: v })}
              />
              <Text
                label="Vérité de l’auteur"
                value={r.truth}
                set={(truth) => set({ truth })}
                multi
              />
              <div className="sagaFields">
                {(
                  [
                    ["material", "Matérielle"],
                    ["political", "Politique"],
                    ["sentimental", "Sentimentale"],
                  ] as const
                ).map(([k, label]) => (
                  <NumberBox
                    key={k}
                    label={"Valeur " + label.toLowerCase()}
                    value={r[k]}
                    max={5}
                    set={(v) => set({ [k]: v })}
                  />
                ))}
              </div>
              <div className="wGrid">
                {(["known", "subjects"] as const).map((field) => (
                  <details key={field}>
                    <summary>
                      {field === "known"
                        ? "Qui l’a lue ?"
                        : "Personnes et maisons concernées"}{" "}
                      · {r[field].length}
                    </summary>
                    <div className="storyStack sagaChecks">
                      {choices.map(([id, n]) => (
                        <Tick
                          key={id}
                          label={n}
                          value={r[field].includes(id)}
                          set={(on) =>
                            set({
                              [field]: on
                                ? [...r[field], id]
                                : r[field].filter((x) => x !== id),
                            })
                          }
                        />
                      ))}
                    </div>
                  </details>
                ))}
              </div>
              <small>
                La première avance du temps fige la fiche d’origine. Détenir la
                pièce ne suffit pas pour en connaître le contenu.
              </small>
              <button
                disabled={r.since !== w.tick}
                onClick={() => {
                  change((d) => {
                    d.saga.objects = d.saga.objects.filter(
                      (x) => x.id !== r.id,
                    );
                  });
                  choose("");
                }}
              >
                Retirer cette fiche initiale
              </button>
            </>
          ) : (
            <>
              <h2>{r.title}</h2>
              <p>{r.content}</p>
              <div className="wGrid">
                <small>Créateur · {name(r.creator)}</small>
                <small>Propriétaire · {name(r.owner)}</small>
                <small>Détenteur · {name(r.holder)}</small>
                <small>
                  Lu par ·{" "}
                  {r.public
                    ? "Tout le monde"
                    : r.known.map(name).join(", ") || "Personne"}
                </small>
              </div>
              <small>
                Valeurs sur 5 · Matérielle {r.material} · Politique{" "}
                {r.political} · Sentimentale {r.sentimental}
              </small>
              <details>
                <summary>
                  <LockKeyhole /> Vérité de l’auteur
                </summary>
                <p>{r.truth || "À déterminer"}</p>
              </details>
            </>
          )}
          {r.origin && (
            <button onClick={() => choose(r.origin)}>
              Retrouver la pièce source
            </button>
          )}
          <h3>Parcours de la pièce</h3>
          <small>
            {w.clock} {dayAt(w, r.since)} ·{" "}
            {name(original?.holder || r.creator)}
          </small>
          {entries.flatMap((e) =>
            e
              .moves!.filter((m) => m.object === r.id || m.copy?.id === r.id)
              .map((m) => (
                <div key={e.id} className="row wrap">
                  <span>
                    {w.clock} {e.at} · {m.act} · {name(m.from)}
                    {m.to ? " → " + name(m.to) : ""}
                  </span>
                  {m.copy && m.copy.id !== r.id && (
                    <button onClick={() => choose(m.copy!.id)}>
                      Voir la copie
                    </button>
                  )}
                </div>
              )),
          )}
          {!frozen && !r.destroyed && (
            <>
              <div className="wGrid">
                <Combo
                  label="Mouvement"
                  options={items(
                    movements.filter((v) =>
                      r.lost ? v === "Redécouverte" : v !== "Redécouverte",
                    ),
                  )}
                  value={op}
                  set={(v) => pick(v as Move["act"])}
                />
                {needs && (
                  <Combo
                    label="Destinataire"
                    options={choices}
                    blank="Choisir…"
                    value={recipient}
                    set={target}
                  />
                )}
              </div>
              {op === "Falsification" && (
                <Text label="Nouvelle version" value={copy} set={write} multi />
              )}
              <small>
                Cette intervention utilise une unité du récit. Une copie ou un
                faux crée une nouvelle pièce.
              </small>
              <button
                disabled={invalid}
                onClick={() => {
                  change((d) => transfer(d, r.id, op, recipient, copy));
                  choose(r.id);
                }}
              >
                Consigner le mouvement
              </button>
            </>
          )}
        </div>
      ) : (
        <p>
          Commence par un objet, une lettre ou un contrat. Tu pourras suivre ses
          détenteurs au fil du récit.
        </p>
      )}
    </div>
  );
}
