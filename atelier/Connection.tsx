import { createContext, useContext, useState, useRef, useEffect } from "react";
import { Unplug, Radio } from "lucide-react";
import { Modal, Text, Combo } from "./ui";
import {
  type Connection,
  initialConnection,
  listModels,
  endpoint,
  sessionAccess,
  needsPreview,
} from "./inference";

export const Server = createContext<{
  cfg: Connection;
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
  const [draft, set] = useState(cfg),
    [models, fill] = useState<string[]>([]),
    [busy, wait] = useState(false),
    [status, info] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const change = (v: Partial<Connection>) => {
    controller.current?.abort();
    wait(false);
    const next = { ...draft, ...v };
    set(
      v.url !== undefined || v.model !== undefined || v.token !== undefined
        ? sessionAccess({ ...next, preview: true }, false)
        : next,
    );
    if (v.url !== undefined || v.token !== undefined) {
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
  async function test() {
    const task = new AbortController();
    controller.current = task;
    wait(true);
    info("");
    try {
      const ids = await listModels(draft, task.signal);
      if (task.signal.aborted) return;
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
      <p>
        Sillage fonctionne sans IA. Pour dialoguer avec un modèle, démarrez le
        serveur de LM Studio ou utilisez une API compatible avec Chat
        Completions.
      </p>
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
        Sur un autre PC, utilisez son adresse IP privée et le port du serveur.
        Le navigateur doit pouvoir le joindre et le serveur autoriser les
        requêtes CORS.
      </small>
      <label>
        Clé facultative · effacée à la fermeture de Sillage
        <input
          autoComplete="off"
          type="password"
          value={draft.token}
          onChange={(e) => change({ token: e.target.value })}
        />
      </label>
      {error && <p className="alert">{error}</p>}
      {target && !target.loopback && (
        <p className="alert">
          {target.lan ? "Réseau local" : "Destination externe"} · {target.base}.{" "}
          {!target.encrypted &&
            "Trafic non chiffré sur le réseau local. Évitez les textes confidentiels. "}
          Le test envoie uniquement une demande de modèles et la clé éventuelle.
          Un service distant peut facturer les dialogues.
        </p>
      )}
      <button disabled={busy || !!error} onClick={test}>
        <Radio />
        {busy ? "Connexion…" : "Tester et lister les modèles"}
      </button>
      {status && <p role="status">{status}</p>}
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
                Agents et Table ronde pourront envoyer sans aperçu le profil
                partagé, les extraits autorisés et les échanges à{" "}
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
        La configuration reste en mémoire pour ce projet ouvert. Changer de
        connexion efface le fil temporaire. Aucun dialogue n’est envoyé en mode
        classique.
      </small>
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
