import { chromium, expect } from "@playwright/test";
import process from "node:process";
import { URL } from "node:url";
import { join } from "node:path";
import console from "node:console";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const page = await browser.newPage({
  offline: true,
  viewport: { width: 1440, height: 950 },
});
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.setDefaultTimeout(75000);
const click = (name) => page.getByRole("button", { name, exact: true }).click();
const shot = async (label) => {
  if (process.env.SHOTS)
    await page.screenshot({ path: join(process.env.SHOTS, label + ".png") });
};
try {
  await page.goto(
    new URL("../build/public/Sillage.html", import.meta.url).href,
  );
  await click("Espaces");
  await click("Expert");
  await click("Mes livres");
  await page
    .getByLabel("Ouvrir un fichier")
    .setInputFiles(join(process.env.OUT, "Dur-2.sillage"));
  await expect(page.locator(".status")).toContainText("Enregistré");
  await click("Vie du monde");
  await click("Observatoire");
  await expect(
    page.getByRole("button", { name: "Héritages", exact: true }),
  ).toBeVisible({ timeout: 5000 });
  await click("Héritages");
  await expect(page.locator(".inheritance")).toContainText(
    "Les cicatrices de Dûr",
  );
  await shot("cicatrices");
  await click("Comparer les récits");
  await expect(page.locator(".inheritance")).toContainText(
    "Version officielle",
  );
  await click("Courants politiques");
  await expect(page.locator(".inheritance")).toContainText("Revanchards");
  await click("Familles");
  await expect(page.locator(".ancestry button").first()).toBeVisible();
  await page.locator(".ancestry").scrollIntoViewIfNeeded();
  await shot("familles");
  await page.setViewportSize({ width: 380, height: 850 });
  await expect(page.locator(".inheritance")).toBeVisible();
  expect(
    await page
      .locator(".inheritance")
      .evaluate((d) => d.scrollWidth - d.clientWidth),
  ).toBeLessThan(4);
  await page.locator(".ancestry").scrollIntoViewIfNeeded();
  await shot("familles-mobile");
  await page.setViewportSize({ width: 1440, height: 950 });
  await click("Conséquences");
  await page.getByLabel("Encore actives").check();
  await page.getByLabel("Encore actives").uncheck();
  await click("Créer un tome de ces événements");
  await expect(page.locator(".inheritance")).toContainText("scènes publiques");
  await expect(page.locator(".status")).toContainText("Enregistré");
  await click("Familles");
  await click("Réunir les héritiers");
  await expect(page.locator(".status")).toContainText("Enregistré");
  await expect(page.locator("body")).toContainText("Héritiers ·");
  await page.reload();
  await click("Vie du monde");
  await click("Observatoire");
  await click("Héritages");
  await expect(page.locator(".inheritance")).toContainText(
    "Les cicatrices de Dûr",
  );
  expect(errors).toEqual([]);
  console.log(
    "Héritages, courants, arbre, récit public, table ronde, mobile et reprise vérifiés",
  );
} catch (e) {
  await shot("heritage-error");
  console.log(errors);
  throw e;
} finally {
  await browser.close();
}
