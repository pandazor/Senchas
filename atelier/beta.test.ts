import { it, expect, vi } from "vitest";
import { report, updates, latest, releasePage } from "./beta";
import { blank } from "./model";
import { attach, beginJourney } from "./passage";
import { millennial } from "./centuries";
import { advance } from "./world";

it("aucun contact par défaut, préversions triées et destination fixe", async () => {
  const get = vi.fn();
  expect(await updates(false, get)).toBeUndefined();
  expect(get).not.toHaveBeenCalled();
  const tag = "v0.25.0-beta.12";
  expect(
    latest([
      { tag_name: "v0.25.0-beta.2" },
      { tag_name: "v0.25.0", draft: true },
      { tag_name: tag, html_url: "https://example.net" },
      { tag_name: "v0.25.0/../bad" },
    ]),
  ).toBe(tag);
  expect(releasePage(tag)).toBe(
    "https://github.com/pandazor/Senchas/releases/tag/" + tag,
  );
  expect(latest([{ tag_name: tag }, { tag_name: "v0.25.0" }])).toBe("v0.25.0");
  expect(latest([{ tag_name: "v0.25.0-beta.1" }])).toBeUndefined();
  expect(releasePage("https://example.net")).toBe(
    "https://github.com/pandazor/Senchas/releases",
  );
  get.mockResolvedValue({ ok: true, json: async () => [{ tag_name: tag }] });
  expect(await updates(true, get)).toBe(tag);
  expect(get.mock.calls[0][1]).toMatchObject({
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
  });
});
it("diagnostic expurgé, même si le texte ou le nom du projet contient des secrets", () => {
  const b = blank("privé");
  b.manuscript.pages.forEach((p) => (p.text = "privé"));
  const data = JSON.stringify(
    report(b, {
      os: "Linux",
      desktop: true,
      connected: true,
      interrupted: true,
    }),
  );
  expect(data).not.toContain("privé");
  expect(data).toContain("Linux");
  expect(data).toContain("0.25.0-beta.1");
});
it("le calcul fractionné conserve les décisions et refuse un retour obsolète", () => {
  let b = millennial();
  const w = b.worlds[0];
  w.mode = w.plots.creation = w.saga.director = "C";
  const ref = structuredClone(b);
  advance(ref, ref.worlds[0], 380);
  const next = beginJourney(
    structuredClone(b),
    { path: w.path, end: 380, seek: false },
    (s) => {
      if (s.slice) {
        b = attach(b, s.slice);
        if (s.slice.from !== s.slice.tick)
          expect(() => attach(b, s.slice!)).toThrow();
      }
    },
  );
  if (next()) {
    next("Sauvegarder");
    while (next()) {
      /* consume one slice at a time */
    }
  }
  expect(b.worlds[0].log.map((e) => [e.tick, e.act, e.result])).toEqual(
    ref.worlds[0].log.map((e) => [e.tick, e.act, e.result]),
  );
  expect(b.worlds[0].tick).toBe(380);
});
