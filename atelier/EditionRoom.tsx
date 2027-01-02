import { useEffect, useRef, useState } from "react";
import { BookOpenText, Pause, PenLine, Plus } from "lucide-react";
import { Combo, Modal, NumberBox, Text } from "./ui";
import { useRequest, Preview, pairs, type Desk } from "./WritingRoom";
import { SessionAccess } from "./Connection";
import { needsPreview } from "./inference";
import { ModelButton } from "./WorldAI";
import { Variants, Assembly, Comparison, Impacts } from "./EditionVariants";
import { sequence, ancestors } from "./manuscriptCore";
import type { Page } from "./manuscriptModel";
import {
  addRemark,
  actionable,
  currentMark,
  finish,
  groups,
  issues,
  makeTasks,
  prepare,
  putDraft,
  targets,
  taskProblem,
} from "./edition";
import { verdicts, type Task, type Remark, type Draft } from "./editionModel";
import {
  ReadingMap,
  ReadingPanel,
  Intentions,
  ProfilePicker,
} from "./ReadingBoard";
import "./edition.css";
type Args = Omit<Desk, "patch"> & {
  initial: string;
  saved: boolean;
  go: (k: string) => void;
};
const tabs = [
  "Carte de lecture",
  "Intentions",
  "Lectures",
  "Carnet",
  "Variantes",
  "Comparaison",
  "Conséquences",
] as const;
type Tab = (typeof tabs)[number];
export function EditionRoom({ b, p, change, go, close, saved, initial }: Args) {
  const m = b.manuscript,
    e = m.edition,
    list = groups(m),
    seq = sequence(m);
  const start =
    list.find(
      (g) =>
        g.id === p.id ||
        g.pages.some(
          (x) => x.id === p.id || ancestors(m, x).some((a) => a.id === p.id),
        ),
    ) || list[0];
  const [tab, view] = useState<Tab>("Carnet"),
    [target, pick] = useState(
      e.cards.find((c) => c.id === initial)?.target || start.id,
    );
  const [chosen, select] = useState(initial),
    [chosenDraft, choose] = useState(""),
    [who, as] = useState("");
  const [scene, locate] = useState(""),
    [auto, run] = useState(false),
    [step, tally] = useState(0),
    [filter, show] = useState(""),
    [readerSet, invite] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const { cfg, issue, warn, request, cancel, busy } = useRequest(() =>
    run(false),
  );
  const profile = e.profiles.find((r) => r.id === who) || e.profiles[0];
  const group =
    list.find((x) => x.id === target || x.pages.some((q) => q.id === target)) ||
    start;
  const current = targets(m, target);
  const draftList = e.drafts.filter((x) =>
    current.some((q) => q.id === x.page),
  );
  const draft = draftList.find((x) => x.id === chosenDraft) || draftList[0];
  const card =
    e.cards.find((c) => c.id === chosen) ||
    e.cards.find((c) => c.target === target) ||
    (group.id === target
      ? e.cards.find((c) => group.pages.some((p) => c.target === p.id))
      : undefined);
  const section =
    current.find((x) => x.id === scene) ||
    current.find((x) => x.id === draft?.page) ||
    current.at(-1) ||
    group.pages[0];
  const selectors = list.flatMap((g, i): [string, string][] => [
    [g.id, (g.tome ? g.tome + " / " : i + 1 + " · ") + g.title],
    ...g.pages
      .filter((q) => q.id !== g.id)
      .map((q): [string, string] => [q.id, "↳ " + q.title]),
  ]);
  const job = e.queue[0];
  const problem = job ? taskProblem(m, job, cfg.model) : "";
  const payload =
    job && cfg.model && !problem ? prepare(b, job, cfg.model) : undefined;
  const canAuto = !!payload && e.mode === "C" && !needsPreview(cfg);
  const locked = auto || busy;
  function navigate(to: Tab) {
    view(to);
    host.current?.closest("dialog")?.scrollTo(0, 0);
  }
  function move(id: string, remark = "", d = "") {
    pick(id);
    select(remark);
    choose(d);
    locate("");
    show("");
  }
  function pin(text = "", author = "Auteur", stamp?: string, id = target) {
    let k = "";
    change((x) => {
      k = addRemark(x, id, text, author, stamp).id;
    });
    move(id, k);
    navigate("Carnet");
  }
  function openText(q: string) {
    go(q);
    close();
  }
  function patch(c: Remark, data: Partial<Remark>) {
    change(
      (x) =>
        Object.assign(
          x.edition.cards.find((r) => r.id === c.id)!,
          data,
        ),
      c.id + Object.keys(data)[0],
    );
  }
  function queue(tasks: Task[]) {
    if (!tasks.length || e.queue.length) return;
    warn("");
    tally(0);
    change((d) => {
      d.edition.queue = tasks;
    });
    host.current?.closest("dialog")?.scrollTo(0, 0);
  }
  function pause() {
    run(false);
    cancel();
  }
  function produce() {
    if (!payload || busy || !saved) return;
    void request(payload, (text) => {
      let made: Draft | undefined,
        stop = false;
      change((d) => {
        const book = { ...b, manuscript: d };
        made = finish(book, job, text, cfg.model);
        stop = !!made && issues(book, made).length > 0;
      });
      if (made) {
        const next = made as Draft;
        choose(next.id);
        locate(next.page);
        if (!current.some((q) => q.id === next.page)) pick(next.page);
      }
      tally(step + 1);
      if (stop || step + 1 >= e.checkpoint) run(false);
    });
  }
  useEffect(() => {
    if (auto && !canAuto) {
      run(false);
      return;
    }
    if (!auto || !saved || busy || issue) return;
    const timer = setTimeout(produce, 450);
    return () => clearTimeout(timer);
  });
  const mark = currentMark(m, target);
  const stale = card && card.stamp !== currentMark(m, card.target);
  const setup = { m, change, target };
  const focusDraft = (id: string) => {
    const a = e.drafts.find((x) => x.id === id);
    if (!a) return;
    const g = list.find((g) => g.pages.some((p) => p.id === a.page));
    if (g) {
      move(g.id, a.card, id);
      locate(a.page);
    }
  };
  const label = (d: Draft) =>
    [
      seq.find((q) => q.id === d.page)?.title || "Source absente",
      d.style,
      d.decision,
    ].join(" · ");
  const newDraft = (text: string, style: string, source: Remark, q: Page) => {
    let id = "";
    change((x) => {
      id = putDraft(x, source, q, style, text).id;
    });
    choose(id);
    locate(q.id);
  };
  const dpage = draft && seq.find((q) => q.id === draft.page);
  const related = draft && e.cards.find((r) => r.id === draft.card);
  const compare =
    tab === "Comparaison" && draft && dpage
      ? makeTasks(
          m,
          related,
          dpage,
          "scène",
          [],
          readerSet ? e.profiles : [profile],
          draft,
          undefined,
          target,
        )
      : [];
  const filtered = e.cards.filter((c) =>
    filter === "ici"
      ? c.target === target
      : filter === "clos"
        ? c.closed
        : filter === "actif"
          ? actionable(c)
          : !filter || c.verdict === filter,
  );
  return (
    <Modal title="Atelier de révision" close={close}>
      <div className="lit nvPile ed" ref={host}>
        <div className="edTop">
          <div className="edTarget">
            <Combo
              label="Chapitre ou scène"
              value={target}
              options={selectors}
              set={(id) => move(id)}
            />
          </div>
          <Combo
            label="Mode de révision"
            options={[
              ["A", "A · Manuel"],
              ["B", "B · Accompagné"],
              ["C", "C · Autonome"],
            ]}
            value={e.mode}
            set={(v) => {
              pause();
              change((d) => {
                d.edition.mode = v as typeof e.mode;
              });
            }}
          />
          {e.mode === "C" && !locked && (
            <NumberBox
              label="Pause après"
              value={e.checkpoint}
              set={(v) =>
                change((d) => {
                  d.edition.checkpoint = v;
                })
              }
              min={1}
              max={100}
            />
          )}
          {e.mode !== "A" && !locked && <ModelButton />}
        </div>
        <div className="edNav" role="group" aria-label="Outils de révision">
          {tabs.map((t) => (
            <button
              key={t}
              aria-pressed={t === tab}
              onClick={() => navigate(t)}
            >
              {t}
            </button>
          ))}
        </div>
        {e.mode !== "A" && <SessionAccess stop={pause} />}
        {job && (
          <section className="edQueue nvPile">
            <div className="row wrap">
              <strong className="fill">
                {e.queue.length} requête{e.queue.length > 1 ? "s" : ""} en
                attente · {job.style || job.profile?.name} ·{" "}
                {m.pages.find((x) => x.id === job.target)?.title}
              </strong>
              <small role="status">
                {busy ? "Envoi…" : auto ? "Série active" : "En pause"}
                {step > 0 ? " · " + step + " reçue(s)" : ""}
              </small>
            </div>
            {problem ? (
              <strong className="nvWarning">{problem}</strong>
            ) : payload ? (
              <Preview payload={payload} />
            ) : (
              <p>
                Connectez un modèle pour reprendre. La préparation ne transmet
                aucun texte.
              </p>
            )}
            <div className="row wrap">
              {locked ? (
                <button onClick={pause}>
                  <Pause />
                  Pause
                </button>
              ) : (
                <>
                  <button
                    className="primary"
                    disabled={!payload || !saved}
                    onClick={produce}
                  >
                    Envoyer cette étape
                  </button>
                  {e.mode === "C" && (
                    <button
                      disabled={!canAuto || !saved}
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
                      change((d) => {
                        d.edition.queue = d.edition.queue.filter((x) =>
                          job.pair ? x.pair !== job.pair : x.id !== job.id,
                        );
                      });
                    }}
                  >
                    Passer
                  </button>
                  <button
                    onClick={() => {
                      warn("");
                      change((d) => {
                        d.edition.queue = [];
                      });
                    }}
                  >
                    Vider la file
                  </button>
                </>
              )}
            </div>
            {e.mode === "C" && (
              <small>
                {needsPreview(cfg)
                  ? "La vérification impose un envoi à la fois. "
                  : ""}
                Pause après {e.checkpoint} envoi(s), en cas d’alerte, à la
                fermeture ou au rechargement. Aucun montage adopté
                automatiquement.
              </small>
            )}
          </section>
        )}
        {issue && <p role="alert">{issue}</p>}
        <fieldset className="nvPile" disabled={locked}>
          {tab === "Carte de lecture" && (
            <ReadingMap
              m={m}
              jump={(id) => {
                move(id);
                navigate("Lectures");
              }}
            />
          )}
          {tab === "Intentions" && <Intentions {...setup} />}
          {(tab === "Lectures" || tab === "Comparaison") && (
            <ProfilePicker
              key={profile.id}
              {...setup}
              profile={profile}
              pick={as}
            />
          )}
          {tab === "Lectures" && (
            <ReadingPanel
              key={target}
              {...setup}
              profile={profile}
              pin={(r) => pin(r.avis, r.profile.name, r.stamp)}
              plan={(profiles, all) =>
                queue(
                  all
                    ? list.flatMap((g) =>
                        makeTasks(
                          m,
                          undefined,
                          g.pages[0],
                          "chapitre",
                          [],
                          profiles,
                          undefined,
                          undefined,
                          g.id,
                        ),
                      )
                    : makeTasks(
                        m,
                        undefined,
                        section,
                        "scène",
                        [],
                        profiles,
                        undefined,
                        undefined,
                        target,
                      ),
                )
              }
            />
          )}
          {tab === "Carnet" && (
            <div className="edColumns">
              <div className="nvPile">
                <div className="row wrap">
                  <h3 className="fill">Carnet · {filtered.length}</h3>
                  <button onClick={() => pin()}>
                    <Plus />
                    Nouvelle remarque
                  </button>
                </div>
                <Combo
                  label="Afficher les fiches"
                  value={filter}
                  blank="Tout le roman"
                  set={show}
                  options={[
                    ["ici", "Sélection actuelle"],
                    ["actif", "À traiter"],
                    ["clos", "Terminées"],
                    ...pairs(verdicts),
                  ]}
                />
                <div className="edCards">
                  {filtered.map((c) => (
                    <button
                      key={c.id}
                      aria-pressed={card === c}
                      onClick={() => {
                        const f = filter;
                        move(c.target, c.id);
                        show(f);
                      }}
                    >
                      <small>
                        {m.pages.find((q) => q.id === c.target)?.title ||
                          "Source retirée"}
                      </small>
                      <span>{c.text || "Nouvelle remarque"}</span>
                      <small className={actionable(c) ? "nvWarning" : ""}>
                        {c.closed ? "Terminée" : c.verdict} · {c.author}
                      </small>
                    </button>
                  ))}
                </div>
              </div>
              {card ? (
                <div className="nvPile">
                  <div className="row wrap">
                    <h3 className="fill">
                      {m.pages.find((q) => q.id === card.target)?.title ||
                        "Source retirée"}
                    </h3>
                    <small>
                      {card.author} ·{" "}
                      {new Date(card.time).toLocaleDateString("fr-FR")}
                    </small>
                  </div>
                  {stale && (
                    <div className="nvLine nvPile">
                      <strong className="nvWarning">
                        La version lue a changé. Vérifiez le passage avant de
                        reprendre.
                      </strong>
                      {!!currentMark(m, card.target) && (
                        <button
                          onClick={() =>
                            pin(card.text, card.author, undefined, card.target)
                          }
                        >
                          Reprendre sur une nouvelle fiche
                        </button>
                      )}
                    </div>
                  )}
                  <Text
                    label="Observation"
                    multi
                    value={card.text}
                    set={(text) => patch(card, { text })}
                  />
                  <Combo
                    label="Décision de l’auteur"
                    options={pairs(verdicts)}
                    value={card.verdict}
                    set={(v) =>
                      patch(card, { verdict: v as Remark["verdict"] })
                    }
                  />
                  <Text
                    label="Consigne de révision"
                    multi
                    value={card.instruction}
                    set={(instruction) => patch(card, { instruction })}
                    placeholder="Décrire ce qui doit changer ou rester ambigu."
                  />
                  {["Effet voulu", "Fausse piste volontaire"].includes(
                    card.verdict,
                  ) ? (
                    <p>
                      Cette consigne, ou à défaut la remarque, accompagne les
                      variantes des scènes concernées comme élément à préserver.
                    </p>
                  ) : (
                    <small>
                      La remarque et la consigne sont partagées avec le modèle
                      de réécriture. Elles restent invisibles lors des lectures
                      à l’aveugle.
                    </small>
                  )}
                  <div className="row wrap">
                    <button
                      className="primary"
                      disabled={!actionable(card) || stale || !card.text.trim()}
                      onClick={() => {
                        pick(card.target);
                        locate("");
                        navigate("Variantes");
                      }}
                    >
                      Retravailler ce passage
                    </button>
                    <button
                      onClick={() => patch(card, { closed: !card.closed })}
                    >
                      {card.closed ? "Rouvrir" : "Terminer la fiche"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="edWelcome nvPile">
                  <PenLine />
                  <h3>Que doit retenir le lecteur ?</h3>
                  <p>
                    Ajoutez une observation ou demandez une lecture. Classez
                    ensuite les passages à reprendre et protégez les fausses
                    pistes.
                  </p>
                  <button
                    className="primary"
                    onClick={() => navigate("Lectures")}
                  >
                    Consulter les lectures
                  </button>
                </div>
              )}
            </div>
          )}
          {["Variantes", "Comparaison", "Conséquences"].includes(tab) && (
            <div className="nvPile">
              {tab === "Variantes" && (
                <Variants
                  key={card?.id || target}
                  b={b}
                  section={section}
                  current={current}
                  card={card}
                  queue={queue}
                  locate={locate}
                  start={newDraft}
                  create={() => pin()}
                  back={() => navigate("Carnet")}
                />
              )}
              {e.drafts.length > 0 && (
                <Combo
                  label="Montage à examiner"
                  blank={draft ? undefined : "Choisir un montage du roman"}
                  options={e.drafts.map((d, i) => [
                    d.id,
                    e.drafts.length - i + " · " + label(d),
                  ])}
                  value={draft?.id || ""}
                  set={focusDraft}
                />
              )}
              {draft && dpage && related ? (
                <>
                  {tab === "Variantes" && (
                    <Assembly
                      key={draft.id}
                      {...{ b, change, go, close }}
                      draft={draft}
                      source={dpage}
                      card={related}
                      start={newDraft}
                      navigate={navigate}
                    />
                  )}
                  {tab === "Comparaison" && (
                    <>
                      <div className="nvLine nvPile">
                        <h3>Deux lectures indépendantes</h3>
                        <p>
                          Même profil et même modèle pour les deux textes. Le
                          lecteur ne voit ni la fiche ni l’autre réponse. Pour
                          les chapitres longs, la fenêtre suit la première
                          modification.
                        </p>
                        {e.mode !== "A" && (
                          <div className="row wrap">
                            <label className="fill">
                              <input
                                type="checkbox"
                                checked={readerSet}
                                onChange={() => invite(!readerSet)}
                              />{" "}
                              Tous les profils
                            </label>
                            <small>{compare.length} envois</small>
                            <button
                              className="primary"
                              disabled={!!e.queue.length || !compare.length}
                              onClick={() => queue(compare)}
                            >
                              Préparer la double lecture
                            </button>
                          </div>
                        )}
                      </div>
                      <Comparison
                        m={m}
                        draft={draft}
                        open={() => navigate("Variantes")}
                      />
                    </>
                  )}
                  {tab === "Conséquences" && (
                    <Impacts
                      {...setup}
                      draft={draft}
                      open={openText}
                      note={(id, text) =>
                        pin(text, "Continuité", undefined, id)
                      }
                    />
                  )}
                </>
              ) : tab !== "Variantes" ? (
                <button onClick={() => navigate("Variantes")}>
                  Préparer une première variante
                </button>
              ) : null}
            </div>
          )}
        </fieldset>
        <div className="row wrap edFooter">
          <small className="fill">
            {e.mode === "A"
              ? "Travail manuel · aucun envoi"
              : e.mode === "B"
                ? "Un envoi à la fois · validation de chaque montage"
                : "Séries avec pauses · validation de chaque montage"}{" "}
            · {mark ? "Version " + mark.split(":").at(-1) : "Source absente"}
          </small>
          <button
            disabled={locked || !current.length}
            className="subtle"
            onClick={() => openText(current[0].id)}
          >
            <BookOpenText />
            Retour au texte
          </button>
        </div>
      </div>
    </Modal>
  );
}
