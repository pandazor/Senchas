import { chromium, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { URL } from "node:url";
import process from "node:process";
import console from "node:console";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const page = await browser.newPage({ viewport: { width: 1350, height: 855 } });
page.setDefaultTimeout(12000);
const errors = [],
  requests = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.route(/^https?:/, (route) => {
  requests.push(route.request().url());
  return route.fulfill({
    headers: { "Access-Control-Allow-Origin": "*" },
    json: [{ tag_name: "v0.26.0-beta.2", html_url: "https://example.net" }],
  });
});
const button = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const shot = async (label) => {
  if (process.env.SHOTS)
    await page.screenshot({ path: join(process.env.SHOTS, label + ".png") });
};
const saved = () =>
  expect(page.locator(".status")).toContainText("Enregistré", {
    timeout: 45000,
  });
const until = () => page.locator(".wActions button.primary").click();
const load = async () => {
  await page.goto(
    new URL("../build/public/Sillage.html", import.meta.url).href,
  );
};
try {
  await load();
  await page.locator(".welcomeBeta summary").click();
  await expect(page.locator(".pathsBeta button")).toHaveCount(6);
  await click("Simuler un monde");
  await shot("guide");
  await click("Démarrer dans un nouveau projet");
  await saved();
  await click("Bibliothèque d’auteur");
  await click("Aide et diagnostic");
  await shot("aide");
  const download = page.waitForEvent("download");
  await click("Exporter le diagnostic");
  const diag = await readFile(await (await download).path(), "utf8");
  expect(diag).not.toContain("Simuler un monde");
  expect(diag).toContain("0.26.0");
  expect(requests).toEqual([]);
  await click("Vérifier maintenant");
  await expect(button("Télécharger v0.26.0-beta.2")).toBeVisible();
  expect(requests).toHaveLength(1);
  await click("Fermer");
  await click("Essayer Les héritiers de Dûr");
  await saved();
  const readJSON = async (name) => {
    const promise = page.waitForEvent("download");
    await click(name);
    return JSON.parse(await readFile(await (await promise).path(), "utf8"));
  };
  const classic = await readJSON("Exporter le projet JSON");
  expect(classic.format).toBe(14);
  await click("Observatoire");
  await click("Créer une variante historique");
  await saved();
  const converted = await readJSON("Exporter le projet JSON");
  expect(converted.format).toBe(15);
  expect(converted.worlds[0]).toEqual(classic.worlds[0]);
  expect(converted.worlds.at(-1).era.climate).toBe("Équilibré");
  await page.locator("button.project").click();
  expect(await readJSON("Exporter l’original · format 14")).toEqual(classic);
  await click("Fermer");
  await click("Simuler 1 000 ans à Dûr");
  await saved();
  await expect(page.locator(".wModes button").nth(1)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await click("Observatoire");
  await click("Équilibré");
  await expect(page.getByLabel("Climat historique")).toHaveValue("Équilibré");
  await shot("reglages");
  await click("Passer en C pour les trois réglages");
  await until();
  await expect(page.locator(".voyage")).toContainText("en vie");
  await shot("mille");
  await click("Sauvegarder");
  await expect(page.locator(".voyage")).toContainText("point transmis");
  await click("Agents");
  await click("Examiner");
  await saved();
  await expect(page.locator(".world")).toContainText("En pause");
  await click("Mémoire");
  await click("Archives intégrales");
  await shot("archives");
  await expect(page.locator(".world")).toContainText("Journal original");
  await until();
  await click("Arrêter");
  await expect(page.locator(".world")).toContainText("En pause");
  await saved();
  await page.reload();
  await click("Vie du monde");
  const start = Date.now();
  await until();
  await expect(page.locator(".world")).toContainText("Terminé", {
    timeout: 165000,
  });
  await saved();
  console.log(
    "Reprise jusqu’au millénaire et enregistrement",
    Date.now() - start,
    "ms",
  );
  await click("Mémoire");
  await click("Histoire longue");
  await shot("histoire");
  await expect(page.locator(".world")).toContainText("successions");
  await page.reload();
  await button("Vie du monde").click({ timeout: 45000 });
  await expect(page.locator(".world")).toContainText("Terminé", {
    timeout: 45000,
  });
  await shot("millenaire");
  await click("Observatoire");
  const observatory = page.locator(".observatory");
  await expect(observatory).toContainText("1 000");
  await expect(observatory.locator(".ohBars button")).toHaveCount(10);
  await observatory.locator(".ohStats").scrollIntoViewIfNeeded();
  await shot("panorama");
  await observatory
    .getByRole("button", { name: "Conflits", exact: true })
    .click();
  await expect(observatory.locator(".ohBattle")).not.toHaveCount(0);
  await shot("conflits");
  await observatory.locator(".ohJump").first().click();
  await expect(observatory.locator(".ohFocus")).toBeVisible();
  await shot("causes");
  expect(requests).toHaveLength(1);
  expect(errors).toEqual([]);
  console.log(
    "Guide, vérification à la demande, diagnostic, simulation et réouverture vérifiés.",
  );
} catch (e) {
  await shot("beta-erreur");
  console.log(errors);
  throw e;
} finally {
  await browser.close();
}
