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
const sent = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.route(/^https?:/, (route) => {
  if (route.request().url() === "http://127.0.0.1:1234/v1/chat/completions") {
    sent.push(route.request().postDataJSON());
    return route.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      json: {
        choices: [{ message: { content: "Chronique publique de test." } }],
      },
    });
  }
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
const creation = "Création de personnages par les intrigues",
  director = "Direction narrative";
const link = new URL(
  "../build/atelier/Sillage.html#memoires-de-dur",
  import.meta.url,
);
try {
  await page.goto(link.href);
  await expect(section.locator("h1")).toHaveText("Les mémoires de Dûr");
  await expect(by("combobox", director)).toHaveValue("B");
  await click("Sagas");
  await click("Pièces");
  await by("textbox", "Vérité de l’auteur").fill("SECRET D’ATELIER");
  await checkWidth();
  await click("Créer une pièce");
  await by("textbox", "Titre de la pièce").fill("SECRET MANUSCRIT");
  await combo("Lecture de la saga", "Publique");
  await expect(page.locator(".saga")).not.toContainText("SECRET");
  await mode(2).click();
  await by("combobox", creation).selectOption("C");
  await next();
  await expect(section.locator(".wDecision")).toContainText(
    "Occasion de croisement",
    { timeout: 20000 },
  );
  await combo("Nature du rapprochement", "Dépendance");
  await by("textbox", "Note de mise en scène · auteur").fill("SECRET DE TEST");
  const before = await json();
  await page.reload();
  await click("Vie du monde");
  expect(await json()).toEqual(before);
  await click("Autoriser");
  await click("Une unité");
  const decision = (await json()).worlds[0].log.at(-1);
  expect(decision.saga.stage).toBe("Décision");
  expect(decision.saga.relation).toBe("Dépendance");
  expect(decision.what).not.toContain("SECRET");
  await by("combobox", director).selectOption("C");
  const start = Date.now();
  await next();
  await expect(page.locator(".wControl")).toContainText("Terminé", {
    timeout: 240000,
  });
  console.log("300 ans en", Date.now() - start, "ms");
  const b = await json(),
    w = b.worlds[0];
  expect(w.tick).toBe(109500);
  await page.reload();
  await click("Vie du monde");
  expect(await json()).toEqual(b);
  await click("Sagas");
  await checkWidth();
  await page.locator(".sagaLines").scrollIntoViewIfNeeded();
  await shot("frise10");
  await click("Croisements");
  await page.locator(".sagaBooks .sagaLink").first().click();
  await expect(page.locator(".sagaFocus")).toContainText(
    "Pourquoi en est-on arrivé là",
  );
  await page.locator(".sagaFocus .sagaLink").first().click();
  await click("Héritages");
  await checkWidth();
  await click("Tomes");
  await expect(page.locator(".sagaBooks article")).toHaveCount(3);
  await checkWidth();
  await page.locator(".sagaBooks").scrollIntoViewIfNeeded();
  await shot("tomes10");
  await click("Raconter la saga publique");
  await expect(by("textbox", "Brouillon de chronique")).not.toHaveValue(
    /SECRET/,
  );
  await page
    .getByText("Reformulation facultative par IA", { exact: true })
    .click();
  await page
    .locator("dialog")
    .getByRole("button", { name: "Connexion IA", exact: true })
    .click();
  await by("textbox", "Identifiant du modèle").fill("modele-de-test");
  await click("Utiliser ce modèle");
  expect(sent).toHaveLength(0);
  await click("Envoyer au modèle");
  await expect(by("textbox", "Brouillon de chronique")).toHaveValue(
    "Chronique publique de test.",
  );
  expect(sent).toHaveLength(1);
  expect(JSON.stringify(sent)).not.toContain("SECRET");
  expect(errors).toEqual([]);
  console.log(
    "Sagas, arbitrage, frise, transmissions, trois tomes et IA simulée validés.",
  );
} finally {
  await browser.close();
}
