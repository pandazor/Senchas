import { chromium, expect } from "@playwright/test";
import { join } from "node:path";
import { URL, pathToFileURL } from "node:url";
import { copyFile, readFile, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import process from "node:process";
import console from "node:console";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const dir = await mkdtemp(join(tmpdir(), "sillage-reprise-"));
const file = join(dir, "Sillage.html");
const url = pathToFileURL(file).href;
const source = new URL("../build/public/Sillage.html", import.meta.url);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1350, height: 855 } });
page.setDefaultTimeout(4800);
page.on("pageerror", (e) => errors.push(String(e)));
await page.route(/^https?:/, (r) => {
  errors.push(r.request().url());
  return r.abort();
});
const by = (role, name) => page.getByRole(role, { name, exact: true });
const click = (name) => by("button", name).click();
const saved = () => expect(page.locator(".status")).toContainText("Enregistré");
const read = async (name = "Exporter le projet JSON") => {
  await saved();
  const dl = page.waitForEvent("download");
  await click(name);
  return readFile(await (await dl).path());
};
const shot = async (label) => {
  if (process.env.SHOTS)
    await page.screenshot({ path: join(process.env.SHOTS, label + ".png") });
};
try {
  await copyFile(source, file);
  await page.goto(url);
  await expect(by("dialog", "Bibliothèque d’auteur")).toBeVisible();
  for (const width of [1350, 320, 750]) {
    await page.setViewportSize({ width, height: 855 });
    await expect
      .poll(() =>
        page
          .locator("dialog")
          .first()
          .evaluate((d) => d.scrollWidth - d.clientWidth),
      )
      .toBeLessThan(3);
    await shot("accueil" + width);
  }
  await page.setViewportSize({ width: 1350, height: 855 });
  await by("textbox", "Titre du nouveau projet").fill("Écriture à Dûr");
  await click("Créer et ouvrir");
  await saved();
  await click("Commencer un roman");
  await page
    .getByLabel("Texte de la scène")
    .fill("Extrait privé de mon carnet.");
  await saved();
  const original = JSON.parse(await read());
  await click("Bibliothèque d’auteur");
  const exportFile = await read("Télécharger le .sillage");
  await click("Sauvegardes");
  await by("textbox", "Nom du point de restauration").fill("Première journée");
  await click("Créer le point");
  await expect(
    page.getByText("Première journée", { exact: true }),
  ).toBeVisible();
  await click("Fermer");
  await page.getByLabel("Texte de la scène").fill("Nouvelle version.");
  await saved();
  await click("Bibliothèque d’auteur");
  await click("Sauvegardes");
  await page
    .getByText("Première journée", { exact: true })
    .locator("../..")
    .getByRole("button", { name: "Comparer" })
    .click();
  await expect(
    page.getByRole("heading", { name: /^1 passages?/ }),
  ).toBeVisible();
  await page
    .getByText("Première journée", { exact: true })
    .locator("../..")
    .getByRole("button", { name: "Restaurer une copie" })
    .click();
  await saved();
  const restored = JSON.parse(await read());
  expect(restored.manuscript).toEqual(original.manuscript);
  await click("Bibliothèque d’auteur");
  await by("button", "Mes livres").click();
  await page.getByLabel("Ouvrir un fichier").setInputFiles({
    name: "test.sillage",
    mimeType: "application/octet-stream",
    buffer: exportFile.subarray(0, -29),
  });
  await expect(page.getByRole("dialog")).toContainText("endommagée");
  await page.getByLabel("Ouvrir un fichier").setInputFiles({
    name: "test.sillage",
    mimeType: "application/octet-stream",
    buffer: exportFile,
  });
  expect(JSON.parse(await read())).toEqual(original);
  if (process.env.SILLAGE_PREVIOUS) {
    await click("Bibliothèque d’auteur");
    await click("Espaces");
    await click("Expert");
    await click("Fermer");
    await page.goto("about:blank");
    await copyFile(process.env.SILLAGE_PREVIOUS, file);
    await page.goto(url + "#dur-definitive");
    await click("Éditer et publier");
    await click("Épreuve");
    await click("Signet");
    await click("Fermer");
    const old = JSON.parse(await read());
    expect(old.format).toBe(14);
    await page.goto("about:blank");
    await copyFile(source, file);
    await page.goto(url);
    await expect(by("button", "Éditer et publier")).toBeVisible();
    expect(JSON.parse(await read())).toEqual(old);
    await click("Bibliothèque d’auteur");
    const desktopFile = await read("Télécharger le .sillage");
    if (process.env.SHOTS)
      await writeFile(join(process.env.SHOTS, "reprise.sillage"), desktopFile);
    await click("Exporter une copie JSON");
    await click("Fermer");
    await page.reload();
    expect(JSON.parse(await read())).toEqual(old);
  }
  expect(errors).toEqual([]);
  console.log(
    "Bibliothèque, passage depuis la version antérieure si fournie, sauvegardes, restauration, fichier abîmé, 320 px et hors ligne vérifiés.",
  );
} catch (e) {
  await shot("portable-error");
  throw e;
} finally {
  await browser.close();
}
