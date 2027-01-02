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
const model = [];
await page.route("http://127.0.0.1:1234/v1/chat/completions", async (r) => {
  const body = r.request().postDataJSON();
  model.push(body);
  return r.fulfill({
    headers: { "Access-Control-Allow-Origin": "*" },
    json: {
      choices: [
        {
          message: {
            content:
              body.max_tokens === 24
                ? "1"
                : '["Je viens pour le reçu.","Faisons le point."]',
          },
        },
      ],
    },
  });
});
const section = page.locator(".world");
const mode = (i) => page.locator(".wModes button").nth(i);
const details = async (text) =>
  page.locator(".world summary").filter({ hasText: text }).first().click();
try {
  await page.goto(
    new URL("../build/atelier/Sillage.html#jours-incertains", import.meta.url)
      .href,
  );
  await expect(page.locator("nav [aria-current]")).toHaveText("Vie du monde");
  await expect(section.locator("h1")).toHaveText("Les jours incertains");
  await expect(section.locator(".wControl")).toContainText("Jour 10 · Matin");
  await expect(section.locator(".wControl")).toContainText("En pause");
  expect(page.url()).not.toContain("#jours-incertains");
  await expect(mode(1)).toHaveAttribute("aria-pressed", "true");
  await shot("monde");
  const initial = await json();
  for (const width of [890, 1024, 1280, 1620, 1820, 690, 1480]) {
    await page.setViewportSize({ width, height: 940 });
    expect(
      await page
        .locator("nav button")
        .evaluateAll((buttons) =>
          buttons.every((b) => b.scrollWidth <= b.clientWidth + 1),
        ),
    ).toBe(true);
  }

  await combo("Mise en voix", "Immersion");
  await click("Connexion IA");
  await by("textbox", "Identifiant du modèle").fill("modele-test");
  await click("Utiliser ce modèle");
  await click("Suggérer une initiative");
  await click("Envoyer au modèle");
  await click("Soumettre à l’auteur");
  await expect(section).toContainText("À arbitrer");
  expect(JSON.stringify(model)).not.toContain("Demander un délai de paiement");
  await click("Annuler");
  await saved();
  expect(await json()).toEqual(initial);
  model.length = 0;
  await click("Personnages");
  await combo("Personnage", "Maëra");
  await details("Tempérament");
  await shot("horaires");
  await click("Rumeurs");
  await details("Un client");
  await shot("rumeur");
  await mode(0).click();
  await click("Prochain événement");
  await expect(section).toContainText("À arbitrer");
  const pending = await json();
  await page.reload();
  await click("Vie du monde");
  expect(await json()).toEqual(pending);
  await click("Refuser");
  await mode(1).click();
  await click("Simuler jusqu’au jour 30");
  await expect(section).toContainText("Décision majeure");
  await shot("attente");
  await click("Autoriser");
  await mode(2).click();
  await expect(mode(2)).toHaveAttribute("aria-pressed", "true");
  await click("Simuler jusqu’au jour 30");
  await expect(section).toContainText("Terminé", { timeout: 12000 });
  const done = await json();
  const w = done.worlds[0];
  expect(w.tick).toBe(84);
  expect(done.tracks.slice(0, 3)).toEqual(initial.tracks.slice(0, 3));
  expect(w.log.some((e) => e.news)).toBe(true);
  await shot("resultat");
  await page.setViewportSize({ width: 320, height: 740 });
  await shot("monde-mobile");
  expect(
    await page.locator("html").evaluate((el) => el.scrollWidth),
  ).toBeLessThanOrEqual(320);
  expect(
    await page
      .locator(".world .content")
      .evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
  await page.setViewportSize({ width: 1480, height: 940 });
  await combo("Mise en voix", "Hybride");
  await click("Connexion IA");
  await by("textbox", "Identifiant du modèle").fill("modele-test");
  await click("Utiliser ce modèle");
  const enhance = by("button", "Rejouer les voix").first();
  const entries = page.locator(".wEntry");
  for (let i = 0; i < (await entries.count()); i++) {
    const item = entries.nth(i);
    const s = item.locator("summary").filter({ hasText: "Dialogue" });
    if (await s.count()) await s.click();
    if (await enhance.isVisible()) break;
  }
  await enhance.click();
  expect(model).toHaveLength(0);
  await click("Envoyer au modèle");
  await click("Retenir les répliques");
  expect(JSON.stringify(model)).not.toContain("Toma doit");
  expect(await section.innerText()).toContain("Je viens pour le reçu.");
  await details("Reprendre ou utiliser");
  await by("button", "Variante juste avant cet événement").first().click();
  await click("Créer la variante");
  const branch = await json();
  expect(branch.worlds).toHaveLength(2);
  expect(branch.worlds[1].log.length).toBe(w.log.length - 1);
  await details("Dialogue");
  await by("button", "Continuer à la table ronde").first().click();
  await expect(page.locator(".roomLine").first()).toBeVisible();
  await saved();
  await page.reload();
  expect(await json()).toEqual(branch);
  await click("Vie du monde");
  await click("Nouvelle simulation");
  await combo("Précision du temps", "Détaillé");
  await click("3650 jours");
  await click("Créer le parcours");
  await mode(2).click();
  await by(
    "combobox",
    "Création de personnages par les intrigues",
  ).selectOption("C");
  await expect(by("combobox", "Direction narrative")).toHaveValue("B");
  await by("combobox", "Direction narrative").selectOption("C");
  await page.locator(".wActions button.primary").click();
  await click("Pause");
  await expect(section).toContainText("En pause");
  await saved();
  const paused = await json();
  await page.reload();
  expect(await json()).toEqual(paused);
  await click("Vie du monde");
  await page.locator("aside button.item").last().click();
  await expect(section).toContainText("En pause");
  await page.locator(".wActions button.primary").click();
  await expect(section).toContainText("Terminé", { timeout: 65000 });
  const ten = await json();
  expect(ten.worlds.at(-1).tick).toBe(87600);
  await page.reload();
  expect(await json()).toEqual(ten);
  console.log(
    "10 ans · " +
      ten.worlds.at(-1).log.length +
      " initiatives, JSON complet " +
      JSON.stringify(ten).length +
      " caractères.",
  );
  expect(errors).toEqual([]);
  console.log(
    "Dûr, arbitrages A/B/C, dialogue IA simulé, variante, table ronde, écran 320 px et pause pluriannuelle validés.",
  );
} catch (e) {
  console.error(errors);
  await shot("monde-erreur");
  throw e;
} finally {
  await browser.close();
}
