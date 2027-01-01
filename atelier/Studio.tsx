import { CharacterExport } from "./CharacterExport";
import { installUncertain } from "./uncertain";
import { extendable, extendReceipt } from "./receipt";
import { Evolution } from "./Evolution";
import { useState } from "react";
import {
  type Props,
  type Frame,
  type Meeting,
  type Card,
  newCard,
  blank,
  id,
} from "./model";
import { draftMeeting, invitation } from "./round";
import { Biography, ContextEditor, Sentiments } from "./Life";
import { Avatar, Library, matches, Combo } from "./ui";
import { FrameControls, Chronicle, Sources, Viewpoint } from "./Time";
import { Agent } from "./Agent";
import {
  ArrowLeft,
  Drama,
  MessageCircle,
  Feather,
  Plus,
  Users,
} from "lucide-react";
import { newFeeling, youth, dateLabel } from "./story";

export function receiptDemo() {
  const b = blank("Le reçu de Dûr");
  b.clock = "Jour";
  const a = newCard("Dagna"),
    n = newCard("Nélo", "Personnage", 400, 70, "#a4a1ef"),
    g = newCard("Dispensaire de Dûr", "Institution", 60, 300);
  b.cards.push(a, n, g);
  a.fields[4].value = "Responsable du dispensaire";
  n.fields[4].value = "Expéditeur";
  a.voice = "Vous me laissez une minute pour finir ce pansement ?";
  n.voice = "J’ai le registre de bord avec moi.";
  a.story.youth = youth[1][1];
  a.story.shared = ["youth"];
  a.story.hire = "Le médecin du port m’a confié la garde de nuit.";
  n.story.youth = youth[7][1];
  n.story.shared = ["youth"];
  g.story.public = "Le dispensaire accueille les blessés du port de Dûr.";
  g.story.inside =
    "Le service de nuit dispose d’une réserve de deux jours sous clé.";
  g.story.members.push({ who: a.id, privileged: false });
  const f = newFeeling(a.id, n.id);
  f.values.Empathie = 4;
  f.values.Respect = 4;
  f.context = "Il a livré les remèdes en pleine nuit.";
  b.feelings.push(f);
  for (const [at, title, text, who, learned, version] of [
    [
      1,
      "Le départ",
      "Le convoi quitte le port.",
      n.id,
      1,
      "J’ai expédié huit caisses, toutes scellées.",
    ],
    [
      4,
      "Le déchargement",
      "Sept caisses sont déchargées.",
      a.id,
      4,
      "J’ai signé pour sept caisses au dispensaire.",
    ],
    [
      7,
      "Le manifeste",
      "Dagna reçoit le manifeste.",
      a.id,
      7,
      "Je viens de lire le manifeste. Nélo a déclaré huit caisses.",
    ],
    [
      9,
      "La confrontation",
      "Nélo découvre le reçu.",
      n.id,
      9,
      "Dagna en a signé sept. Il manque donc une caisse.",
    ],
  ] as const) {
    b.timeline.push({
      id: id(),
      period: 0,
      at,
      title,
      text,
      place: "Dûr",
      moment: "",
      reveal: at,
      witnesses: [
        {
          who,
          learned,
          text: version,
          source: title,
          share: true,
          confidence: 5,
          emotion: at >= 7 ? "Surprise" : "Calme",
        },
      ],
    });
  }
  b.sources.push({
    id: id(),
    title: "Reçu du dispensaire",
    author: "Dagna",
    origin: "Registre du quai, p. 12",
    at: 4,
    text: "Sept caisses reçues au dispensaire.",
    everyone: false,
    readers: [a.id],
    share: true,
  });
  extendReceipt(b);
  installUncertain(b);
  return b;
}
const sections = [
  "Portrait",
  "Liens",
  "Contexte",
  "Chronologie",
  "Sources",
  "Évolution",
] as const;
type Page = (typeof sections)[number];
export function Studio({
  book,
  edit,
  selected,
  select,
  meet,
  demo,
  openCard,
}: Props & {
  selected: string;
  select: (v: string) => void;
  meet: (m: Meeting) => void;
  demo?: () => void;
  openCard: (v: string) => void;
}) {
  const [page, show] = useState<Page>("Portrait"),
    [query, filter] = useState(""),
    [chat, talk] = useState(false);
  const [frame, setFrame] = useState<Frame>({}),
    [target, setTarget] = useState(""),
    [context, focus] = useState("");
  const people = book.cards.filter((c) => c.agent);
  const c = people.find((c) => c.id === selected) || people[0];
  const other = people.find((x) => x.id === target && x !== c);
  function choose(k: string) {
    select(k);
    talk(false);
    focus("");
    setTarget("");
  }
  function create() {
    const i = book.cards.length;
    const next = newCard(
      "Nouveau personnage",
      "Personnage",
      60 + (i % 3) * 310,
      70 + Math.floor(i / 3) * 205,
    );
    edit((b) => b.cards.push(next));
    choose(next.id);
    filter("");
    show("Portrait");
  }
  function patch(v: Partial<Card>, key?: string) {
    edit(
      (b) =>
        Object.assign(
          b.cards.find((x) => x.id === c.id)!,
          v,
        ),
      key && c.id + key,
    );
  }
  function rehearse() {
    const m = draftMeeting(book);
    m.title = frame.occasion || "Essai · " + c.name;
    m.frame = frame;
    m.seats = (other ? [c, other] : [c]).map(invitation);
    if (frame.at !== undefined && book.clock === "Chapitre")
      m.period = Math.max(0, frame.at);
    meet(m);
  }
  return (
    <>
      <Library title="Personnages" query={query} set={filter} create={create}>
        <button className="block" onClick={create}>
          <Plus />
          Nouveau personnage
        </button>
        <hr />
        {people
          .filter((x) => matches(x.name, query))
          .map((x) => (
            <button
              key={x.id}
              className={"item" + (x === c ? " active" : "")}
              onClick={() => choose(x.id)}
            >
              <Avatar c={x} />
              <span>
                {x.name || "Sans nom"}
                <small>
                  {x.identity.style} · {x.identity.temperament}
                </small>
              </span>
            </button>
          ))}
        <hr />
        <button className="subtle block" disabled={!demo} onClick={demo}>
          <Feather />
          Essayer Le reçu de Dûr
        </button>
        {extendable(book) && (
          <button
            className="block"
            onClick={() => {
              edit(extendReceipt);
              show("Évolution");
            }}
          >
            Ajouter la suite du reçu de Dûr
          </button>
        )}
        <small className="demoHint">Crée un projet d’exemple séparé.</small>
      </Library>
      {!c ? (
        <div className="empty">
          <Users />
          <h1>Essai libre</h1>
          <p>Un nom et une voix suffisent pour commencer.</p>
          <button className="primary" onClick={create}>
            Créer un personnage
          </button>
          <button disabled={!demo} onClick={demo}>
            Créer un projet d’exemple
          </button>
        </div>
      ) : (
        <div className="workspace studio">
          <div className="bar row wrap">
            <div className="fill">
              <div className="eyebrow">
                Essai libre · {dateLabel(book, frame.at)}
              </div>
              <h1>{c.name || "Sans nom"}</h1>
            </div>
            <CharacterExport {...{ book, c, frame }} />
            {chat ? (
              <button onClick={() => talk(false)}>
                <ArrowLeft />
                Retour à l’essai
              </button>
            ) : (
              <>
                <button className="subtle" onClick={() => openCard(c.id)}>
                  Fiche complète
                </button>
                <button onClick={rehearse}>
                  <Drama />
                  Préparer une rencontre
                </button>
                <button className="primary" onClick={() => talk(true)}>
                  <MessageCircle />
                  Discuter
                </button>
              </>
            )}
          </div>
          {chat ? (
            <div className="content">
              <Agent
                key={c.id}
                {...{ book, c, edit, patch }}
                initialFrame={frame}
                initialSpeaker={other?.id}
                onFrame={setFrame}
                onSpeaker={setTarget}
              />
            </div>
          ) : (
            <div className="content">
              <div className="studioLayout">
                <div>
                  <div className="row wrap storyTabs">
                    {sections.map((k) => (
                      <button
                        key={k}
                        aria-pressed={k === page}
                        onClick={() => {
                          show(k);
                          if (k === "Liens" && !other)
                            setTarget(people.find((p) => p !== c)?.id || "");
                        }}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                  {page === "Évolution" ? (
                    <Evolution
                      key={c.id + (frame.path || "main")}
                      {...{ book, edit, c, frame }}
                      target={other?.id}
                      choose={setTarget}
                    />
                  ) : page === "Portrait" ? (
                    <Biography key={c.id} {...{ c, book, patch }} />
                  ) : page === "Liens" ? (
                    <Sentiments
                      {...{ book, edit, c, target, setTarget, frame }}
                    />
                  ) : page === "Contexte" ? (
                    <ContextEditor
                      book={book}
                      c={book.cards.find((x) => x.id === context) || c}
                      edit={edit}
                      select={focus}
                    />
                  ) : page === "Chronologie" ? (
                    <Chronicle
                      {...{ book, edit }}
                      at={frame.at}
                      onDate={(at) => setFrame({ ...frame, at })}
                    />
                  ) : (
                    <Sources {...{ book, edit }} />
                  )}
                </div>
                <details
                  className="pov"
                  open={window.matchMedia("(min-width:1061px)").matches}
                >
                  <summary>
                    <span className="eyebrow">Point de vue · {c.name}</span>
                    <span className="povDate">
                      {dateLabel(book, frame.at)} ·{" "}
                      {frame.freedom || "Interprétation"}
                    </span>
                  </summary>
                  <Combo
                    label="Interlocuteur"
                    blank="Visiteur anonyme"
                    value={other?.id || ""}
                    options={people
                      .filter((p) => p !== c)
                      .map((p) => [p.id, p.name])}
                    set={setTarget}
                  />
                  <FrameControls {...{ book, frame }} set={setFrame} />
                  <Viewpoint
                    {...{ book, c, frame }}
                    audience={other ? [other.id] : []}
                    open
                  />
                </details>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
