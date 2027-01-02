import { useState } from "react";
import { type Desk } from "./WorldForms";
import { type Incident, type World } from "./worldModel";
import {
  type Drive,
  drive,
  densities,
  kinds,
  motives,
  tactics,
} from "./plotModel";
import { Combo, NumberBox, Text, Remove } from "./ui";
import { Tick, items } from "./Time";
import { Scale } from "./ChangeForm";
import { dossiers } from "./plotsCore";

type Setting = World["plots"];
type Options = [string, string][];
export function PlotDecision({
  desk: { change },
  e,
}: {
  desk: Desk;
  e: Incident;
}) {
  const hire = e.plot?.hire,
    person = e.affair?.child;
  if (!hire || !person) return null;
  return (
    <div className="storyStack">
      <strong>Proposition de personnage</strong>
      <small>
        La recrue rejoindra les générations après validation. Tu pourras ensuite
        activer sa fiche. En cas de refus, le groupe cherchera une autre
        solution.
      </small>
      <div className="wGrid">
        <Text
          label="Nom de la recrue"
          value={person.name}
          set={(v) =>
            change((d) => {
              d.pending!.affair!.child!.name = v;
            }, "hire-name")
          }
        />
        <NumberBox
          label="Âge"
          value={person.age}
          set={(v) =>
            change((d) => {
              d.pending!.affair!.child!.age = v;
            })
          }
          min={18}
        />
        {(["skill", "history", "goal"] as const).map((key, i) => (
          <Text
            key={key}
            multi={i === 1}
            label={["Compétence", "Parcours de la recrue", "But personnel"][i]}
            value={hire[key]}
            set={(v) =>
              change((d) => {
                d.pending!.plot!.hire![key] = v;
              }, "hire-" + key)
            }
          />
        ))}
      </div>
    </div>
  );
}
export function Creation({
  desk: { w, change },
  locked,
}: {
  desk: Desk;
  locked: boolean;
}) {
  const p = w.plots;
  return (
    <fieldset className="storyStack plotCreation" disabled={locked}>
      <Combo
        label="Création de personnages par les intrigues"
        value={p.creation}
        options={[
          ["A", "A · Distribution fermée"],
          ["B", "B · Proposition à valider"],
          ["C", "C · Création autonome"],
        ]}
        set={(v) =>
          change((d) => {
            d.plots.creation = v as Setting["creation"];
          })
        }
      />
      <small>
        {
          {
            A: "Les intrigues font appel aux personnes déjà présentes.",
            B: "Tu valides chaque spécialiste, même en liberté C.",
            C: "Les organisations peuvent recruter sans validation spécifique. Les autres règles du monde restent en vigueur.",
          }[p.creation]
        }
      </small>
    </fieldset>
  );
}
function Motivation({
  d,
  options,
  edit,
}: {
  d: Drive;
  options: Options;
  edit: (patch: Partial<Drive>) => void;
}) {
  return (
    <div className="storyStack">
      <div className="wGrid">
        <Combo
          label="Porteur"
          value={d.owner}
          options={options}
          set={(owner) =>
            edit({ owner, target: owner === d.target ? "" : d.target })
          }
        />
        <Combo
          label="Cible"
          blank="Selon les circonstances"
          options={options.filter(([k]) => k !== d.owner)}
          value={d.target}
          set={(target) => edit({ target })}
        />
        <Combo
          label="Moteur"
          options={items(motives)}
          value={d.motive}
          set={(m) => edit({ motive: m as Drive["motive"] })}
        />
        <Combo
          label="Domaine"
          options={items(kinds)}
          value={d.kind}
          set={(m) => edit({ kind: m as Drive["kind"] })}
        />
      </div>
      <Text
        label="Ambition concrète"
        value={d.title}
        set={(title) => edit({ title })}
        placeholder="Déduite du domaine si tu laisses ce champ vide"
      />
      <div className="wGrid">
        <Scale
          label="Intensité"
          value={d.intensity}
          set={(intensity) => edit({ intensity })}
        />
        <Scale
          label="Priorité"
          value={d.priority}
          set={(priority) => edit({ priority })}
        />
      </div>
      <div className="row wrap">
        <Tick
          label="Mobile secret"
          value={d.secret}
          set={(secret) => edit({ secret })}
        />
        <Tick
          label="Transmettre aux héritiers"
          value={d.inherit}
          set={(inherit) => edit({ inherit })}
        />
      </div>
      <NumberBox
        label="Budget maximal du groupe"
        max={100}
        value={d.budget}
        set={(budget) => edit({ budget })}
      />
      <Text
        label="Sacrifice consenti"
        value={d.sacrifice}
        set={(sacrifice) => edit({ sacrifice })}
      />
      <small>Méthodes interdites</small>
      <div className="row wrap">
        {tactics.map((a) => (
          <Tick
            label={a}
            key={a}
            value={d.limits.includes(a)}
            set={(v) =>
              edit({
                limits: v ? [...d.limits, a] : d.limits.filter((k) => k !== a),
              })
            }
          />
        ))}
      </div>
      <div className="wGrid">
        <Text
          label="Texte de réussite"
          value={d.fulfilled}
          set={(fulfilled) => edit({ fulfilled })}
        />
        <Text
          label="Texte de renoncement"
          value={d.abandon}
          set={(abandon) => edit({ abandon })}
        />
      </div>
    </div>
  );
}
export function PlotSettings({
  desk,
  options,
  locked,
}: {
  desk: Desk;
  options: Options;
  locked: boolean;
}) {
  const { w, change } = desk,
    p = w.plots;
  const set = (patch: Partial<Setting>) =>
    change((d) => Object.assign(d.plots, patch));
  const [selected, select] = useState("");
  const begun = new Set(dossiers(w).map((d) => d.plan.id));
  const d = p.drives.find((x) => x.id === selected) || p.drives[0];
  return (
    <details className="wBox" open={!p.enabled || undefined}>
      <summary>
        Règles et motivations · {p.enabled ? p.density : "Désactivées"} ·{" "}
        {p.drives.length} intentions
      </summary>
      <fieldset className="storyStack" disabled={locked}>
        <Tick
          label="Activer les intrigues autonomes"
          value={p.enabled}
          set={(enabled) => set({ enabled })}
        />
        <Tick
          label="Permettre les motivations spontanées"
          value={p.spontaneous}
          set={(spontaneous) => set({ spontaneous })}
        />
        <div className="wGrid">
          <Combo
            label="Densité"
            options={items(densities)}
            value={p.density}
            set={(v) => set({ density: v as Setting["density"] })}
          />
          {p.density === "Personnalisé" && (
            <NumberBox
              label="Intervalle en jours"
              min={1}
              max={3650}
              value={p.interval}
              set={(interval) => set({ interval })}
            />
          )}
          <NumberBox
            label="Dossiers ouverts simultanément"
            min={1}
            max={12}
            value={p.cap}
            set={(cap) => set({ cap })}
          />
          <NumberBox
            label="Plafond de spécialistes sur le parcours"
            max={100}
            value={p.maxHires}
            set={(maxHires) => set({ maxHires })}
          />
        </div>
        <details>
          <summary>Limites de l’auteur</summary>
          <small>Interdire des domaines</small>
          <div className="row wrap">
            {kinds.map((k) => (
              <Tick
                key={k}
                label={k}
                value={p.forbidden.includes(k)}
                set={(v) =>
                  set({
                    forbidden: v
                      ? [...p.forbidden, k]
                      : p.forbidden.filter((x) => x !== k),
                  })
                }
              />
            ))}
          </div>
          <small>Tenir à l’écart des intrigues</small>
          <div className="row wrap">
            {options.map(([k, n]) => (
              <Tick
                key={k}
                label={n}
                value={p.protected.includes(k)}
                set={(v) =>
                  set({
                    protected: v
                      ? [...p.protected, k]
                      : p.protected.filter((x) => x !== k),
                  })
                }
              />
            ))}
          </div>
        </details>
        <hr />
        <div className="row wrap">
          <strong className="fill">Motivations durables</strong>
          <button
            disabled={!options.length}
            onClick={() => {
              const v = drive(options[0][0]);
              v.since = w.tick;
              set({ drives: [...p.drives, v] });
              select(v.id);
            }}
          >
            Ajouter une motivation
          </button>
        </div>
        {d && (
          <>
            <Combo
              label="Motivation"
              value={d.id}
              set={select}
              options={p.drives.map((o) => [
                o.id,
                (options.find(([id]) => id === o.owner)?.[1] ||
                  "Ancien porteur") +
                  " · " +
                  (o.title || o.motive) +
                  (begun.has(o.id) ? " · jouée" : ""),
              ])}
            />
            {begun.has(d.id) ? (
              <small>
                Ce mobile est déjà inscrit au journal. Crée une autre motivation
                pour relancer le sujet.
              </small>
            ) : (
              <>
                <Motivation
                  key={d.id}
                  d={d}
                  options={options}
                  edit={(patch) =>
                    change(
                      (v) =>
                        Object.assign(
                          v.plots.drives.find((k) => k.id === d.id)!,
                          patch,
                        ),
                      "drive-" + d.id,
                    )
                  }
                />
                <Remove
                  label="Supprimer cette motivation"
                  action={() =>
                    set({ drives: p.drives.filter((x) => x.id !== d.id) })
                  }
                />
              </>
            )}
          </>
        )}
      </fieldset>
    </details>
  );
}
