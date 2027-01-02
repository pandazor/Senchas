import { useEffect, useState } from "react";
import { Modal, Text, NumberBox, Combo } from "./ui";
import { ModelButton } from "./WorldAI";
import { needsPreview } from "./inference";
import { SessionAccess } from "./Connection";
import { type Desk, pairs, Preview, useRequest } from "./WritingRoom";
import { voices, type Voice } from "./manuscriptModel";
import { caption } from "./LibraryRoom";
import { directions, dials, type Revision } from "./literaryModel";
import {
  planJobs,
  workload,
  taskIssue,
  workRequest,
  finishJob,
  workable,
  acceptEdit,
  memorize,
  scopes,
  stamp,
  type Scope,
} from "./literature";
import { words, lines } from "./manuscriptCore";

type Args = Desk & { saved: boolean; range: [number, number] };
function Compare({
  b,
  change,
  edit: e,
}: Pick<Desk, "b" | "change"> & { edit: Revision }) {
  const m = b.manuscript,
    p = m.pages.find((x) => x.id === e.page);
  const original = e.insert ? "" : e.original.slice(e.start, e.end);
  const old = lines(original),
    next = lines(e.proposed);
  const [selected, select] = useState<number[]>([]);
  const [passage, take] = useState("");
  const combined = Array.from(
    { length: Math.max(old.length, next.length) },
    (_, i) => (selected.includes(i) ? old[i] : next[i]),
  )
    .filter(Boolean)
    .join("\n\n");
  const text = selected.length ? combined : e.proposed;
  const ready = p && workable(p, e);
  const [message, tell] = useState("");
  return (
    <section className="nvPile">
      <strong>
        {p ? caption(m, p) : "Scène retirée"} · {e.model}
      </strong>
      {!ready && (
        <span role="alert">
          Source modifiée, validée ou indisponible. La variante reste
          consultable.
        </span>
      )}
      {e.flag && (
        <p role="alert" className="litProse">
          {e.flag}
        </p>
      )}
      <div className="litPair">
        <div>
          <small>
            {e.insert
              ? "Interlude après cette scène"
              : "Original · " + words(original) + " mots"}
          </small>
          <p className="litProse">{e.insert ? e.original : original}</p>
        </div>
        <div>
          <Text
            label={"Variante · " + words(text) + " mots"}
            multi
            value={e.proposed}
            set={(v) => {
              select([]);
              change(
                (d) =>
                  (d.studio.edits.find((x) => x.id === e.id)!.proposed = v),
                e.id,
              );
            }}
          />
        </div>
      </div>
      <details>
        <summary>Choisir les paragraphes · {selected.length} écartés</summary>
        <p>
          Décochez une ligne pour reprendre le paragraphe d’origine au même
          rang, s’il existe. Vérifiez le montage avant de l’insérer.
        </p>
        {Array.from({ length: Math.max(old.length, next.length) }, (_, i) => (
          <label className="litRow" key={i}>
            <input
              type="checkbox"
              checked={!selected.includes(i)}
              onChange={() =>
                select((list) =>
                  list.includes(i)
                    ? list.filter((k) => k !== i)
                    : list.concat(i),
                )
              }
            />
            {next[i] || "Supprimer le paragraphe " + (i + 1)}
          </label>
        ))}
        <h3>Montage retenu</h3>
        <p className="litProse">{text}</p>
      </details>
      {p && (
        <details>
          <summary>Isoler une invention</summary>
          <Text
            label="Fait à vérifier ou mensonge possible"
            multi
            value={passage}
            set={take}
          />
          <button
            disabled={!passage.trim()}
            onClick={() => {
              change((d) => memorize(d, p, p.title, passage));
              take("");
              tell(
                "Note privée ajoutée à la bible. Choisissez son statut après relecture.",
              );
            }}
          >
            Proposer à la bible
          </button>
          <small>{message}</small>
        </details>
      )}
      <div className="row wrap">
        <button
          className="primary"
          disabled={!ready || !text.trim() || !!e.flag}
          onClick={() => change((d) => acceptEdit(d, { ...e, proposed: text }))}
        >
          {e.insert ? "Insérer la scène" : "Adopter ce montage"}
        </button>
        {e.flag && (
          <button
            onClick={() =>
              change(
                (d) => (d.studio.edits.find((x) => x.id === e.id)!.flag = ""),
              )
            }
          >
            J’ai vérifié cette alerte
          </button>
        )}
        <button
          onClick={() =>
            change(
              (d) =>
                (d.studio.edits = d.studio.edits.filter((x) => x.id !== e.id)),
            )
          }
        >
          Écarter cette variante
        </button>
      </div>
    </section>
  );
}

export function LongWorkshop({ b, p, change, close, saved, range }: Args) {
  const m = b.manuscript,
    s = m.studio,
    job = s.jobs[0];
  const hasRange = range[1] > range[0];
  const [scope, cover] = useState<Scope>(hasRange ? "passage" : "scène");
  const [auto, run] = useState(false),
    [step, tally] = useState(0),
    [chosen, pick] = useState(""),
    [models, assign] = useState<Partial<Record<Voice, string>>>({});
  const { cfg, issue, warn, request, cancel, busy } = useRequest(() =>
    run(false),
  );
  const target = job && m.pages.find((q) => q.id === job.page);
  const problem = job ? taskIssue(m, job) : "";
  const model = (job && models[job.voice]?.trim()) || cfg.model;
  const preview = needsPreview({ ...cfg, model });
  const payload =
    target && model && cfg.model && !problem
      ? workRequest(b, job, model)
      : undefined;
  const canAuto = m.mode === "C" && !preview && !!payload && !problem;
  const blocked = busy || (auto && canAuto);
  const edit =
    s.edits.find((x) => x.id === chosen) ||
    s.edits.find((x) => x.page === p.id) ||
    s.edits[0];
  function stop() {
    run(false);
    cancel();
  }
  function produce() {
    if (!payload || !saved || busy) return;
    void request(payload, (text) => {
      let halt = false;
      change((d) => {
        halt = finishJob({ ...b, manuscript: d }, job, text, model);
      });
      tally(step + 1);
      if (
        halt ||
        s.jobs.length <= 1 ||
        (m.checkpoint && step + 1 >= m.checkpoint)
      )
        run(false);
    });
  }
  useEffect(() => {
    if (auto && !canAuto) {
      run(false);
      return;
    }
    if (!auto || busy || issue || !saved) return;
    const timer = setTimeout(produce, 450);
    return () => clearTimeout(timer);
  });
  const estimate = workload(m, p, scope);
  const available = scopes.filter(
    (t) =>
      (t !== "passage" || hasRange) &&
      (m.mode === "C" || !["tome", "roman"].includes(t)),
  );
  return (
    <Modal title="Étoffer le roman" close={close}>
      <div className="lit nvPile">
        <div className="row wrap">
          <span className="eyebrow">
            {m.mode === "C" ? "C · Romancier autonome" : "B · Coécriture"}
          </span>
          <small className="fill">
            {m.mode === "C"
              ? "Traitez plusieurs scènes, puis relisez chaque variante."
              : "Avancez étape par étape et décidez du texte à garder."}
          </small>
          {!blocked && <ModelButton />}
        </div>
        <fieldset className="nvPile" disabled={blocked || !!job}>
          {!job && (
            <Combo
              label="Étendue"
              options={pairs(available)}
              value={scope}
              set={(v) => cover(v as Scope)}
            />
          )}
          {!job && scope === "passage" && (
            <p className="litProse">{p.text.slice(...range)}</p>
          )}
          <div className="litPair">
            <Combo
              label="Travail demandé"
              options={pairs(directions)}
              value={s.direction}
              set={(v) =>
                change((d) => (d.studio.direction = v as typeof s.direction))
              }
            />
            <NumberBox
              label="Mots visés par scène ou passage"
              value={s.length}
              min={30}
              max={1500}
              set={(v) => change((d) => (d.studio.length = v))}
            />
          </div>
          <details>
            <summary>Réglages de style et consigne</summary>
            {dials.map((name, i) => (
              <label className="litDial" key={name}>
                {name}
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={s.settings[i]}
                  onChange={(ev) => {
                    const value = +ev.target.value;
                    change((d) => (d.studio.settings[i] = value), "style" + i);
                  }}
                />
                {s.settings[i]} %
              </label>
            ))}
            <Text
              label="Indication commune à partager"
              multi
              value={s.instruction}
              placeholder="Maëra élude la question. Faire sentir le malaise sans expliquer son silence."
              set={(v) =>
                change((d) => (d.studio.instruction = v), "directive")
              }
            />
          </details>
          <label>
            <input
              type="checkbox"
              checked={s.pipeline}
              onChange={() => change((d) => (d.studio.pipeline = !s.pipeline))}
            />{" "}
            Faire intervenir les sept assistants
          </label>
          <label>
            <input
              type="checkbox"
              checked={s.collect}
              onChange={() => change((d) => (d.studio.collect = !s.collect))}
            />{" "}
            Relever les faits après chaque chapitre traité
          </label>
          {s.collect && (
            <small>
              Les éléments relevés restent des inventions proposées dans la
              bible. Ils ne modifient jamais automatiquement le Lore.
            </small>
          )}
          {s.pipeline && (
            <small>
              Plan et répliques préparent la narration. Le gardien, le
              correcteur et le critique l’examinent. Le lecteur intervient à la
              fin de chaque chapitre traité.
            </small>
          )}
        </fieldset>
        <details>
          <summary>Modèles des assistants · cette séance d’écriture</summary>
          <fieldset disabled={blocked}>
            <p>
              Laissez vide pour le modèle connecté. Une autre affectation peut
              exiger une nouvelle validation.
            </p>
            {voices.map((v) => (
              <Text
                key={v}
                label={v}
                value={models[v] || ""}
                placeholder={cfg.model}
                set={(value) => assign({ ...models, [v]: value })}
              />
            ))}
          </fieldset>
        </details>
        {m.mode === "C" && (
          <fieldset disabled={blocked} className="nvPile">
            <NumberBox
              label="Pause après ce nombre d’interventions · 0 pour aller au bout"
              value={m.checkpoint}
              max={1000}
              set={(v) => change((d) => (d.checkpoint = v))}
            />
          </fieldset>
        )}
        {!job ? (
          <div className="litEstimate">
            <div className="nvPile" aria-live="polite">
              <strong>
                {estimate.scenes} {estimate.scenes > 1 ? "scènes" : "scène"} ·{" "}
                {estimate.requests}{" "}
                {estimate.requests > 1 ? "requêtes prévues" : "requête prévue"}
              </strong>
              <small>
                {estimate.requests
                  ? "La préparation ne lance aucun envoi. Chaque variante attend votre accord."
                  : "Vérifiez l’étendue, les scènes validées et les variantes en attente."}
              </small>
            </div>
            <button
              className="primary"
              disabled={!estimate.requests}
              onClick={() => {
                warn("");
                change((d) => {
                  planJobs(d, p, scope, range);
                });
              }}
            >
              Préparer la réécriture
            </button>
          </div>
        ) : (
          <section className="nvPile nvLine">
            <div className="row wrap">
              <strong className="fill">
                {job.extract ? "Relevé des faits" : job.voice} · {s.jobs.length}{" "}
                à traiter
              </strong>
              <small>
                {busy
                  ? "Écriture en cours…"
                  : auto
                    ? "Série active"
                    : "En pause"}
              </small>
            </div>
            {target && <p>{caption(m, target)}</p>}
            {problem && <span role="alert">{problem}</span>}
            {payload ? (
              <Preview payload={payload} />
            ) : (
              !cfg.model && (
                <p>
                  Connectez LM Studio pour commencer. Votre travail est
                  conservé.
                </p>
              )
            )}
            {cfg.model && <SessionAccess stop={stop} />}
            <div className="row wrap">
              {blocked ? (
                <button onClick={stop}>Mettre en pause</button>
              ) : (
                <>
                  {payload && (
                    <button
                      className="primary"
                      disabled={!saved}
                      onClick={produce}
                    >
                      {issue ? "Réessayer cet envoi" : "Envoyer cette étape"}
                    </button>
                  )}
                  {canAuto && (
                    <button
                      disabled={!saved}
                      onClick={() => {
                        warn("");
                        tally(0);
                        run(true);
                      }}
                    >
                      Lancer la série
                    </button>
                  )}
                  <button
                    onClick={() => {
                      warn("");
                      change((d) => d.studio.jobs.shift());
                    }}
                  >
                    Passer cette étape
                  </button>
                  <button
                    onClick={() => {
                      warn("");
                      change((d) => (d.studio.jobs = []));
                    }}
                  >
                    Vider le parcours
                  </button>
                </>
              )}
            </div>
            {m.mode === "C" && preview && (
              <small>
                Les envois automatiques nécessitent la confiance pour ce modèle.
                Le parcours est sauvegardé, le lancement reste manuel.
              </small>
            )}
          </section>
        )}
        {issue && <span role="alert">{issue}</span>}
        {!!s.notes.length && (
          <details>
            <summary>Carnet des assistants · {s.notes.length}</summary>
            {[...s.notes].reverse().map((n, i) => {
              const q = m.pages.find((x) => x.id === n.page);
              return (
                <details key={i}>
                  <summary>
                    {q?.title} · {n.voice} · {n.model}{" "}
                    {(!q || n.stamp !== stamp(q)) && "· version antérieure"}
                  </summary>
                  <p className="litProse">{n.text}</p>
                </details>
              );
            })}
          </details>
        )}
        {edit && !blocked && (
          <>
            <Combo
              label={"Variantes à relire · " + s.edits.length}
              options={s.edits.map((e) => {
                const x = m.pages.find((q) => q.id === e.page);
                return [
                  e.id,
                  (e.flag ? "⚠ " : "") + (x ? caption(m, x) : "Source absente"),
                ];
              })}
              value={edit.id}
              set={pick}
            />
            <Compare key={edit.id} b={b} change={change} edit={edit} />
          </>
        )}
      </div>
    </Modal>
  );
}
