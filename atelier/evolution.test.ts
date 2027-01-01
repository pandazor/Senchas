import { expect, test } from "vitest";
import { blank, newCard, bookSchema, removeCard, type Frame } from "./model";
import {
  baseline,
  draftMeeting,
  record,
  branch,
  commitTrust,
  plan,
} from "./round";
import {
  createChange,
  trackOf,
  storeChanges,
  derive,
  relate,
  projectSpeaker,
  recollections,
  forkTrack,
  atDate,
  resolveDuty,
  active,
  judgment,
  reviewTurn,
} from "./evolution";
import { initialConnection, prepare, requestFor } from "./inference";
import { contextFor } from "./story";

function setup() {
  const b = blank("Roman");
  const a = newCard("Aline"),
    n = newCard("Noé"),
    x = newCard("Iris");
  b.cards.push(a, n, x);
  b.clock = "Jour";
  const m = draftMeeting(b);
  m.frame = { at: 10 };
  m.topic = "Le pari";
  m.seats.pop();
  m.bonds = baseline(b, m);
  b.meetings.push(m);
  const e = record(b, m, {
    kind: "Incarnation",
    speaker: n.id,
    target: a.id,
    text: "Je te promets de livrer le coffre au jour 14.",
  });
  m.events.push(e);
  return { b, a, n, x, m, e };
}
test("L’auteur tranche, le temps et la présence délimitent les souvenirs", () => {
  const { b, a, n, x, m, e } = setup();
  reviewTurn(b, m, e);
  const rows = trackOf(b).rows;
  expect(rows.length).toBeGreaterThan(0);
  expect(rows.some((r) => r.who === x.id)).toBe(false);
  expect(active(b, {})).toHaveLength(0);
  const duty = rows.find((r) => r.kind === "Engagement")!;
  expect(duty.due).toBe(14);
  expect(duty.who).toBe(n.id);
  expect(duty.other).toBe(a.id);
  duty.status = "Retenu";
  expect(active(b, { at: 9 })).toHaveLength(0);
  expect(resolveDuty(b, { at: 14 }, duty)).toBe("En attente");
  expect(resolveDuty(b, { at: 15 }, duty)).toBe("En retard");
  const done = createChange(a.id, 16, "Issue", { ref: duty.id, text: "Tenue" });
  storeChanges(b, {}, [done]);
  done.status = "Retenu";
  expect(resolveDuty(b, { at: 16 }, duty)).toBe("Tenue");
  expect(resolveDuty(b, { at: 15 }, duty)).toBe("En retard");
  expect(bookSchema.parse(b)).toEqual(b);
});
test("Rejouer une scène ne double pas les effets. Une bifurcation ne garde que le passé", () => {
  const { b, a, n, m, e } = setup();
  reviewTurn(b, m, e);
  const track = trackOf(b);
  const size = track.rows.length;
  reviewTurn(b, m, e);
  expect(track.rows).toHaveLength(size);
  for (const r of track.rows) r.status = "Retenu";
  const future = createChange(a.id, 19, "Sentiment", {
    axis: "Respect",
    other: n.id,
    delta: 200,
    status: "Retenu",
  });
  storeChanges(b, {}, [future]);
  const copy = branch(m, 0);
  forkTrack(b, m, copy);
  expect(active(b, copy.frame)).toHaveLength(0);
  expect(relate(b, a.id, n.id, { at: 20 }).Respect).toBe(3);
  expect(relate(b, n.id, a.id, { at: 20 }).Respect).toBe(2);
  expect(relate(b, a.id, n.id, { ...copy.frame, at: 20 }).Respect).toBe(2);
});
test("Les confidences et les notes refusées ne sont jamais jointes aux requêtes", () => {
  const { b, a, n, x } = setup();
  const frame: Frame = { at: 12 };
  storeChanges(b, frame, [
    createChange(a.id, 10, "Souvenir", {
      text: "Clef sépia",
      share: "Duo",
      other: n.id,
      status: "Retenu",
      fixed: true,
    }),
    createChange(a.id, 11, "Souvenir", {
      text: "Dragon noir",
      share: "Public",
      status: "Refusé",
    }),
  ]);
  const msg = (audience: string[]) => {
    const s = {
      book: b,
      c: a,
      frame,
      audience,
      question: "Que sais-tu ?",
      conditions: [],
      trusted: false,
      history: [],
      emotion: "" as const,
    };
    return JSON.stringify(
      requestFor(s, prepare(s), initialConnection, "Immersion"),
    );
  };
  expect(msg([n.id])).toContain("Clef sépia");
  expect(msg([n.id, x.id])).not.toContain("Clef sépia");
  expect(msg([n.id])).not.toContain("Dragon noir");
  expect(contextFor(b, a, { at: 9 }, [n.id]).spoken).toHaveLength(0);
  expect(
    contextFor(b, a, { at: 12, freedom: "Documentaire" }, [n.id]).spoken,
  ).toHaveLength(0);
});
test("Bac à sable, automatisme limité, traits verrouillés et oubli mesuré", () => {
  const { b, a, n, m, e } = setup();
  storeChanges(b, { policy: "Bac à sable" }, derive(b, m, e));
  expect(trackOf(b).rows).toHaveLength(0);
  const tiny = createChange(a.id, 5, "Sentiment", {
    other: n.id,
    axis: "Respect",
    delta: 15,
  });
  const change = createChange(a.id, 5, "Trait", { axis: "Courage", delta: 1 });
  storeChanges(b, { policy: "Autonome" }, [tiny, change]);
  expect(tiny.status).toBe("Retenu");
  expect(change.status).toBe("À revoir");
  a.mind.locked.push("Courage");
  change.status = "Retenu";
  expect(projectSpeaker(b, a, {}, n.id).traits.Courage).toBe(a.traits.Courage);
  const old = createChange(a.id, 1, "Souvenir", {
    text: "La barque",
    status: "Retenu",
    importance: 1,
    intensity: 4,
  });
  storeChanges(b, {}, [old]);
  expect(recollections(b, a, { at: 120 })[0].clarity).toBe(0);
  old.fixed = true;
  expect(recollections(b, a, { at: 120 })[0].clarity).toBe(100);
  expect(judgment(b, a, { at: 5 }, n.id)).toBeDefined();
  removeCard(b, n.id);
  expect(bookSchema.parse(b)).toEqual(b);
});
test("La confiance du bilan demeure la valeur de référence au prochain rendez-vous", () => {
  const { b, a, n, m } = setup();
  b.feelings.push({
    from: a.id,
    to: n.id,
    context: "",
    share: false,
    values: {
      Empathie: 2,
      Respect: 3,
      Loyauté: 0,
      Amour: 0,
      Gêne: 0,
      Haine: 0,
      Confiance: 3,
      Peur: 0,
      Jalousie: 0,
      Admiration: 0,
    },
  });
  commitTrust(b, m, { from: a.id, to: n.id, trust: 37, link: "" });
  expect(
    baseline(b, m).find((k) => k.from === a.id && k.to === n.id)?.trust,
  ).toBe(37);
  expect(relate(b, a.id, n.id, { at: 5 }).Confiance).toBe(3);
  expect(atDate(b, m.frame)).toBe(10);
  expect(plan(b, m)).toBeDefined();
});
test("Chaque auditeur porte sa propre interprétation. L’aparté et la direction ne passent pas aux tiers", () => {
  const { b, a, n, x, m } = setup();
  m.seats = draftMeeting(b).seats;
  a.traits.Méfiance = 5;
  x.traits.Méfiance = 1;
  const event = record(b, m, {
    kind: "Incarnation",
    speaker: n.id,
    target: a.id,
    text: "Je vous rendrai la clef ce soir.",
  });
  const list = derive(b, m, event).filter((r) => r.kind === "Souvenir");
  expect(list).toHaveLength(2);
  expect(list[0].text).not.toEqual(list[1].text);
  const aside = record(b, m, {
    kind: "Aparté",
    audience: [x.id],
    text: "Le pli secret",
  });
  expect(derive(b, m, aside).map((r) => r.who)).toEqual([x.id]);
  const directive = record(b, m, {
    kind: "Direction",
    target: n.id,
    text: "Je vous accuse",
  });
  expect(derive(b, m, directive)).toEqual([]);
});
test("Une habitude reste attachée au bon interlocuteur et à sa période", () => {
  const { b, a, n, x } = setup();
  const cue = createChange(a.id, 8, "Habitude", {
    other: n.id,
    habit: "Sujet à éviter",
    text: "chantier",
    status: "Retenu",
  });
  const alias = createChange(a.id, 9, "Habitude", {
    other: n.id,
    habit: "Surnom",
    text: "Capitaine",
    share: "Duo",
    status: "Retenu",
  });
  storeChanges(b, {}, [cue, alias]);
  const trial = (at: number, target: string, question = "Le chantier ?") =>
    prepare({
      book: b,
      c: a,
      frame: { at },
      target,
      audience: [target],
      question,
      history: [],
      trusted: false,
      conditions: [],
      emotion: "",
    }).local;
  expect(trial(9, n.id).reason).toBe("Sujet à éviter");
  expect(trial(7, n.id).reason).not.toBe("Sujet à éviter");
  expect(trial(9, x.id).reason).not.toBe("Sujet à éviter");
  expect(trial(10, n.id, "Qui es-tu ?").answer).toContain("Capitaine");
  expect(trial(10, x.id, "Qui es-tu ?").answer).not.toContain("Capitaine");
});
test("Une conviction et un changement de caractère exigent des précédents et une validation", () => {
  const { b, n, a, m } = setup();
  const line = record(b, m, {
    kind: "Incarnation",
    speaker: n.id,
    target: a.id,
    text: "Merci pour votre aide !",
  });
  expect(derive(b, m, line).some((r) => r.kind === "Trait")).toBe(false);
  for (const at of [6, 8])
    storeChanges(b, m.frame, [
      createChange(a.id, at, "Sentiment", {
        axis: "Confiance",
        delta: 40,
        other: n.id,
        status: "Retenu",
      }),
    ]);
  const suggestions = derive(b, m, line);
  expect(suggestions.some((r) => r.memory === "Conviction")).toBe(true);
  storeChanges(b, { policy: "Autonome" }, suggestions);
  const r = suggestions.find((x) => x.kind === "Trait")!;
  expect(r.status).toEqual("À revoir");
  r.status = "Retenu";
  expect(projectSpeaker(b, a, m.frame).traits.Méfiance).toEqual(
    a.traits.Méfiance - 1,
  );
  a.mind.locked.push("Méfiance");
  expect(projectSpeaker(b, a, m.frame).traits.Méfiance).toBe(a.traits.Méfiance);
});
test("L’oubli suit les dates du récit, y compris au changement de mois. Le rappel est daté et réversible", () => {
  const { b, a } = setup();
  b.clock = "Date";
  const r = createChange(a.id, 20280228, "Souvenir", {
    status: "Retenu",
    text: "Le jardin",
  });
  const reminder = createChange(a.id, 20280301, "Rappel", {
    ref: r.id,
    status: "Retenu",
  });
  storeChanges(b, {}, [r, reminder]);
  const clarity = (at: number) => recollections(b, a, { at })[0].clarity;
  expect(clarity(20280229)).toBeGreaterThan(90);
  expect(clarity(20280301)).toBe(100);
  reminder.status = "Refusé";
  expect(clarity(20280301)).toBeLessThan(clarity(20280229));
});
test("Un changement révoqué coupe les rappels. Une dette privée ne passe jamais dans le point de vue du tiers", () => {
  const { b, a, n, x, m } = setup();
  const e = record(b, m, {
    kind: "Incarnation",
    speaker: n.id,
    target: a.id,
    text: "Je vous dois deux caisses !",
  });
  const debt = derive(b, m, e).find((r) => r.kind === "Engagement")!;
  expect(debt.duty).toBe("Dette");
  debt.status = "Retenu";
  const issue = createChange(a.id, 11, "Issue", {
    ref: debt.id,
    status: "Retenu",
    text: "Tenue",
  });
  storeChanges(b, {}, [debt, issue]);
  expect(JSON.stringify(contextFor(b, x, {}).known)).not.toContain(
    "deux caisses",
  );
  expect(resolveDuty(b, {}, debt)).toBe("Tenue");
  debt.status = "Refusé";
  expect(active(b)).toHaveLength(0);
});
