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
const creation = "Création de personnages par les intrigues";
const century = new URL(
  "../build/atelier/Sillage.html#ombres-de-dur",
  import.meta.url,
);
try {
  await page.goto(century.href);
  await expect(section.locator("h1")).toHaveText("Les ombres de Dûr");
  await expect(mode(1)).toHaveAttribute("aria-pressed", "true");
  await expect(by("combobox", creation)).toHaveValue("B");
  await click("Intrigues");
  await checkWidth();
  await mode(2).click();
  await next();
  await expect(section.locator(".wDecision")).toContainText(
    "Proposition de personnage",
    { timeout: 20000 },
  );
  await by("textbox", "Nom de la recrue").fill("Éloi des quais");
  const interrupted = await json();
  await page.reload();
  await click("Vie du monde");
  expect(await json()).toEqual(interrupted);
  await click("Autoriser");
  await combo(creation, "C · Création autonome");
  await next();
  await expect(section.locator(".wControl")).toContainText("Terminé", {
    timeout: 140000,
  });
  const b = await json(),
    w = b.worlds[0];
  expect(w.tick).toBe(36500);
  expect(w.log.some((e) => e.affair?.child?.name === "Éloi des quais")).toBe(
    true,
  );
  await click("Intrigues");
  await expect(page.locator(".plotDecades details")).toHaveCount(10);
  await combo("Filtrer les dossiers", "Riposte");
  await page.locator(".plotFile").scrollIntoViewIfNeeded();
  await checkWidth();
  await shot("plots09");
  await click("Chapitre privé");
  await click("Brouillon de scène");
  await click("Raconte-moi ce siècle");
  await expect(by("textbox", "Brouillon de chronique")).toHaveValue(
    /Années 91 à 100/,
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
  expect(JSON.stringify(sent)).not.toContain("Garder un passage discret");
  expect(JSON.stringify(sent)).not.toContain(
    "Éloi des quais rejoint le groupe",
  );
  await click("Conserver dans le Lore");
  await combo("Regard sur les intrigues", "Public");
  await expect(page.locator(".plotFile")).toHaveCount(0);
  await expect(page.locator(".plotStats")).toHaveCount(0);
  const copy = await json();
  expect(copy.scenes.length).toBe(b.scenes.length + 1);
  await page.reload();
  expect(await json()).toEqual(copy);
  console.log(
    "Dûr · 100 ans, B puis C,",
    w.log.length,
    "faits et",
    w.log.filter((e) => e.plot?.start).length,
    "intrigues. Reprise et chapitres vérifiés.",
  );
  expect(errors).toEqual([]);
} finally {
  await browser.close();
}
