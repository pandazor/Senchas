import { useState } from "react";
import { Landmark, Plus } from "lucide-react";
import { type Props, type Card, newCard } from "./model";
import type { Desk } from "./WorldForms";
import { Combo, Text, Remove, NumberBox, Modal } from "./ui";
import { Scale } from "./ChangeForm";
import { Tick, TimeField, items } from "./Time";
import { createWorld, worldTrack } from "./world";
import { atDate } from "./evolutionCore";
import { shift, type Incident } from "./worldModel";
import {
  activate,
  archiveActs,
  effectivePower,
  enroll,
  isTreaty,
  personName,
  roster,
  snapshot,
} from "./society";
import {
  actsOfState,
  archive,
  assets,
  planOf,
  regimes,
  templates,
  values,
  type Act,
  type House,
  type Plan,
  type Archive,
} from "./societyModel";
import { fee, tally } from "./councils";
import "./society.css";

export function Participation({ book, edit, c }: Props & { c: Card }) {
  const [path, select] = useState("");
  const w = book.worlds.find((v) => v.path === path) || book.worlds[0];
  const active = w?.society.houses.find((h) => h.id === c.id);
  return (
    <section className="storyStack">
      {book.worlds.length > 1 && (
        <Combo
          label="Simulation du groupe"
          value={w.path}
          set={select}
          options={book.worlds.map((v) => [v.path, worldTrack(book, v).name])}
        />
      )}
      <fieldset disabled={!!w?.pending} className="groupField">
        <Tick
          label="Activer la vie collective"
          value={!!active?.enabled}
          set={(enabled) =>
            edit((b) => {
              const start = atDate(b);
              const sim =
                b.worlds.find((d) => d.path === w?.path) ||
                createWorld(
                  b,
                  "Vie collective",
                  start,
                  shift(
                    b.clock,
                    start,
                    b.clock === "Année" ? 29 : 365 * 30 - 1,
                  ),
                );
              const h = activate(b, sim, c);
              h.enabled = enabled;
            })
          }
        />
      </fieldset>
      <small>
        {w?.pending
          ? "Arbitre la proposition en cours avant de changer la participation."
          : w
            ? "Retrouve cette fiche dans Vie du monde → Organisations. Les réglages restent propres à la simulation."
            : "Crée une simulation en mode B. Les membres de la fiche y siègent au départ."}
      </small>
    </section>
  );
}

type Update = (fn: (h: House) => void, key?: string) => void;
type Choice = [string, string][];
const mark = <T,>(arr: T[], k: T, on: boolean) =>
  on ? [...arr, k] : arr.filter((a) => a !== k);
const options = (h: House, desk: Desk): Choice =>
  h.members.map((m) => [
    m.who,
    desk.w.society.lives.find((p) => p.who === m.who)?.name ||
      desk.book.cards.find((c) => c.id === m.who)?.name ||
      "Sans nom",
  ]);
export function Collectives({ desk }: { desk: Desk }) {
  const { w, book, change } = desk;
  const [sel, choose] = useState(""),
    [create, show] = useState(false),
    [name, write] = useState(""),
    [type, kind] = useState("Clan"),
    [custom, set] = useState(""),
    [card, select] = useState("");
  const s = snapshot(w);
  const base = w.society.houses;
  const h = base.find((h) => h.id === sel) || base[0];
  const current = s.houses.find((a) => a.id === h?.id);
  const update: Update = (fn, key) =>
    change(
      (d) => fn(d.society.houses.find((a) => a.id === h.id)!),
      key && h.id + key,
    );
  const newKind = type === "Personnalisée" ? custom.trim() : type;
  const available = book.cards.filter((c) => !base.some((g) => g.id === c.id));
  const add = () =>
    change((d, b) => {
      let c = b.cards.find((c) => c.id === card);
      if (!c) {
        c = newCard(
          name.trim(),
          newKind,
          80 + 320 * (base.length % 4),
          80 + 200 * Math.floor(b.cards.length / 4),
        );
        c.agent = false;
        b.cards.push(c);
      }
      choose(activate(b, d, c).id);
      show(false);
      write("");
      select("");
    });
  return (
    <>
      <div className="row wrap">
        <h2 className="fill">Organisations · {s.houses.length}</h2>
        <button className="primary" onClick={() => show(true)}>
          <Plus />
          Organisation
        </button>
      </div>
      {!h ? (
        <p className="wBox">
          Choisis une fiche du projet ou crée une famille, une guilde, une
          faction… Les actions et les archives restent dans ce parcours.
        </p>
      ) : (
        <>
          <div className="houseList">
            {base.map((a) => (
              <button
                key={a.id}
                aria-pressed={a.id === h.id}
                onClick={() => choose(a.id)}
              >
                <Landmark />
                <span>
                  {a.name}
                  <small>
                    {a.type} ·{" "}
                    {a.enabled ? "Mode " + (a.mode || w.mode) : "En retrait"}
                  </small>
                </span>
              </button>
            ))}
          </div>
          {current && (
            <section className="wBox storyStack">
              <span className="eyebrow">
                {current.type} ·{" "}
                {current.enabled ? "Situation actuelle" : "En retrait"}
              </span>
              <h2>{current.name}</h2>
              <div className="wGrid">
                <span>
                  Direction officielle <b>{personName(s, current.leader)}</b>
                </span>
                <span>
                  Plus forte influence{" "}
                  <b>{personName(s, effectivePower(current, s))}</b>
                </span>
              </div>
              <small>
                {roster(s, current).length} membres nommés · population estimée{" "}
                {current.population.toLocaleString("fr")}
              </small>
              <div className="houseStock">
                {Object.entries(current.stock).map(([k, n]) => (
                  <span key={k}>
                    {k}
                    <b>{n}</b>
                    <progress max="100" value={n} />
                  </span>
                ))}
              </div>
              <small>
                {Object.entries(current.character)
                  .map(([k, n]) => k + " " + n + "/5")
                  .join(" · ")}
              </small>
              {current.records.map((r) => (
                <details key={r.id}>
                  <summary>
                    {r.title} ·{" "}
                    {r.lost
                      ? "Perdue"
                      : r.keeper
                        ? personName(s, r.keeper)
                        : "Archives communes"}
                  </summary>
                  <p>
                    {r.historical || r.public || "Aucune version publique."}
                  </p>
                </details>
              ))}
            </section>
          )}
          <div className="wBox storyStack" key={h.id}>
            <div className="row wrap">
              <Tick
                label="Vie collective active"
                value={h.enabled}
                set={(n) => update((g) => (g.enabled = n))}
              />
              <Tick
                label="Protéger des bouleversements"
                value={h.shield}
                set={(n) => update((g) => (g.shield = n))}
              />
            </div>
            <Combo
              label="Autonomie de cette organisation"
              value={h.mode}
              blank={"Suivre la simulation · " + w.mode}
              set={(k) => update((g) => (g.mode = k as House["mode"]))}
              options={[
                ["A", "A · Tout arbitrer"],
                ["B", "B · Arbitrer les grands choix"],
                ["C", "C · Laisser agir"],
              ]}
            />
            <details className="storyStack">
              <summary>Direction et conseil · {h.members.length}</summary>
              <small>
                Les membres peuvent siéger dans plusieurs groupes. Le pouvoir de
                vote dépend du régime. Seuls les initiés accèdent aux archives
                secrètes.
              </small>
              <div className="wGrid">
                <Combo
                  label="Gouvernement"
                  value={h.system}
                  set={(k) => update((g) => (g.system = k as House["system"]))}
                  options={items(regimes)}
                />
                {h.system === "Personnalisé" && (
                  <Text
                    label="Nom du régime"
                    value={h.custom}
                    set={(k) => update((g) => (g.custom = k), "system")}
                  />
                )}
                <NumberBox
                  label="Population de départ"
                  value={h.population}
                  max={1e12}
                  set={(n) => update((g) => (g.population = n))}
                />
                <Combo
                  label="Direction initiale"
                  blank="Vacante"
                  value={h.leader}
                  options={options(h, desk)}
                  set={(k) => update((g) => (g.leader = k))}
                />
                <Combo
                  label="Héritier désigné"
                  blank="Selon le régime"
                  value={h.heir}
                  options={options(h, desk)}
                  set={(k) => update((g) => (g.heir = k))}
                />
              </div>
              <Tick
                label="Dynastie familiale"
                value={h.family}
                set={(n) => update((g) => (g.family = n))}
              />
              {h.members.map((m, i) => (
                <details key={m.who} className="wBox storyStack">
                  <summary>
                    {personName(s, m.who)} · {m.role} · influence {m.influence}
                  </summary>
                  <div className="wGrid">
                    <Text
                      label="Fonction"
                      value={m.role}
                      set={(role) =>
                        update(
                          (g) => (g.members[i].role = role),
                          "role" + m.who,
                        )
                      }
                    />
                    <NumberBox
                      label="Influence"
                      max={100}
                      value={m.influence}
                      set={(n) => update((g) => (g.members[i].influence = n))}
                    />
                    <TimeField
                      book={book}
                      label="Entrée"
                      value={m.start}
                      set={(n) =>
                        update((g) => {
                          g.members[i].start = n;
                          if (n !== undefined && n > (m.end ?? Infinity))
                            g.members[i].end = n;
                        })
                      }
                    />
                    <TimeField
                      book={book}
                      label="Sortie"
                      value={m.end}
                      set={(n) =>
                        update((g) => {
                          g.members[i].end = n;
                          if (n !== undefined && n < (m.start ?? -Infinity))
                            g.members[i].start = n;
                        })
                      }
                    />
                    <Scale
                      label="Loyauté"
                      value={m.loyalty}
                      set={(n) => update((g) => (g.members[i].loyalty = n))}
                    />
                    <Tick
                      label="Initié"
                      value={m.privileged}
                      set={(n) => update((g) => (g.members[i].privileged = n))}
                    />
                  </div>
                  <button
                    onClick={() =>
                      update((g) => {
                        g.members.splice(i, 1);
                        if (g.leader === m.who) g.leader = "";
                        if (g.heir === m.who) g.heir = "";
                      })
                    }
                  >
                    Retirer du conseil
                  </button>
                </details>
              ))}
              <Combo
                label="Ajouter un membre"
                blank="Choisir une fiche…"
                value=""
                options={book.cards
                  .filter(
                    (c) =>
                      c.id !== h.id &&
                      !current?.members.some((m) => m.who === c.id) &&
                      !h.members.some((m) => m.who === c.id),
                  )
                  .map((c) => [c.id, c.name])}
                set={(v) => {
                  const c = book.cards.find((c) => c.id === v);
                  if (c)
                    change((d) =>
                      enroll(
                        d,
                        d.society.houses.find((a) => a.id === h.id)!,
                        c,
                      ),
                    );
                }}
              />
            </details>
            <details className="storyStack">
              <summary>Valeurs et ressources de départ</summary>
              <small>
                Une valeur décochée reprend le comportement neutre. Un stock
                décoché ne limite plus les décisions.
              </small>
              <div className="wGrid">
                {values.map((k) => (
                  <div key={k}>
                    <Tick
                      label={k}
                      value={h.character[k] !== undefined}
                      set={(on) =>
                        update((g) => {
                          if (on) g.character[k] = 3;
                          else delete g.character[k];
                        })
                      }
                    />
                    {h.character[k] !== undefined && (
                      <Scale
                        label={k}
                        value={h.character[k]!}
                        set={(n) => update((g) => (g.character[k] = n))}
                      />
                    )}
                  </div>
                ))}
              </div>
              <div className="wGrid">
                {assets.map((k) => (
                  <div key={k}>
                    <Tick
                      label={k}
                      value={h.stock[k] !== undefined}
                      set={(on) =>
                        update((g) => {
                          if (on) g.stock[k] = 50;
                          else delete g.stock[k];
                        })
                      }
                    />
                    {h.stock[k] !== undefined && (
                      <NumberBox
                        label={k}
                        value={h.stock[k]!}
                        max={100}
                        set={(n) => update((g) => (g.stock[k] = n))}
                      />
                    )}
                  </div>
                ))}
              </div>
            </details>
            <details className="storyStack">
              <summary>Actes interdits · {h.blocked.length}</summary>
              <div className="wGrid">
                {actsOfState.map((k) => (
                  <Tick
                    key={k}
                    label={k}
                    value={h.blocked.includes(k)}
                    set={(on) =>
                      update((g) => (g.blocked = mark(g.blocked, k, on)))
                    }
                  />
                ))}
              </div>
            </details>
            <h3>Mandats · {h.plans.length}</h3>
            {h.plans.map((g, i) => (
              <Mandate key={g.id} {...{ h, desk, g, update, i }} />
            ))}
            <button
              onClick={() =>
                update((a) => a.plans.push(planOf("Nouveau mandat")))
              }
            >
              <Plus />
              Mandat
            </button>
            <h3>Mémoire collective · {h.records.length}</h3>
            {h.records.map((r, i) => (
              <ArchiveForm key={r.id} {...{ h, desk, r, update, i }} />
            ))}
            <button
              onClick={() =>
                update((a) =>
                  a.records.push({
                    ...archive("Nouveau document"),
                    since: w.tick,
                  }),
                )
              }
            >
              <Plus />
              Archive
            </button>
            <small>
              Les réglages de départ servent à relire toute la simulation. Crée
              une variante avant de réécrire son passé.
            </small>
          </div>
        </>
      )}
      {create && (
        <Modal title="Nouvelle organisation" close={() => show(false)}>
          <div className="storyStack">
            <Combo
              label="Fiche existante"
              blank="Créer une fiche"
              options={available.map((c) => [c.id, c.name])}
              value={card}
              set={select}
            />
            {!card && (
              <>
                <Text label="Nom du groupe" value={name} set={write} />
                <Combo
                  label="Modèle"
                  value={type}
                  set={kind}
                  options={items(templates)}
                />
                {type === "Personnalisée" && (
                  <Text label="Type de groupe" value={custom} set={set} />
                )}
              </>
            )}
            <button
              className="primary"
              disabled={!card && (!name.trim() || !newKind)}
              onClick={add}
            >
              Activer la vie collective
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
type SubForm = { h: House; desk: Desk; update: Update; i: number };
function Mandate({ h, desk, g, update, i }: SubForm & { g: Plan }) {
  const { book, w } = desk;
  const change = (p: Partial<Plan>, key?: string) =>
    update((a) => Object.assign(a.plans[i], p), key && key + g.id);
  const causes = w.society.houses.flatMap((a) =>
    a.plans
      .filter((p) => p.id !== g.id && p.after !== g.id)
      .map((p) => [p.id, a.name + " · " + p.title] as [string, string]),
  );
  const prior = w.log.find((e) => e.affair?.mandate === g.after);
  const condition = g.after
    ? prior
      ? (prior.result === "Réussite") === g.onFailure
        ? "Branche écartée"
        : "À délibérer"
      : "Sous condition"
    : "À délibérer";
  const outcome = w.log.find((e) => e.affair?.mandate === g.id);
  const others = w.society.houses.filter((a) => a.id !== h.id);
  const target = others.find((o) => o.id === g.target);
  const price = fee(g.act);
  const list = options(
    g.act === "Mariage politique" && target ? target : h,
    desk,
  );
  return (
    <details className="storyStack">
      <summary>
        {g.act} · {g.title} · {outcome?.result || condition}
      </summary>
      <fieldset disabled={!!outcome} className="storyStack">
        <Text
          label="Objectif"
          value={g.title}
          set={(title) => change({ title }, "goal")}
        />
        <div className="wGrid">
          <Combo
            label="Dépend du mandat"
            blank="Sans condition"
            value={g.after}
            options={causes}
            set={(after) => change({ after })}
          />
          {g.after && (
            <Tick
              label="Seulement en cas d’échec, de veto ou d’abandon"
              value={g.onFailure}
              set={(onFailure) => change({ onFailure })}
            />
          )}
          <Combo
            label="Décision"
            options={items(actsOfState)}
            value={g.act}
            set={(k) =>
              change({ act: k as Act, target: "", memo: "", other: "" })
            }
          />
          {(isTreaty(g.act) || g.act === "Vol") && (
            <Combo
              label={
                g.act === "Vol"
                  ? "Destinataire du document volé"
                  : "Autre organisation"
              }
              options={others.map((a) => [a.id, a.name])}
              value={g.target}
              blank="À préciser"
              set={(target) => change({ target, other: "" })}
            />
          )}
          <Combo
            label={g.act === "Succession" ? "Candidat" : "Mandataire"}
            value={g.agent}
            blank="Selon le conseil"
            options={options(h, desk)}
            set={(agent) => change({ agent })}
          />
          {archiveActs.includes(g.act) && (
            <Combo
              label="Document"
              value={g.memo}
              blank="Premier disponible"
              options={h.records.map((r) => [r.id, r.title])}
              set={(memo) => change({ memo })}
            />
          )}
          {["Transmission", "Mariage", "Mariage politique"].includes(g.act) && (
            <Combo
              label={g.act === "Transmission" ? "Dépositaire" : "Partenaire"}
              value={g.other}
              blank="Automatique"
              options={list}
              set={(other) => change({ other })}
            />
          )}
          <TimeField
            book={book}
            label="À partir du"
            value={g.since}
            set={(since) => change({ since })}
          />
          <TimeField
            book={book}
            label="Échéance"
            value={g.due}
            set={(due) => change({ due })}
          />
          <Scale
            label="Priorité"
            value={g.importance}
            set={(importance) => change({ importance })}
          />
          <NumberBox
            label="Budget maximal (%)"
            max={100}
            value={g.budget}
            set={(budget) => change({ budget })}
          />
        </div>
        {g.act === "Falsification" && (
          <Text
            label="Nouvelle version historique"
            value={g.version}
            set={(version) => change({ version }, "version")}
            multi
          />
        )}
        <small>
          Coût · {price} unités de richesse.{" "}
          {h.blocked.includes(g.act)
            ? "Acte interdit."
            : (isTreaty(g.act) || g.act === "Vol") && !target
              ? "Choisis une autre organisation."
              : g.act === "Falsification" && !g.version.trim()
                ? "Complète la version historique."
                : ""}
        </small>
        <Text
          label="Sacrifice acceptable"
          value={g.sacrifice}
          set={(sacrifice) => change({ sacrifice }, "sacrifice")}
        />
        <Tick
          label="Mandat secret"
          value={g.hidden}
          set={(hidden) => change({ hidden })}
        />
        <details>
          <summary>Répliques du conseil · {g.speeches.length}</summary>
          <small>
            Chaque phrase est facultative. Le résultat du vote détermine
            laquelle sera jouée. Une phrase vide laisse la parole au personnage.
          </small>
          {options(h, desk).map(([id, name]) => {
            const speech = g.speeches.find((v) => v.who === id) || {
              who: id,
              yes: "",
              no: "",
            };
            return (
              <div key={id} className="storyStack">
                <b>{name}</b>
                {(["yes", "no"] as const).map((k) => (
                  <Text
                    key={k}
                    label={(k === "yes" ? "Pour" : "Contre") + " · " + name}
                    value={speech[k]}
                    set={(value) => {
                      const speeches = g.speeches.filter((v) => v.who !== id);
                      const row = { ...speech, [k]: value };
                      if (row.yes || row.no) speeches.push(row);
                      change({ speeches }, "line" + id + k);
                    }}
                  />
                ))}
              </div>
            );
          })}
        </details>
        <details>
          <summary>Ressources intouchables</summary>
          <div className="wGrid">
            {assets.map((k) => (
              <Tick
                key={k}
                label={k}
                value={g.forbidden.includes(k)}
                set={(on) => change({ forbidden: mark(g.forbidden, k, on) })}
              />
            ))}
          </div>
        </details>
        <Remove
          label="Supprimer le mandat"
          action={() => update((a) => a.plans.splice(i, 1))}
        />
      </fieldset>
    </details>
  );
}
const versions = {
  public: "Version publique",
  inside: "Version interne",
  secret: "Secret des initiés",
  personal: "Souvenir du dépositaire",
  historical: "Version historique diffusée",
  truth: "Vérité de l’auteur · jamais transmise",
};
function ArchiveForm({ h, desk, r, update, i }: SubForm & { r: Archive }) {
  const change = (p: Partial<Archive>, key?: string) =>
    update((a) => Object.assign(a.records[i], p), key && key + r.id);
  return (
    <details className="storyStack">
      <summary>{r.title}</summary>
      <Text
        label="Titre du document"
        value={r.title}
        set={(title) => change({ title }, "title")}
      />
      <Combo
        label="Dépositaire initial"
        blank="Aucun"
        options={options(h, desk)}
        value={r.keeper}
        set={(keeper) => change({ keeper })}
      />
      {(Object.keys(versions) as (keyof typeof versions)[]).map((k) => (
        <Text
          key={k}
          label={versions[k]}
          value={r[k]}
          set={(v) => change({ [k]: v }, k)}
          multi
        />
      ))}
      <Tick
        label="Document perdu à l’origine"
        value={r.lost}
        set={(lost) => change({ lost })}
      />
      <Remove
        label="Supprimer le document"
        action={() => update((a) => a.records.splice(i, 1))}
      />
    </details>
  );
}
export function Council({
  desk,
  e,
  pending = false,
}: {
  desk: Desk;
  e: Incident;
  pending?: boolean;
}) {
  const a = e.affair!;
  if (e.result === "Refus")
    return <small>Veto · aucune décision appliquée</small>;
  const { forIt, total, passed, mutual } = tally(a);
  const changes = (row: AffairChanges) =>
    Object.entries(row)
      .filter(([, n]) => n)
      .map(([label, n]) => label + " " + (n! > 0 ? "+" : "") + n)
      .join(" · ");
  const impact = [
    changes(a.changes),
    a.other && changes(a.impact) && "Autre groupe · " + changes(a.impact),
  ].filter(Boolean);
  return (
    <>
      {a.votes.length > 0 && (
        <details className="storyStack" open={pending}>
          <summary>
            Conseil · {forIt} voix sur {total} ·{" "}
            {mutual
              ? passed
                ? "accord des deux conseils"
                : "accord non obtenu"
              : passed
                ? "majorité"
                : "minorité"}
            {e.private ? " · huis clos" : ""}
          </summary>
          {a.votes.map((v, i) => (
            <div key={v.who} className="councilRow">
              <div className="fill">
                <b>
                  {v.name} · {v.yes ? "Pour" : "Contre"} ({v.power})
                </b>
                {pending ? (
                  <Text
                    label={"Incarner " + v.name}
                    value={v.line}
                    set={(n) =>
                      desk.change(
                        (d) => (d.pending!.affair!.votes[i].line = n),
                        "vote" + v.who,
                      )
                    }
                  />
                ) : (
                  <p>{v.line}</p>
                )}
                <small>
                  {v.seat} · {v.reason}
                  {v.betrays ? " · risque de sabotage" : ""}
                </small>
              </div>
              {pending && (
                <button
                  onClick={() =>
                    desk.change((d) => {
                      const x = d.pending!.affair!.votes[i];
                      x.yes = !x.yes;
                      x.betrays = false;
                      x.reason = "Intervention de l’auteur";
                      x.line = x.yes
                        ? "Vous m’avez convaincu. Je vote pour."
                        : "Je retire mon soutien.";
                    })
                  }
                >
                  Changer le vote
                </button>
              )}
            </div>
          ))}
          {pending ? (
            <Text
              label="Intervention de l’auteur au conseil"
              value={a.directed}
              set={(n) =>
                desk.change(
                  (d) => (d.pending!.affair!.directed = n),
                  "directed" + e.id,
                )
              }
            />
          ) : (
            a.directed && <p>{a.directed}</p>
          )}
        </details>
      )}
      {a.outcome && (
        <p>
          {pending ? "Si la décision passe · " : ""}
          {a.outcome}
        </p>
      )}
      {e.result === "Réussite" && impact.length > 0 && (
        <small>
          {pending ? "Effets prévus · " : ""}
          {impact.join(" / ")}
        </small>
      )}
    </>
  );
}
type AffairChanges = NonNullable<Incident["affair"]>["changes"];
