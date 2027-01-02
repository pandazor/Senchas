import { chromium, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const page = await b.newPage();
const errors = [],
  requests = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.route(/^https?:/, (r) => {
  requests.push(r.request().url());
  return r.abort();
});
page.setDefaultTimeout(7500);
const btn = (name) => page.getByRole("button", { name, exact: true });
try {
  await page.goto(pathToFileURL(resolve("desktop-dist/index.html")).href);
  await expect(
    page.getByText("Votre première histoire", { exact: true }),
  ).toBeVisible();
  await expect(btn("Exemples")).toHaveCount(0);
  await expect(page.locator(".pathsBeta button")).toHaveCount(5);
  await page.getByLabel("Titre du nouveau projet").fill("Test de démarrage");
  await btn("Créer et ouvrir").click();
  await expect(page.locator(".status")).toContainText("Enregistré", {
    timeout: 12000,
  });
  await page.reload();
  await expect(page.locator(".status")).toContainText("Enregistré", {
    timeout: 12000,
  });
  await btn("Bibliothèque d’auteur").click();
  await expect(
    page.getByRole("heading", { name: "Test de démarrage", exact: true }),
  ).toBeVisible();
  for (const name of [
    "Sauvegardes",
    "Espaces",
    "Intelligence artificielle",
    "Aide et diagnostic",
    "Mes livres",
  ])
    await btn(name).click();
  expect(requests).toEqual([]);
  expect(errors).toEqual([]);
  console.log(
    "OK · Accueil vide, création, sauvegarde, reprise, navigation, aucun appel réseau.",
  );
} catch (e) {
  console.error(
    errors,
    requests,
    (await page.locator("body").innerText()).slice(0, 480),
  );
  throw e;
} finally {
  await b.close();
}
