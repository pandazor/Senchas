import { chromium, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { URL } from "node:url";
import { join } from "node:path";
import process from "node:process";
import console from "node:console";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const page = await browser.newPage({ viewport: { width: 1480, height: 940 } });
page.setDefaultTimeout(4000);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.route(/^https?:/, (route) => {
  errors.push(route.request().url());
  return route.abort();
});
const by = (role, name) => page.getByRole(role, { name, exact: true });
const click = (name) => by("button", name).click();
const combo = (name, label) => by("combobox", name).selectOption({ label });
const shot = async (label) => {
  if (process.env.SHOTS)
    await page.screenshot({ path: join(process.env.SHOTS, label + ".png") });
};
const saved = () => expect(page.locator(".status")).toContainText("Enregistré");
const json = async () => {
  await saved();
  const pending = page.waitForEvent("download");
  await click("Exporter le projet JSON");
  return JSON.parse(await readFile(await (await pending).path(), "utf8"));
};
const section = page.locator(".world");
const mode = (i) => page.locator(".wModes button").nth(i);
const next = () => page.locator(".wActions button.primary").click();
const checkWidth = async () => {
  for (const width of [320, 740, 1480]) {
    await page.setViewportSize({ width, height: 940 });
    expect(
      await section
        .locator(".content")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThan(3);
  }
};
try {
  await page.goto(
    new URL(
      "../build/atelier/Sillage.html#heritiers-de-dur",
      import.meta.url,
    ).href,
  );
  await expect(section.locator("h1")).toHaveText("Les héritiers de Dûr");
  await expect(mode(1)).toHaveAttribute("aria-pressed", "true");
  await click("Organisations");
  await expect(section).toContainText("Organisations · 6");
  await shot("houses08");
  await checkWidth();
  await click("Générations");
  await expect(by("checkbox", "Simuler les générations")).toBeChecked();
  await checkWidth();
  await mode(0).click();
  await click("Prochain événement");
  await expect(section.locator(".wDecision")).toContainText("Conseil");
  await shot("council08");
  await page.getByRole("button", { name: "Changer le vote" }).first().click();
  await by("textbox", "Intervention de l’auteur au conseil").fill(
    "Écoutez les soignants.",
  );
  const pending = await json();
  await page.reload();
  await click("Vie du monde");
  expect(await json()).toEqual(pending);
  await click("Autoriser");
  await mode(2).click();
  await next();
  await expect(section.locator(".wControl")).toContainText("Terminé", {
    timeout: 90000,
  });
  const full = await json();
  const w = full.worlds[0];
  expect(w.tick).toBe(10950);
  expect(w.log.some((e) => e.act === "Naissance")).toBe(true);
  expect(w.log.some((e) => e.act === "Succession")).toBe(true);
  console.log(
    "30 ans",
    w.log.length,
    "faits,",
    w.log.filter((e) => e.affair?.votes.length).length,
    "votes,",
    w.log.filter((e) => e.act === "Naissance").length,
    "naissances,",
    w.log.filter((e) => e.act === "Succession").length,
    "successions,",
    JSON.stringify(full).length,
    "caractères.",
  );
  await click("Générations");
  const parent = w.log.find(
    (e) => e.affair?.child && e.act === "Naissance" && e.result === "Réussite",
  ).affair.child;
  await section
    .locator(".houseList button")
    .filter({ hasText: parent.name + " ·" })
    .first()
    .click();
  await click("Créer sa fiche de personnage");
  await saved();
  await click("Histoire");
  await combo("Lecture de l’histoire", "Réelle");
  await page.locator(".powerMap").scrollIntoViewIfNeeded();
  await shot("history08");
  await checkWidth();
  const map = await page.locator(".powerMap").boundingBox();
  expect(map.height).toBeGreaterThan(120);
  await by("checkbox", "Mandats et lignées uniquement").check();
  await combo("Lecture de l’histoire", "Point de vue");
  await combo("Regard de", "Dagna");
  await by("slider", "Date de la fresque").press("Home");
  await expect(section).toContainText("0 ans écoulés");
  await by("slider", "Date de la fresque").press("End");
  await click("Créer une variante avant ce fait");
  await click("Créer la variante");
  const branched = await json();
  expect(branched.worlds).toHaveLength(2);
  expect(branched.worlds[0].log).toEqual(w.log);
  expect(branched.cards.some((c) => c.id === parent.who)).toBe(true);
  await page.reload();
  expect(await json()).toEqual(branched);
  expect(errors).toEqual([]);
  console.log(
    "Organisations, conseil modifié, reprise en attente, fresque, variante et retour au projet validés.",
  );
} catch (e) {
  console.error(errors);
  await shot("society-failure");
  throw e;
} finally {
  await browser.close();
}
