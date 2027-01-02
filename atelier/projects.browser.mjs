import { chromium, expect } from "@playwright/test";
import process from "node:process";
import { URL } from "node:url";
import console from "node:console";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const page = await browser.newPage({ viewport: { width: 1370, height: 850 } });
page.setDefaultTimeout(7500);
const btn = (name) => page.getByRole("button", { name, exact: true });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
try {
  await page.goto(
    new URL("../build/atelier/Sillage.html", import.meta.url).href,
  );
  await expect(page.locator(".status")).toContainText("Enregistré");
  const parent = await page.locator(".project span").textContent();
  await btn("Projet").click();
  await btn("Créer un point de restauration").click();
  await page.getByLabel("Nom du point de restauration").fill("Avant la paix");
  await btn("Créer le point").click();
  await btn("Créer une variante").first().click();
  await page.getByLabel("Nom de la variante").fill("La paix retrouvée");
  await btn("Ouvrir la variante").click();
  await expect(page.locator(".project")).toContainText("La paix retrouvée");
  await expect(page.locator(".status")).toContainText("Enregistré");
  await page.reload();
  await expect(page.locator(".project")).toContainText("La paix retrouvée");
  await btn("Bibliothèque d’auteur").click();
  await expect(page.getByText(/Variante de/).first()).toBeVisible();
  await btn("Sauvegardes").click();
  await btn("Comparer au projet source").click();
  await expect(btn("Masquer la comparaison")).toBeVisible();
  await page.keyboard.press("Escape");
  await btn("Projet").click();
  await btn("Revenir au projet source").click();
  await expect(page.locator(".project span")).toHaveText(parent);
  await expect(page.locator(".status")).toContainText("Enregistré");
  await page.keyboard.press("Control+s");
  await expect(
    page.getByText(/Projet enregistré et point de sécurité créé/),
  ).toBeVisible();
  await btn("Projet").click();
  await btn("Créer une variante").click();
  await page.getByLabel("Nom de la variante").fill("Seconde piste");
  await btn("Ouvrir la variante").click();
  await expect(page.locator(".project")).toContainText("Seconde piste");
  await expect(page.locator(".status")).toContainText("Enregistré");
  const download = page.waitForEvent("download");
  await page.keyboard.press("Control+Shift+s");
  expect((await download).suggestedFilename()).toBe("Seconde piste.sillage");
  expect(errors).toEqual([]);
  console.log("Point nommé, variante, provenance et reprise vérifiés");
} finally {
  await browser.close();
}
