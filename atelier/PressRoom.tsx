import { useEffect, useRef, useState } from "react";
import { Modal, Combo, NumberBox } from "./ui";
import { Preview, pairs, useRequest, type Desk } from "./WritingRoom";
import { SessionAccess } from "./Connection";
import { needsPreview } from "./inference";
import { ModelButton } from "./WorldAI";
import { sequence, ancestors } from "./manuscriptCore";
import type { Page, Manuscript } from "./manuscriptModel";
import { audit, pending, titleOf } from "./continuity";
import { plan, finish, available, imprint, requestBody } from "./pressAI";
import { promos, type Job } from "./pressModel";
import { addRemark } from "./edition";
import { Alerts, History, Arcs, Corrector } from "./AuditPanels";
import { Layout, Publish, Proof } from "./BookPanels";
import "./press.css";
const tabs = [
  "Cohérence",
  "Mémoire",
  "Intrigues",
  "Correction",
  "Épreuve",
  "Assistants",
  "Composition",
  "Publication",
] as const;
type Tab = (typeof tabs)[number];
type Entry = Desk & {
  go: (id: string) => void;
  revise: (id: string) => void;
  saved: boolean;
};
export type PressProps = Entry & {
  m: Manuscript;
  page: Page;
  options: [string, string][];
  pick: (id: string) => void;
  schedule: (
    kind: Job["kind"],
    target?: string,
    focus?: string,
    reference?: string,
  ) => void;
};
export function PressRoom(props: Entry) {
  const { b, change, go, close, saved } = props,
    m = b.manuscript,
    x = m.press,
    seq = sequence(m);
  const [tab, view] = useState<Tab>("Cohérence"),
    [id, pick] = useState(props.p.id),
    [auto, run] = useState(false),
    [step, tally] = useState(0),
    [scope, setScope] = useState(""),
    [chosen, choose] = useState(""),
    [kind, setKind] = useState<string>("Audit");
  const page =
    seq.find((q) => q.id === id) ||
    seq.find((q) => ancestors(m, q).some((a) => a.id === id)) ||
    seq[0];
  const options: [string, string][] = seq.map((p, i) => [
    p.id,
    i + 1 + " · " + titleOf(m, p.id),
  ]);
  const issues = audit(b),
    left = issues.filter(pending).length;
  const { cfg, busy, cancel, request, warn, issue } = useRequest(
    () => run(false),
    x.queue[0]?.kind === "Correction"
      ? "correction"
      : x.queue[0]?.kind === "Lecture" || x.queue[0]?.kind === "Audit"
        ? "lecture"
        : "ecriture",
  );
  const head = useRef<HTMLDivElement>(null);
  const job = x.queue[0],
    problem = job ? available(m, job) : "",
    payload =
      job && !problem && cfg.model ? requestBody(m, job, cfg.model) : undefined;
  const canAuto = !!payload && x.mode === "C" && !needsPreview(cfg),
    locked = auto || busy;
  function pause() {
    run(false);
    cancel();
  }
  function jump(t: Tab) {
    view(t);
    head.current?.closest("dialog")?.scrollTo(0, 0);
  }
  function schedule(
    action: Job["kind"],
    target = "",
    focus = "",
    reference = "",
  ) {
    if (x.queue.length || x.mode === "A") return;
    const tasks = plan(m, action, target, focus, reference);
    warn(
      tasks.length
        ? ""
        : "Aucun passage disponible. Vérifiez le périmètre et les scènes validées.",
    );
    if (tasks.length) {
      change((d) => {
        d.press.queue = tasks;
      });
      tally(0);
      choose("");
    }
    jump("Assistants");
  }
  const desk: PressProps = {
    ...props,
    go: (k) => {
      go(k);
      close();
    },
    page,
    m,
    pick,
    options,
    schedule,
  };
  function send() {
    if (!payload || busy || !saved) return;
    const start = Date.now();
    void request(payload, (raw) => {
      change((d) =>
        finish(d, job, raw, cfg.model, Math.max(0, Date.now() - start)),
      );
      choose(job.id);
      tally(step + 1);
      if (step + 1 >= x.checkpoint || x.queue.length === 1) run(false);
    });
  }
  useEffect(() => {
    if (!auto) return;
    if (!canAuto || issue) {
      run(false);
      return;
    }
    if (busy || !saved) return;
    const timer = setTimeout(send, 450);
    return () => clearTimeout(timer);
  });
  const r = x.results.find((r) => r.id === chosen) || x.results.at(-1),
    fresh = r && r.stamp === imprint(m);
  const target = r?.pages[0] || page.id;
  const draft = r?.card && m.edition.drafts.find((d) => d.card === r.card);
  const completed = job ? x.results.filter((res) => res.run === job.run) : [];
  const minutes = completed.length
    ? Math.ceil(
        (x.queue.length *
          (450 +
            completed.reduce((sum, res) => sum + res.duration, 0) /
              completed.length)) /
          60000,
      )
    : 0;
  const sections = m.pages.filter(
    (p) => p.kind === "Tome" || p.kind === "Chapitre",
  );
  const scopeId = scope === "here" ? page.id : scope;
  return (
    <Modal title="Direction éditoriale" close={close}>
      <div className="lit nvPile ed pr" ref={head}>
        <div className="edTop">
          <div className="edTarget">
            <div className="eyebrow">{x.meta.title || b.title}</div>
            <span>
              {seq.length} scènes ·{" "}
              {m.pages.filter((q) => q.kind === "Tome").length} tome(s) ·{" "}
              {x.editions.length} édition(s) figée(s)
            </span>
          </div>
          <Combo
            label="Mode éditorial"
            value={x.mode}
            options={[
              ["A", "A · Manuel"],
              ["B", "B · Accompagné"],
              ["C", "C · Autonome"],
            ]}
            set={(v) => {
              pause();
              change((d) => {
                d.press.mode = v as typeof x.mode;
              });
            }}
          />
          {x.mode === "C" && !locked && (
            <NumberBox
              label="Pause après"
              value={x.checkpoint}
              set={(n) =>
                change((d) => {
                  d.press.checkpoint = n;
                })
              }
              min={1}
              max={200}
            />
          )}
          {x.mode !== "A" && !locked && <ModelButton />}
        </div>
        <div className="edNav">
          {tabs.map((v) => (
            <button
              key={v}
              disabled={locked}
              aria-pressed={tab === v}
              onClick={() => jump(v)}
            >
              {v}
            </button>
          ))}
        </div>
        {x.mode !== "A" && <SessionAccess stop={pause} />}
        {job && (
          <section className="edQueue nvPile">
            <div className="row wrap">
              <strong className="fill">
                {job.kind} · {job.phase} · {x.queue.length} requête(s) en
                attente
              </strong>
              <small role="status">
                {busy ? "Envoi…" : auto ? "Série active" : "En pause"} · {step}{" "}
                reçue(s) depuis la reprise{" "}
                {minutes > 0
                  ? " · environ " + minutes + " min restantes hors pauses"
                  : ""}
              </small>
            </div>
            <small>
              {job.pages[0]
                ? titleOf(m, job.pages[0])
                : m.pages.find(
                    (p) =>
                      p.id ===
                      (job.phase === "Chapitre" ? job.chapter : job.tome),
                  )?.title || "Tous les passages choisis"}
            </small>
            {problem ? (
              <strong className="nvWarning">{problem}</strong>
            ) : payload ? (
              <Preview payload={payload} />
            ) : (
              <p>
                Connectez un modèle pour envoyer cette étape. Préparer ne
                transmet aucun texte.
              </p>
            )}
            <div className="row wrap">
              {locked ? (
                <button onClick={pause}>Pause</button>
              ) : (
                <>
                  <button
                    className="primary"
                    disabled={!saved || !payload}
                    onClick={send}
                  >
                    Envoyer cette étape
                  </button>
                  {x.mode === "C" && (
                    <button
                      disabled={!saved || !canAuto}
                      onClick={() => {
                        warn("");
                        run(true);
                        tally(0);
                      }}
                    >
                      Lancer la série
                    </button>
                  )}
                  <button
                    onClick={() => {
                      warn("");
                      change((d) => {
                        d.press.queue.shift();
                      });
                    }}
                  >
                    Passer cette étape
                  </button>
                  <button
                    onClick={() => {
                      warn("");
                      change((d) => {
                        d.press.queue = [];
                      });
                    }}
                  >
                    Vider la file
                  </button>
                </>
              )}
            </div>
            <small>
              {needsPreview(cfg)
                ? "La vérification impose un envoi à la fois. "
                : ""}
              Une interruption conserve la file en pause. Aucune proposition
              n’est adoptée automatiquement.
            </small>
          </section>
        )}
        {issue && <p role="alert">{issue}</p>}
        <fieldset className="nvPile" disabled={locked}>
          {tab === "Cohérence" && (
            <>
              <div className="prStatus">
                <strong>
                  {left ? left + " à vérifier" : "Aucun signalement en attente"}
                </strong>
                <span>Contrôles locaux · {issues.length - left} arbitrés</span>
                <button onClick={() => jump("Mémoire")}>
                  Voir les repères
                </button>
                {x.mode !== "A" && (
                  <button onClick={() => jump("Assistants")}>
                    Audit avec l’IA
                  </button>
                )}
              </div>
              <Alerts desk={desk} items={issues} />
            </>
          )}
          {tab === "Mémoire" && <History desk={desk} />}
          {tab === "Intrigues" && <Arcs desk={desk} />}
          {tab === "Correction" && <Corrector desk={desk} />}
          {tab === "Épreuve" && <Proof desk={desk} />}
          {tab === "Composition" && <Layout desk={desk} />}
          {tab === "Publication" && <Publish desk={desk} unresolved={left} />}
          {tab === "Assistants" && (
            <>
              {x.mode === "A" ? (
                <p>
                  En mode manuel les envois sont suspendus. Les rapports restent
                  consultables.
                </p>
              ) : (
                <>
                  <h3>Relecture progressive</h3>
                  <div className="prPair">
                    <Combo
                      label="Mission"
                      value={kind}
                      options={pairs(["Audit", "Lecture", "Correction"])}
                      set={setKind}
                    />
                    <Combo
                      label="Étendue"
                      value={scope}
                      set={setScope}
                      blank="Roman complet"
                      options={[
                        ["here", "Scène sélectionnée"],
                        ...sections.map((s): [string, string] => [
                          s.id,
                          titleOf(m, s.id),
                        ]),
                      ]}
                    />
                  </div>
                  {scope === "here" && (
                    <Combo
                      label="Scène sélectionnée"
                      value={page.id}
                      options={options}
                      set={pick}
                    />
                  )}
                  <small>
                    {kind === "Correction"
                      ? "Les passages modifiables reçoivent des variantes séparées, avec les axes de Correction. Pour une longue scène, réunissez les fragments dans Réviser."
                      : "Les extraits suivent l’ordre de lecture, avec rappels courts, bilans par chapitre et par tome puis rapport final. Les observations du modèle demandent vérification."}
                  </small>
                  <button
                    disabled={
                      !!job || (kind === "Correction" && !x.assistants.length)
                    }
                    onClick={() => schedule(kind as Job["kind"], scopeId)}
                  >
                    Préparer la série
                  </button>
                </>
              )}
              {r && (
                <>
                  <Combo
                    label="Résultats et propositions"
                    value={r.id}
                    set={choose}
                    options={x.results
                      .slice()
                      .reverse()
                      .map((v) => [
                        v.id,
                        [
                          v.kind,
                          v.phase,
                          m.pages.find(
                            (p) =>
                              p.id ===
                              (v.pages[0] ||
                                (v.phase === "Chapitre" ? v.chapter : v.tome)),
                          )?.title,
                          v.model,
                          new Date(v.time).toLocaleTimeString("fr"),
                        ]
                          .filter(Boolean)
                          .join(" · "),
                      ])}
                  />
                  {!fresh && (
                    <strong className="nvWarning">
                      Le manuscrit a changé depuis cette lecture.
                    </strong>
                  )}
                  <div className="prEvidence">
                    <p className="litProse">{r.response}</p>
                  </div>
                  {r.pages[0] && (
                    <details>
                      <summary>Confronter à la source actuelle</summary>
                      <p className="litProse">
                        {m.pages.find((q) => q.id === target)?.text}
                      </p>
                    </details>
                  )}
                  {promos.map(
                    (name) =>
                      name === r.kind && (
                        <button
                          key={name}
                          onClick={() => {
                            change((d) => {
                              d.press.promo = d.press.promo.filter(
                                (q) => q.name !== name,
                              );
                              d.press.promo.push({ name, text: r.response });
                            });
                            jump("Composition");
                          }}
                        >
                          Remplacer le brouillon de présentation
                        </button>
                      ),
                  )}
                  {draft && ["Raccords", "Correction"].includes(r.kind) && (
                    <button onClick={() => props.revise(draft.card)}>
                      Examiner les variantes
                    </button>
                  )}
                  {fresh && ["Audit", "Lecture"].includes(r.kind) && (
                    <>
                      {!r.pages[0] && (
                        <Combo
                          label="Rattacher le bilan à"
                          value={page.id}
                          options={options}
                          set={pick}
                        />
                      )}
                      <button
                        onClick={() => {
                          let id = "";
                          change((d) => {
                            id = addRemark(d, target, r.response, r.model).id;
                          });
                          props.revise(id);
                        }}
                      >
                        Créer une fiche depuis ce rapport
                      </button>
                    </>
                  )}
                </>
              )}
            </>
          )}
        </fieldset>
      </div>
    </Modal>
  );
}
