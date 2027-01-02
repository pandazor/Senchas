import { useState } from "react";
import { ArrowRight, PenLine } from "lucide-react";
import { Combo } from "./ui";
import { pairs, type Desk } from "./WritingRoom";
import { caption } from "./LibraryRoom";
import { words } from "./manuscriptCore";
import type { Page } from "./manuscriptModel";
import {
  actionable,
  adopt,
  blocked,
  consequences,
  currentMark,
  issues,
  makeTasks,
  montage,
  protection,
  withDraft,
  type Range,
} from "./edition";
import {
  styles,
  type Task,
  type Style,
  type Remark,
  type Draft,
} from "./editionModel";
import { ScoreBars } from "./ReadingBoard";
type Args = Pick<Desk, "b" | "change" | "close"> & { go: (k: string) => void };
type Tab = "Comparaison" | "Variantes" | "Conséquences";
type Start = (s: string, style: string, card: Remark, p: Page) => void;
export function Variants({
  b,
  section: p,
  current,
  card,
  locate,
  queue,
  start,
  create,
  back,
}: {
  b: Args["b"];
  section: Page;
  current: Page[];
  card?: Remark;
  locate: (k: string) => void;
  queue: (jobs: Task[]) => void;
  start: Start;
  create: () => void;
  back: () => void;
}) {
  const m = b.manuscript,
    e = m.edition;
  const [scope, setScope] = useState<Range>("scène"),
    [style, select] = useState<Style[]>(["Conservatrice"]),
    [reader, reread] = useState(""),
    [range, frame] = useState<[number, number]>([0, 0]);
  const region = scope === "tome" && e.mode !== "C" ? "scène" : scope;
  const sample = makeTasks(m, card, p, region, style, [], undefined, range);
  const protect = protection(m, p);
  const after =
    e.mode === "C" ? e.profiles.find((a) => a.id === reader) : undefined;
  if (
    !card ||
    !actionable(card) ||
    !card.text.trim() ||
    card.stamp !== currentMark(m, card.target)
  )
    return (
      <div className="row wrap">
        <p className="fill">
          Pour préparer une variante, partez d’une observation à traiter sur la
          version actuelle.
        </p>
        <button onClick={back}>Choisir une fiche</button>
        <button onClick={create}>Nouvelle remarque</button>
      </div>
    );
  return (
    <div className="nvLine nvPile">
      <div className="row wrap">
        <strong className="fill">{card.text}</strong>
        <button className="subtle" onClick={back}>
          Modifier la fiche
        </button>
      </div>
      {card.instruction && <p>{card.instruction}</p>}
      {protect && <p className="edProtect">À préserver · {protect}</p>}
      <div className="row wrap">
        <div className="fill">
          <Combo
            label="Scène à retravailler"
            options={current.map((q) => [q.id, q.title])}
            value={p.id}
            set={(id) => {
              locate(id);
              frame([0, 0]);
            }}
          />
        </div>
        {e.mode !== "A" && (
          <Combo
            label="Étendue de la révision"
            options={pairs(
              e.mode === "C"
                ? ["passage", "scène", "chapitre", "tome"]
                : ["passage", "scène", "chapitre"],
            )}
            value={region}
            set={(v) => setScope(v as Range)}
          />
        )}
      </div>
      {e.mode !== "A" && (
        <>
          {region === "passage" && (
            <label>
              Sélectionnez les mots à reprendre
              <textarea
                className="edBody"
                key={p.id}
                readOnly
                value={p.text}
                onSelect={(ev) =>
                  frame([
                    ev.currentTarget.selectionStart,
                    ev.currentTarget.selectionEnd,
                  ])
                }
              />
              <small>{range[1] - range[0]} caractères sélectionnés</small>
            </label>
          )}
          <div className="row wrap edStyles">
            {styles.map((s) => (
              <label key={s}>
                <input
                  type="checkbox"
                  checked={style.includes(s)}
                  onChange={() =>
                    select((a) =>
                      a.includes(s) ? a.filter((x) => x !== s) : a.concat(s),
                    )
                  }
                />
                {s}
              </label>
            ))}
          </div>
          {e.mode === "C" && (
            <Combo
              label="Après chaque variante"
              value={reader}
              blank="Attendre ma décision"
              options={e.profiles.map((a) => [
                a.id,
                "Double lecture · " + a.name,
              ])}
              set={reread}
            />
          )}
          <small>
            Scènes à traiter · {new Set(sample.map((j) => j.page)).size}. Envois
            prévus · {after ? "jusqu’à " + 3 * sample.length : sample.length}.
            Les scènes validées ou occupées sont exclues. L’assistant reçoit la
            remarque, la consigne et les éléments autorisés de la scène.
          </small>
          {style.includes("Personnalisée") && !card.instruction.trim() && (
            <strong className="nvWarning">
              Écrivez la consigne personnalisée sur la fiche.
            </strong>
          )}
        </>
      )}
      <div className="row wrap">
        {e.mode !== "A" && (
          <button
            className="primary"
            disabled={
              !sample.length ||
              !!e.queue.length ||
              (style.includes("Personnalisée") && !card.instruction.trim())
            }
            onClick={() =>
              queue(
                after ? sample.map((t) => ({ ...t, reread: after })) : sample,
              )
            }
          >
            Préparer les variantes
          </button>
        )}
        <button
          disabled={blocked(m, p)}
          onClick={() => start(p.text, "Manuelle", card, p)}
        >
          <PenLine />
          Écrire ma variante
        </button>
      </div>
    </div>
  );
}
export function Assembly({
  b,
  change,
  source: p,
  draft: d,
  card,
  start,
  navigate,
  go,
  close,
}: Args & {
  source: Page;
  draft: Draft;
  card: Remark;
  start: Start;
  navigate: (t: Tab) => void;
}) {
  const m = b.manuscript,
    e = m.edition,
    waiting = d.decision === "En attente",
    problems = issues(b, d);
  const others = e.drafts.filter(
    (x) => x.page === d.page && x.id !== d.id && x.original === d.original,
  );
  const versions = [d.original, d.text, ...others.map((v) => v.text)];
  const [chosen, set] = useState<number[]>([]);
  const max = Math.max(...versions.map((t) => t.split(/\n\s*\n/).length));
  const choices = Array.from({ length: max }, (_, i) => chosen[i] ?? 1);
  const result = montage(versions, choices);
  const update = (patch: Partial<Draft>) =>
    change(
      (x) => {
        Object.assign(
          x.edition.drafts.find((a) => a.id === d.id)!,
          patch,
        );
      },
      d.id + Object.keys(patch)[0],
    );
  return (
    <>
      <small>
        {caption(m, p)} · {d.model} · {d.decision}
      </small>
      <div className="litPair">
        <div>
          <small>Original · {words(d.original)} mots</small>
          <p className="litProse">{d.original}</p>
        </div>
        <label>
          Texte proposé · {words(d.text)} mots
          <textarea
            className="edBody"
            readOnly={!waiting}
            value={d.text}
            onChange={(event) => {
              set([]);
              update({ text: event.target.value });
            }}
          />
        </label>
      </div>
      {waiting && (
        <details>
          <summary>Composer un montage par paragraphe</summary>
          <p>
            Vérifiez les raccords si les versions changent l’ordre des
            paragraphes. Un emplacement vide retire le paragraphe.
          </p>
          {choices.map((v, i) => (
            <div className="edMix" key={i}>
              <Combo
                label={"Paragraphe " + (i + 1)}
                options={[
                  "Original",
                  d.style,
                  ...others.map((o) => o.style),
                ].map((s, k) => [String(k), k + " · " + s])}
                value={String(v)}
                set={(val) => set(choices.map((x, j) => (j === i ? +val : x)))}
              />
              <p>{versions[v]?.split(/\n\s*\n/)[i] || "Emplacement vide"}</p>
            </div>
          ))}
          <button
            disabled={
              !result.trim() || result === d.text || p.text !== d.original
            }
            onClick={() => start(result, "Montage", card, p)}
          >
            Garder ce montage à part
          </button>
        </details>
      )}
      {waiting &&
        problems.map((msg) => (
          <p className="nvWarning" key={msg}>
            {msg}
          </p>
        ))}
      {waiting && !actionable(card) && (
        <p className="nvWarning">
          Cette fiche est classée. Rouvrez-la pour adopter un montage.
        </p>
      )}
      <div className="row wrap">
        <button onClick={() => navigate("Comparaison")}>
          Lire à l’aveugle
        </button>
        <button onClick={() => navigate("Conséquences")}>
          Vérifier la suite
        </button>
        {d.decision !== "Adoptée" && (
          <button
            onClick={() =>
              update({ decision: waiting ? "Écartée" : "En attente" })
            }
          >
            {waiting ? "Écarter" : "Reprendre"}
          </button>
        )}
        {waiting && (
          <button
            disabled={
              !!problems.length || !actionable(card) || !!e.queue.length
            }
            className="primary"
            onClick={() => {
              let ok = false;
              change((x) => {
                ok = adopt({ ...b, manuscript: x }, d);
              });
              if (ok) {
                go(p.id);
                close();
              }
            }}
          >
            Adopter ce montage
          </button>
        )}
      </div>
      <small>
        Votre décision porte uniquement sur cette scène. La version précédente
        reste disponible dans Versions.
      </small>
    </>
  );
}
export function Comparison({
  m,
  draft,
  open,
}: {
  m: Args["b"]["manuscript"];
  draft: Draft;
  open: () => void;
}) {
  const results = m.edition.readings.filter((r) => r.draft === draft.id);
  const originals = results.filter((r) => r.side === "initial").reverse();
  return (
    <>
      {!originals.length && (
        <p>
          Les résultats apparaîtront ici après la première lecture. Vous pouvez
          aussi comparer les textes vous-même.
        </p>
      )}
      {originals.map((a) => {
        const c = results.find(
          (r) => r.side === "montage" && r.pair === a.pair,
        );
        const actual = currentMark(m, a.target),
          changed = currentMark(withDraft(m, draft), a.target);
        const stale =
          (draft.decision !== "Adoptée" && a.stamp !== actual) ||
          (!!c && c.stamp !== changed);
        return (
          <article className="nvLine nvPile" key={a.id}>
            <div className="row wrap">
              <strong className="fill">
                {a.profile.name} · {a.model}
              </strong>
              <small className={stale ? "nvWarning" : ""}>
                {stale
                  ? "Ancienne comparaison"
                  : c
                    ? "Deux lectures"
                    : "Seconde lecture en attente"}
              </small>
            </div>
            <div className="litPair">
              <div>
                <h3>Original · mystère {a.mystere}</h3>
                <p>{a.avis}</p>
              </div>
              {c && (
                <div>
                  <h3>Montage · mystère {c.mystere}</h3>
                  <p>{c.avis}</p>
                </div>
              )}
            </div>
            <ScoreBars
              a={a.notes}
              b={c?.notes}
              label="Original"
              other="Montage"
            />
          </article>
        );
      })}
      <button onClick={open}>Revenir au montage</button>
    </>
  );
}
export function Impacts({
  m,
  change,
  draft,
  open,
  note,
}: {
  m: Args["b"]["manuscript"];
  change: Args["change"];
  draft: Draft;
  open: (id: string) => void;
  note: (id: string, text: string) => void;
}) {
  const impact = consequences(m, draft);
  return (
    <>
      <h3>
        Points à vérifier ·{" "}
        {impact.filter((i) => !draft.follow.includes(i.key)).length} sur{" "}
        {impact.length}
      </h3>
      <p>
        Les liens de la bible, les révélations, les prérequis, les fils et les
        prochaines réactions des personnages donnent des pistes. Cochez après
        relecture. Une modification de la scène rouvre le point.
      </p>
      {!impact.length && (
        <small>
          Aucun lien direct détecté. Relisez aussi les allusions implicites.
        </small>
      )}
      {impact.map(({ page, reason, key }, i) => {
        const q = m.pages.find((p) => p.id === page)!;
        return (
          <div key={i} className="nvLine nvPile">
            <small>{caption(m, q)}</small>
            <label>
              <input
                type="checkbox"
                checked={draft.follow.includes(key)}
                onChange={() =>
                  change((x) => {
                    const d = x.edition.drafts.find((y) => y.id === draft.id)!;
                    d.follow = d.follow.includes(key)
                      ? d.follow.filter((k) => k !== key)
                      : d.follow.concat(key);
                  })
                }
              />{" "}
              {reason}
            </label>
            <details>
              <summary>Lire le passage</summary>
              <p className="litProse">{q.text}</p>
            </details>
            <div className="row wrap">
              <button onClick={() => note(q.id, reason)}>
                Créer une fiche de suivi
              </button>
              <button className="subtle" onClick={() => open(q.id)}>
                Ouvrir la scène <ArrowRight />
              </button>
            </div>
          </div>
        );
      })}
    </>
  );
}
