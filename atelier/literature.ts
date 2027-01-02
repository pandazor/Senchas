import {protection} from "./edition";
import type { Book } from "./model";
import type { Manuscript, Page, Voice } from "./manuscriptModel";
import { page, voices } from "./manuscriptModel";
import { ancestors, sequence, applyText, checks, joinText } from "./manuscriptCore";
import { dials, type Job, type Revision } from "./literaryModel";
import {
  stamp,
  readerRequest,
  recordReport,
  extractEntries,
  extractionRequest,
} from "./narrativeMemory";
import { authorRequest } from "./writing";
export * from "./narrativeMemory";

export const scopes = [
  "passage",
  "scène",
  "chapitre",
  "tome",
  "roman",
] as const;
export type Scope = (typeof scopes)[number];
// Le devis et la préparation parcourent exactement les mêmes étapes.
// Seule la préparation crée des identifiants et écrit dans la file.
function visitJobs(
  m: Manuscript,
  p: Page,
  scope: Scope,
  queue: (q: Page, voice: Voice, extract?: boolean) => void,
) {
  if (
    m.studio.jobs.length ||
    m.mode === "A" ||
    (m.mode !== "C" && ["tome", "roman"].includes(scope))
  )
    return;
  const seq = sequence(m);
  const root = ancestors(m, p).find((a) => a.kind.toLowerCase() === scope);
  const selected = seq.filter(
    (q) =>
      scope === "roman" ||
      (root
        ? ancestors(m, q).some((a) => a.id === root.id)
        : ["passage", "scène"].includes(scope) && q.id === p.id),
  );
  const cast: readonly Voice[] = m.studio.pipeline
    ? voices.slice(0, -1)
    : ["Narrateur"];
  const groups = new Set<string>();
  const last = new Map(selected.map((q) => [q.parent || q.id, q]));
  for (const q of selected) {
    const group = q.parent || q.id;
    if (
      q.status !== "Validée" &&
      !q.draft &&
      !m.studio.edits.some((e) => e.page === q.id)
    ) {
      for (const voice of cast) queue(q, voice);
      groups.add(group);
    }
    if (groups.has(group) && q === last.get(group)) {
      if (m.studio.pipeline) queue(q, "Lecteur témoin");
      if (m.studio.collect) queue(q, "Gardien du Lore", true);
    }
  }
}

export function workload(m: Manuscript, p: Page, scope: Scope) {
  let scenes = 0,
    requests = 0;
  visitJobs(m, p, scope, (_, voice) => {
    if (voice === "Narrateur") scenes++;
    requests++;
  });
  return { scenes, requests };
}
export function planJobs(
  m: Manuscript,
  p: Page,
  scope: Scope,
  range?: [number, number],
) {
  const batch = crypto.randomUUID();
  const queue = (q: Page, voice: Voice, extract = false) => {
    const [start, end] =
      scope === "passage" && range ? range : [0, q.text.length];
    m.studio.jobs.push({
      page: q.id,
      voice,
      extract,
      batch,
      stamp: stamp(q),
      start,
      end,
    });
  };
  visitJobs(m, p, scope, queue);
}
export function editedText(e: Revision) {
  return e.original.slice(0, e.start) + e.proposed + e.original.slice(e.end);
}
export function workable(p: Page, e: Revision) {
  return (
    p.text === e.original &&
    p.status !== "Validée" &&
    !p.draft &&
    e.end <= p.text.length &&
    e.start <= e.end
  );
}
export function acceptEdit(m: Manuscript, e: Revision) {
  const p = m.pages.find((q) => q.id === e.page);
  if (!p || !workable(p, e) || e.flag || !e.proposed.trim()) return false;
  if (e.insert) {
    const q = page("Scène", p.parent, "Interlude · " + p.title);
    Object.assign(q, {
      text: e.proposed,
      source: "Interlude proposé par " + e.model,
      status: "Brouillon",
      at: p.at,
      path: p.path,
      place: p.place,
      cast: structuredClone(p.cast),
      pov: p.pov,
      person: p.person,
    });
    m.pages.splice(m.pages.indexOf(p) + 1, 0, q);
  } else applyText(p, editedText(e), "Avant réécriture · " + e.model);
  m.studio.edits = m.studio.edits.filter((a) => a.id !== e.id);
  return true;
}
// Le parcours C relit ses brouillons. Le texte de publication reste inchangé.
export function workingCopy(m: Manuscript) {
  return {
    ...m,
    pages: m.pages.map((p) => {
      const e = m.studio.edits.find((x) => x.page === p.id);
      return e && workable(p, e) && !e.flag
        ? {
            ...p,
            summary: "",
            text: e.insert ? joinText(p.text, e.proposed) : editedText(e),
          }
        : p;
    }),
  };
}
export function taskIssue(m: Manuscript, job: Job) {
  const p = m.pages.find((q) => q.id === job.page);
  if (
    !p ||
    job.stamp !== stamp(p) ||
    job.start > job.end ||
    job.end > p.text.length
  )
    return "Source modifiée ou supprimée. Repréparez le parcours.";
  if (job.extract || job.voice === "Lecteur témoin") return "";
  if (job.end - job.start > 8000)
    return "Passage supérieur à 8 000 caractères. Sélectionnez une portion plus courte dans le texte.";
  if (p.status === "Validée" || p.draft) return "Scène protégée.";
  if (m.studio.edits.some((e) => e.page === p.id && e.flag))
    return "Proposition à vérifier avant de poursuivre.";
  if (job.voice === "Narrateur" && m.studio.edits.some((e) => e.page === p.id))
    return "Une variante attend déjà votre choix.";
  if (
    m.studio.entries.some(
      (e) =>
        e.status === "Contradiction détectée" &&
        [e.source, e.payoff].includes(p.id),
    )
  )
    return "Contradiction à arbitrer dans la bible.";
  return "";
}
export function workRequest(b: Book, job: Job, model: string) {
  const m = workingCopy(b.manuscript),
    s = m.studio,
    p = m.pages.find((q) => q.id === job.page)!;
  if (job.extract) return extractionRequest(m, p, model);
  if (job.voice === "Lecteur témoin") return readerRequest(m, p, model);
  const creative = ["Scénariste", "Dialoguiste", "Narrateur"].includes(
    job.voice,
  );
  const req = authorRequest({ ...b, manuscript: m }, p, job.voice, model);
  const data = JSON.parse(req.messages[1].content);
  if (creative) {
    const insert = s.direction === "Scène intermédiaire";
    req.temperature = 0.35 + 0.005 * s.settings[4];
    req.max_tokens = Math.min(4400, Math.ceil(s.length * 2.7) + 150);
    data.passage = p.text.slice(job.start, job.end);
    data.avant = p.text.slice(Math.max(0, job.start - 600), job.start);
    data.après = p.text.slice(job.end, job.end + 600);
    data.dosageSur100 = Object.fromEntries(
      dials.map((d, i) => [d, s.settings[i]]),
    );
    data.consigne = s.instruction.slice(0, 1200);
    data.direction = s.direction;
    const keep=protection(m,p);
    if(keep){
      data.préserver=keep.slice(0,1800);
      req.messages[0].content+=" Garde les ambiguïtés et les effets du champ préserver sans les expliciter.";
    }
    data.motsVisés = s.length;
    data.préparation = !s.pipeline
      ? []
      : s.notes
          .filter(
            (n) =>
              n.page === p.id &&
              n.stamp === job.stamp &&
              n.batch === job.batch &&
              ["Scénariste", "Dialoguiste"].includes(n.voice),
          )
          .slice(-2)
          .map((n) => n.text.slice(0, 1500));
    if (job.voice === "Narrateur")
      req.messages[0].content += insert
        ? " Écris seulement la nouvelle scène immédiatement après le passage. Ne recopie pas celui-ci."
        : " Renvoie uniquement le passage réécrit, sans commentaire ni titre. Ne reproduis jamais l’avant ou l’après. Garde les faits, la personne, le temps et la ponctuation des raccords. Varie la voix, les silences et les gestes. Utilise des alinéas séparés par une ligne vide.";
    if (job.voice === "Dialoguiste")
      req.messages[0].content +=
        " Les savoirs et les émotions sont individuels. Fais entendre un désaccord par les sous-entendus. Préserve l’incertitude et le secret.";
  } else if (job.voice === "Gardien du Lore")
    req.messages[0].content +=
      " En cas de contradiction majeure uniquement, commence par BLOQUANT.";
  req.messages[0].content +=
    " Les hypothèses et mensonges ne sont pas des faits. Dans la bible, connuPar limite le savoir à ceux qui sont nommés. Une mention rappelDiscret invite à rappeler un détail déjà vu, sans commenter le procédé.";
  req.messages[1].content = JSON.stringify(data);
  return req;
}
export function finishJob(b: Book, job: Job, text: string, model: string) {
  const m = b.manuscript,
    s = m.studio,
    p = m.pages.find((x) => x.id === job.page);
  if (
    !p ||
    taskIssue(m, job) ||
    !text.trim() ||
    s.jobs[0]?.page !== job.page ||
    s.jobs[0]?.voice !== job.voice ||
    s.jobs[0]?.extract !== job.extract ||
    s.jobs[0]?.batch !== job.batch
  )
    return true;
  let stop = false;
  if (job.extract) {
    const working = workingCopy(m);
    try {
      extractEntries(
        working,
        working.pages.find((q) => q.id === job.page)!,
        text,
      );
    } catch {
      throw Error(
        "Relevé de faits illisible. Réessayez ou passez cette étape.",
      );
    }
  } else if (job.voice === "Narrateur") {
    const e = {
      id: crypto.randomUUID(),
      page: p.id,
      original: p.text,
      start: job.start,
      end: job.end,
      proposed: text,
      insert: s.direction === "Scène intermédiaire",
      model,
      flag: "",
    };
    const revised = e.insert ? joinText(p.text, text) : editedText(e);
    e.flag = checks(b, { ...p, text: revised }).join("\n");
    s.edits.push(e);
    stop = !!e.flag;
  } else if (job.voice === "Lecteur témoin") {
    const working = workingCopy(m);
    recordReport(working, p, text, model);
  } else {
    s.notes.push({
      page: p.id,
      stamp: job.stamp,
      voice: job.voice,
      batch: job.batch,
      text,
      model,
      time: Date.now(),
    });
    if (job.voice === "Gardien du Lore" && /^BLOQUANT/i.test(text.trim())) {
      stop = true;
      const edit = s.edits.find((e) => e.page === p.id);
      if (edit) edit.flag = text;
    }
  }
  s.jobs.shift();
  return stop;
}
