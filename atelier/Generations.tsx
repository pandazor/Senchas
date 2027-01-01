import { useState } from "react";
import type { Desk } from "./WorldForms";
import { Tick } from "./Time";
import { Combo, NumberBox, Text } from "./ui";
import { Scale } from "./ChangeForm";
import { age, living, personName, snapshot } from "./society";
import { familyRules, type Life } from "./societyModel";
import { dayAt, profile, type World } from "./worldModel";
import { newCard, type Book } from "./model";
import { dateLabel } from "./story";

export function promote(b: Book, w: World, person: string) {
  const s = snapshot(w),
    l = s.lives.find((p) => p.who === person);
  if (
    !l ||
    l.born === undefined ||
    !living(l) ||
    w.society.promotions.some((p) => p.person === person)
  )
    return;
  const c = b.cards.find((c) => c.id === person) || newCard(l.name);
  if (c.id !== person) {
    c.id = person;
    c.fields[1].value = l.name;
    c.fields[2].value = l.race;
    c.fields[3].value = String(age(w, l));
    c.story.since = dayAt(w, l.born);
    c.traits.Honneur = l.honor;
    c.traits.Ambition = l.ambition;
    c.identity.sex = l.sex;
    c.note = [l.education, ...l.parents.map((k) => personName(s, k))].join(
      " · ",
    );
    b.cards.push(c);
  }
  if (!w.people.some((a) => a.who === c.id)) w.people.push(profile(c.id));
  w.society.promotions.push({ person, card: c.id, tick: w.tick });
}
const flags = {
  aging: "Vieillissement",
  birth: "Naissances",
  adoption: "Adoptions",
  marriage: "Unions",
  inherit: "Héritage matériel",
  death: "Mortalité",
};
export function Generations({ desk }: { desk: Desk }) {
  const { w, change, book } = desk;
  const [choice, choose] = useState(""),
    [line, filter] = useState(""),
    [race, group] = useState(""),
    [custom, set] = useState("");
  const s = snapshot(w);
  const soc = w.society;
  const house = s.houses.find((h) => h.id === line);
  const list = s.lives.filter(
    (l) => !house || house.members.some((m) => m.who === l.who),
  );
  const current = list.find((l) => l.who === choice) || list[0];
  const person = soc.lives.find((l) => l.who === current?.who);
  const patch = (fn: (l: Life, all: Life[]) => void) =>
    change((d) =>
      fn(
        d.society.lives.find((p) => p.who === person?.who)!,
        d.society.lives,
      ),
    );
  const rules = soc.rules.find((k) => k.race === race) || soc.rules[0];
  function relative(k: string) {
    const known = new Set([k]);
    for (const id of known)
      for (const p of s.lives.find((x) => x.who === id)?.parents || [])
        known.add(p);
    return known;
  }
  const ancestor = relative(current?.who || "");
  return (
    <>
      <div className="row wrap">
        <h2 className="fill">Générations</h2>
        <Tick
          label="Simuler les générations"
          value={soc.generations}
          set={(v) => change((d) => (d.society.generations = v))}
        />
      </div>
      <small>
        Ajoute des membres aux organisations pour suivre leurs lignées. Les
        naissances spontanées dépendent des dynasties familiales. Une succession
        peut avoir lieu sans vieillissement.
      </small>
      <details className="wBox storyStack">
        <summary>Calendrier et règles des peuples · {soc.rules.length}</summary>
        {w.clock !== "Année" && w.clock !== "Date" && (
          <NumberBox
            label="Unités par an"
            min={1}
            max={9999}
            value={soc.yearDays}
            set={(n) => change((d) => (d.society.yearDays = n))}
          />
        )}
        <div className="row wrap">
          <Text label="Nouveau peuple" value={custom} set={set} />
          <button
            disabled={
              !custom.trim() || soc.rules.some((k) => k.race === custom.trim())
            }
            onClick={() => {
              change((d) => d.society.rules.push(familyRules(custom.trim())));
              group(custom.trim());
              set("");
            }}
          >
            Ajouter le peuple
          </button>
        </div>
        {rules && (
          <>
            <Combo
              label="Peuple"
              value={rules.race}
              options={soc.rules.map((k) => [k.race, k.race])}
              set={group}
            />
            <div className="wGrid" key={rules.race}>
              {(
                [
                  ["adult", "Majorité (ans)"],
                  ["lifespan", "Durée de vie (ans)"],
                  ["fertility", "Chance de naissance par initiative (%)"],
                  ["accident", "Risque annuel d’accident (%)"],
                ] as const
              ).map(([k, label]) => (
                <NumberBox
                  key={k}
                  label={label}
                  value={rules[k]}
                  max={["accident", "fertility"].includes(k) ? 100 : 1000000}
                  set={(v) =>
                    change(
                      (d) =>
                        (d.society.rules.find((a) => a.race === rules.race)![
                          k
                        ] = v),
                    )
                  }
                />
              ))}
              {(Object.keys(flags) as (keyof typeof flags)[]).map((k) => (
                <Tick
                  key={k}
                  label={flags[k]}
                  value={rules[k]}
                  set={(v) =>
                    change(
                      (d) =>
                        (d.society.rules.find((a) => a.race === rules.race)![
                          k
                        ] = v),
                    )
                  }
                />
              ))}
            </div>
          </>
        )}
      </details>
      <div className="wBox storyStack">
        <Combo
          label="Lignée ou organisation"
          value={line}
          set={filter}
          blank="Tous les membres"
          options={s.houses.map((h) => [h.id, h.name])}
        />
        <div className="houseList">
          {list.map((p) => (
            <button
              key={p.who}
              aria-pressed={p.who === current?.who}
              onClick={() => choose(p.who)}
            >
              <span>
                {p.name} · {age(w, p)} ans
                <small>
                  {living(p)
                    ? p.race
                    : "Décès · " + dateLabel(book, dayAt(w, p.died))}
                  {p.parents.length
                    ? " · " +
                      (p.adopted ? "adoption par " : "de ") +
                      p.parents.map((k) => personName(s, k)).join(" et ")
                    : ""}
                </small>
              </span>
            </button>
          ))}
        </div>
        {current && (
          <section key={current.who} className="storyStack">
            <h2>{current.name}</h2>
            <small>
              {current.education || "Première génération"} · fortune{" "}
              {current.wealth} · honneur {current.honor}/5 · ambition{" "}
              {current.ambition}/5
            </small>
            {current.partner && (
              <p>En couple avec {personName(s, current.partner)}</p>
            )}
            <div className="lineage">
              <span>
                {current.parents.map((p) => personName(s, p)).join(" + ") ||
                  "Parents inconnus"}
              </span>
              <b>→ {current.name} →</b>
              <span>
                {s.lives
                  .filter((p) => p.parents.includes(current.who))
                  .map((p) => p.name)
                  .join(", ") || "Sans descendance"}
              </span>
            </div>
            {person ? (
              <details className="storyStack">
                <summary>Situation initiale et protections</summary>
                <div className="wGrid">
                  <NumberBox
                    label="Âge au départ"
                    value={person.age}
                    set={(v) => patch((p) => (p.age = v))}
                  />
                  <NumberBox
                    label="Patrimoine initial"
                    value={person.wealth}
                    set={(v) => patch((p) => (p.wealth = v))}
                  />
                  <Combo
                    label="Peuple du personnage"
                    value={person.race}
                    set={(v) => patch((p) => (p.race = v))}
                    options={soc.rules.map((k) => [k.race, k.race])}
                  />
                  <Text
                    label="Sexe"
                    value={person.sex}
                    set={(v) => patch((p) => (p.sex = v))}
                  />
                  <Scale
                    label="Honneur"
                    value={person.honor}
                    set={(n) => patch((p) => (p.honor = n))}
                  />
                  <Scale
                    label="Ambition"
                    value={person.ambition}
                    set={(n) => patch((p) => (p.ambition = n))}
                  />
                  <Tick
                    label="Empêcher sa mort"
                    value={person.immortal}
                    set={(v) => patch((p) => (p.immortal = v))}
                  />
                  <Tick
                    label="Figer son âge"
                    value={person.frozen}
                    set={(v) => patch((p) => (p.frozen = v))}
                  />
                  <Tick
                    label="Protéger le personnage"
                    value={person.protected}
                    set={(v) => patch((p) => (p.protected = v))}
                  />
                  <Combo
                    label="Partenaire au départ"
                    blank="Aucun"
                    value={person.partner}
                    options={soc.lives
                      .filter(
                        (l) =>
                          l.who === person.partner ||
                          (!l.partner &&
                            ![...relative(l.who)].some((k) => ancestor.has(k))),
                      )
                      .map((l) => [l.who, l.name])}
                    set={(v) =>
                      patch((p, all) => {
                        for (const l of all) {
                          if (l.partner === p.who) l.partner = "";
                          if (l.who === v) l.partner = p.who;
                        }
                        p.partner = v;
                      })
                    }
                  />
                </div>
                <details>
                  <summary>Parents · {person.parents.length}</summary>
                  <div className="wGrid">
                    {soc.lives
                      .filter(
                        (p) =>
                          !relative(p.who).has(person.who) &&
                          p.who !== person.partner,
                      )
                      .map((p) => (
                        <Tick
                          key={p.who}
                          label={p.name}
                          value={person.parents.includes(p.who)}
                          set={(on) =>
                            patch(
                              (l) =>
                                (l.parents = on
                                  ? [...l.parents, p.who]
                                  : l.parents.filter((k) => k !== p.who)),
                            )
                          }
                        />
                      ))}
                  </div>
                </details>
              </details>
            ) : soc.promotions.some((p) => p.person === current.who) ? (
              <small>Fiche disponible dans le projet.</small>
            ) : (
              living(current) && (
                <>
                  <button
                    onClick={() => change((d, b) => promote(b, d, current.who))}
                  >
                    Créer sa fiche de personnage
                  </button>
                  <small>
                    La fiche devient accessible dans tout le projet. L’entrée
                    dans la simulation reste datée.
                  </small>
                </>
              )
            )}
          </section>
        )}
      </div>
    </>
  );
}
