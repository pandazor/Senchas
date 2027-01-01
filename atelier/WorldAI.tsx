import { useContext, useRef, useEffect, useState } from "react";
import { type Book, who } from "./model";
import { type Incident, type World } from "./worldModel";
import { Server, ConnectionDialog, SessionAccess } from "./Connection";
import { generate, needsPreview } from "./inference";
import { localLines } from "./worldDialogue";
import { availablePlans } from "./world";
import { type Desk } from "./WorldForms";
import { Modal } from "./ui";
import { z } from "zod";
export function ModelButton() {
  const { cfg, set } = useContext(Server);
  const [open, show] = useState(false);
  return (
    <>
      <button onClick={() => show(true)}>{cfg.model || "Connexion IA"}</button>
      {open && (
        <ConnectionDialog
          cfg={cfg}
          apply={(v) => {
            set(v);
            show(false);
          }}
          close={() => show(false)}
        />
      )}
    </>
  );
}
function publicPlan(b: Book, e: Incident) {
  const face = (id: string) => {
    const c = b.cards.find((c) => c.id === id);
    if (c)
      return {
        nom: c.name,
        style: c.identity.style,
        tempérament: c.identity.temperament,
        adresse: c.identity.pronoun,
      };
  };
  return {
    personnage: face(e.actor),
    interlocuteur: face(e.target),
    action: e.act,
    sujet: e.what,
  };
}
const pair = z.tuple([
  z.string().trim().min(1).max(900),
  z.string().trim().min(1).max(900),
]);
function keepLines(b: Book, w: World, id: string, lines: string[]) {
  const e = w.log.find((v) => v.id === id);
  const m = b.meetings.find((x) => x.id === e?.meeting);
  if (!e || !m || e.private || e.news || m.events.length !== 2) return;
  e.model = true;
  e.lines.forEach((v, i) => {
    v.text = lines[i];
    m.events[i].text = v.text;
  });
}
export function Proposal({
  desk,
  incident,
  close,
}: {
  desk: Desk;
  incident?: Incident;
  close: () => void;
}) {
  const { cfg } = useContext(Server);
  const { book, w, change } = desk;
  const controller = useRef<AbortController | null>(null);
  const [waiting, wait] = useState(false),
    [error, fail] = useState("");
  const [lines, read] = useState<string[]>(),
    [choice, pick] = useState<Incident>();
  const [start] = useState({ book, cfg });
  const stale = book !== start.book || cfg !== start.cfg;
  useEffect(() => () => controller.current?.abort(), [book, cfg]);
  const options = incident ? [] : availablePlans(book, w);
  const content = incident
    ? {
        ...publicPlan(book, incident),
        issue: incident.result,
        répliques: incident.lines.map((l) => l.text),
      }
    : options.map(publicPlan.bind(null, book));
  const payload = {
    model: cfg.model,
    messages: [
      {
        role: "system",
        content: incident
          ? "Écris en français une courte réplique dans la voix du premier personnage puis la réponse du deuxième. Respecte le résultat et les faits fournis. Rends uniquement un tableau JSON de deux chaînes de texte, sans noms de locuteurs."
          : "Choisis l’initiative la plus crédible parmi les options données, en tenant compte des personnalités. Réponds uniquement par le numéro de l’option en commençant à 1.",
      },
      { role: "user", content: JSON.stringify(content) },
    ],
    temperature: 0.42,
    max_tokens: incident ? 450 : 24,
    stream: false,
  };
  function abort() {
    controller.current?.abort();
    wait(false);
  }
  async function send() {
    abort();
    const c = new AbortController();
    controller.current = c;
    wait(true);
    fail("");
    try {
      const text = await generate(cfg, payload, c.signal);
      if (c.signal.aborted) return;
      const v = JSON.parse(text.trim());
      if (incident) read(pair.parse(v));
      else {
        if (typeof v !== "number" || !Number.isInteger(v) || !options[v - 1])
          throw Error();
        pick(options[v - 1]);
      }
    } catch {
      if (!c.signal.aborted)
        fail(
          "Proposition indisponible ou format inattendu. Le récit reste intact.",
        );
    } finally {
      if (!c.signal.aborted) wait(false);
    }
  }
  return (
    <Modal
      title={incident ? "Rejouer les voix" : "Suggérer une initiative"}
      close={close}
    >
      {!cfg.model ? (
        <p>
          Choisis un modèle dans Connexion IA avant de demander une proposition.
        </p>
      ) : stale ? (
        <p>Le contexte a changé. Ferme et redemande une proposition.</p>
      ) : incident?.private ||
        incident?.news ||
        (!incident && !options.length) ? (
        <p>
          Aucune initiative publique à cette période. Les échanges privés et les
          rumeurs restent locaux.
        </p>
      ) : (
        <>
          <SessionAccess stop={abort} />
          <p>
            {cfg.model} · {cfg.url}
          </p>
          <details open={needsPreview(cfg)}>
            <summary>Texte transmis au modèle</summary>
            <pre>{payload.messages.map((x) => x.content).join("\n")}</pre>
          </details>
          {error && <p role="alert">{error}</p>}
          {waiting ? (
            <button onClick={abort}>Interrompre</button>
          ) : (
            <button className="primary" onClick={send}>
              Envoyer au modèle
            </button>
          )}
          {lines && incident && (
            <>
              <p>
                Vérifie les faits avant de remplacer le dialogue de cette
                rencontre.
              </p>
              {lines.map((l, i) => (
                <p key={i}>
                  <b>{who(book, incident.lines[i].speaker)}</b> · {l}
                </p>
              ))}
              <button
                onClick={() => {
                  change((d, b) => keepLines(b, d, incident.id, lines));
                  close();
                }}
              >
                Retenir les répliques
              </button>
            </>
          )}
          {choice && (
            <>
              <p>
                {who(book, choice.actor)} · {choice.act} · {choice.what}
              </p>
              <button
                onClick={() => {
                  change((d) => {
                    d.pending = {
                      ...choice,
                      model: true,
                      lines: localLines(book, w, choice),
                    };
                  });
                  close();
                }}
              >
                Soumettre à l’auteur
              </button>
            </>
          )}
        </>
      )}
    </Modal>
  );
}
