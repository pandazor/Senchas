import { Calibration } from "./Calibration";
import { createContext, useContext, useState, useRef, useEffect } from "react";
import { Unplug, Radio } from "lucide-react";
import { Modal, Text, Combo } from "./ui";
import {
  type Connection,
  uses,
  type Usage,
  initialConnection,
  listModels,
  generate,
  endpoint,
  sessionAccess,
  needsPreview,
} from "./inference";

export const Server = createContext<{
  cfg: Connection;
  base?: Connection;
  set: (v: Connection) => void;
}>({ cfg: initialConnection, set: () => {} });
export function SessionAccess({ stop }: { stop: () => void }) {
  const { cfg, set } = useContext(Server);
  if (!cfg.lanGrant || needsPreview(cfg)) return null;
  return (
    <div className="row wrap sessionAccess">
      <small className="fill">
        Confiance active · {cfg.lanGrant.base} · {cfg.lanGrant.model}
      </small>
      <button
        className="subtle"
        onClick={() => {
          stop();
          set(sessionAccess(cfg, false));
        }}
      >
        Retirer la confiance
      </button>
    </div>
  );
}
export function ConnectionDialog({
  cfg,
  apply,
  close,
}: {
  cfg: Connection;
  apply: (v: Connection) => void;
  close: () => void;
}) {
  const shared = useContext(Server);
  const [speed, report] = useState("");
  const [elapsed, time] = useState(0);
  const [draft, set] = useState(shared.base ?? cfg),
    [models, fill] = useState<string[]>([]),
    [busy, wait] = useState(false),
    [status, info] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const change = (v: Partial<Connection>) => {
    controller.current?.abort();
    wait(false);
    report("");
    const next = { ...draft, ...v };
    set(
      v.url !== undefined || v.model !== undefined || v.token !== undefined
        ? sessionAccess({ ...next, preview: true }, false)
        : next,
    );
    if (v.url !== undefined || v.token !== undefined) {
      set({ ...next, routes: {}, lanGrant: undefined, preview: true });
      time(0);
      fill([]);
      info("");
    }
  };
  let target,
    error = "";
  try {
    target = endpoint(draft);
  } catch (e) {
    error = (e as Error).message;
  }
  async function benchmark() {
    const task = new AbortController();
    controller.current = task;
    wait(true);
    report("Essai en cours…");
    try {
      const t = performance.now();
      const answer = await generate(
        draft,
        {
          model: draft.model.trim(),
          messages: [
            { role: "user", content: "Décris la mer en deux phrases." },
          ],
          temperature: 0,
          stream: false,
          max_tokens: 80,
        },
        task.signal,
      );
      if (task.signal.aborted) return;
      const ms = Math.max(1, Math.round(performance.now() - t));
      report(
        answer.trim()
          ? "Réponse en " +
              ms +
              " ms · " +
              Math.round((answer.length * 1000) / ms) +
              " caractères/s, chargement compris."
          : "Réponse vide. Vérifiez le modèle.",
      );
    } catch (e) {
      if (!task.signal.aborted) report((e as Error).message);
    } finally {
      if (!task.signal.aborted) wait(false);
    }
  }
  async function test() {
    const task = new AbortController();
    controller.current = task;
    wait(true);
    info("");
    try {
      const t = performance.now();
      const ids = await listModels(draft, task.signal);
      if (task.signal.aborted) return;
      time(Math.max(1, Math.round(performance.now() - t)));
      fill(ids);
      if (!draft.model && ids.length) change({ model: ids[0] });
      info(
        ids.length
          ? "Serveur joignable · " +
              ids.length +
              (ids.length === 1
                ? " modèle proposé."
                : " modèles proposés. Choisissez un modèle de dialogue.")
          : "Serveur joignable, aucun modèle proposé.",
      );
    } catch (e) {
      if (!task.signal.aborted) info((e as Error).message);
    } finally {
      if (!task.signal.aborted) wait(false);
    }
  }
  return (
    <Modal title="Connexion IA" close={close}>
      <div className="connectionSetup">
        <section>
          <h3>
            <span>1</span> Où se trouve le serveur ?
          </h3>
          <small>
            Choisissez un préréglage ou saisissez l’adresse de votre API
            compatible avec Chat Completions.
          </small>
          <div className="row wrap">
            {["LM Studio", "Ollama", "llama.cpp"].map((k, i) => (
              <button
                key={k}
                onClick={() =>
                  change({
                    ...initialConnection,
                    url: "http://127.0.0.1:" + [1234, 11434, 8080][i] + "/v1",
                  })
                }
              >
                {k}
              </button>
            ))}
            <button onClick={() => change({ ...initialConnection, url: "" })}>
              Autre API
            </button>
          </div>
          <Text
            label="Adresse de base"
            placeholder="http://127.0.0.1:1234/v1"
            value={draft.url}
            set={(url) => change({ url, token: "", model: "" })}
          />
          <small>
            Sur ce PC, gardez 127.0.0.1. Sur un autre PC, utilisez son adresse
            IP privée et le port du serveur. Dans LM Studio, activez{" "}
            <strong>Enable CORS</strong> pour le navigateur.
          </small>
          {target && /\/(?:models|chat\/completions)$/.test(target.base) && (
            <small className="nvWarning">
              Retirez la fin de l’adresse après /v1. Sillage ajoute lui-même le
              chemin de chaque requête.
            </small>
          )}
          <label>
            Clé facultative · effacée à la fermeture de Sillage
            <input
              autoComplete="off"
              type="password"
              value={draft.token}
              onChange={(e) => change({ token: e.target.value })}
            />
          </label>
        </section>
        <section>
          <h3>
            <span>2</span> Quel modèle utiliser ?
          </h3>
          <small>
            Le test demande la liste des modèles sans envoyer votre texte.
            Choisissez un modèle de dialogue ou indiquez son identifiant.
          </small>
          {error && <p className="alert">{error}</p>}
          {target && !target.loopback && (
            <p className="alert">
              {target.lan ? "Réseau local" : "Destination externe"} ·{" "}
              {target.base}.{" "}
              {!target.encrypted &&
                "Trafic non chiffré sur le réseau local. Évitez les textes confidentiels. "}
              La clé éventuelle accompagne le test. Un service distant peut
              facturer les dialogues.
            </p>
          )}
          <button disabled={busy || !!error} onClick={test}>
            <Radio />
            {busy ? "Connexion…" : "Tester et lister les modèles"}
          </button>
          {status && (
            <p
              className={
                status.startsWith("Serveur joignable") ? "testOk" : "alert"
              }
              role="status"
            >
              {status}
            </p>
          )}
          {models.length > 0 && (
            <Combo
              label="Modèles disponibles"
              value={models.includes(draft.model) ? draft.model : ""}
              blank="Choisir le modèle"
              options={models.map((k) => [k, k])}
              set={(model) => change({ model })}
            />
          )}
          <Text
            label="Identifiant du modèle"
            value={draft.model}
            set={(model) => change({ model })}
          />
        </section>
      </div>
      {!busy && !error && models.length > 0 && (
        <Calibration
          key={draft.url}
          cfg={draft}
          models={models}
          select={(model) =>
            change({ routes: { ...draft.routes, lecture: model } })
          }
        />
      )}
      <details className="shelfAI">
        <summary>Modèles par usage · facultatif</summary>
        <p>
          Les usages laissés vides reprennent le modèle principal. Changer de
          modèle demande une nouvelle vérification des envois. Les clés et les
          choix restent limités à cette séance.
        </p>
        {elapsed > 0 && <small>Liste reçue en {elapsed} ms.</small>}
        <p>
          <small>
            Ce test facultatif envoie uniquement « Décris la mer en deux
            phrases. » au modèle principal avec la clé éventuelle. Un service
            payant peut le facturer.
          </small>
        </p>
        <div className="row wrap">
          <button
            disabled={busy || !!error || !draft.model.trim()}
            onClick={benchmark}
          >
            Mesurer la vitesse
          </button>
          {speed && <small role="status">{speed}</small>}
        </div>
        <div className="shelfGrid">
          {(Object.keys(uses) as Usage[]).map((u) => (
            <label key={u}>
              {uses[u]}
              <input
                list="routeChoices"
                value={draft.routes?.[u] || ""}
                placeholder={draft.model || "Modèle principal"}
                onChange={(e) =>
                  change({ routes: { ...draft.routes, [u]: e.target.value } })
                }
              />
            </label>
          ))}
        </div>
        <datalist id="routeChoices">
          {models.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
      </details>
      <div className="connectionRights">
        <h3>
          <span>3</span> Autorisations de la séance
        </h3>
        {target?.lan ? (
          <div className="lanConsent">
            <label className="check">
              <input
                type="checkbox"
                checked={!needsPreview(draft)}
                disabled={!draft.model.trim() || busy}
                onChange={(e) => set(sessionAccess(draft, e.target.checked))}
              />
              Faire confiance pour cette séance
            </label>
            <small>
              {draft.model.trim() ? (
                <>
                  Sillage pourra envoyer sans aperçu les données partagées, les
                  extraits du manuscrit et les échanges à{" "}
                  <strong>{draft.model.trim()}</strong> sur{" "}
                  <strong>{target.base}</strong>.{" "}
                </>
              ) : (
                "Choisissez un modèle pour autoriser les envois sans aperçu. "
              )}
              L’autorisation s’arrête à la déconnexion, au changement de projet,
              de serveur ou de modèle, et quand vous rechargez ou fermez cet
              onglet.
            </small>
          </div>
        ) : (
          <label className="check">
            <input
              type="checkbox"
              checked={!target?.loopback || draft.preview}
              disabled={!target?.loopback}
              onChange={(e) => change({ preview: e.target.checked })}
            />
            Vérifier le texte avant chaque envoi
          </label>
        )}
        <small>
          Les réglages restent en mémoire pour ce projet ouvert. Changer de
          connexion efface le fil temporaire. Le mode Classique fonctionne sans
          IA.
        </small>
      </div>
      <div className="row wrap connectActions">
        <button onClick={() => apply(initialConnection)}>
          <Unplug />
          Déconnecter
        </button>
        <button
          className="primary"
          disabled={busy || !!error || !draft.model.trim()}
          onClick={() => apply({ ...draft, model: draft.model.trim() })}
        >
          Utiliser ce modèle
        </button>
      </div>
    </Modal>
  );
}
