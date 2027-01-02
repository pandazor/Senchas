import { URL } from "node:url";
import { chromium, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import process from "node:process";
import console from "node:console";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (err) => errors.push(String(err)));
await page.route(/^https?:/, (r) => {
  errors.push(r.request().url());
  return r.abort();
});
page.setDefaultTimeout(4500);
const by = (role, name) => page.getByRole(role, { name, exact: true });
const click = (name) => by("button", name).click();
const dialog = page.getByRole("dialog");
async function json() {
  const wait = page.waitForEvent("download");
  await click("Exporter le projet JSON");
  return JSON.parse(await readFile(await (await wait).path(), "utf8"));
}
try {
  await page.goto(
    new URL("../build/atelier/Sillage.html#roman-long-de-dur", import.meta.url)
      .href,
  );
  await expect(page.locator(".status")).toContainText("Enregistré");
  const first = await json();
  await click("Guide de l’atelier");
  const search = by("searchbox", "Chercher une fonction");
  await expect(search).toBeFocused();
  await expect(dialog).toContainText("Lecteur virtuel");
  await search.fill("Xyzzy");
  await expect(dialog).toContainText("Aucun résultat");
  await search.fill("reECRiTure");
  await expect(
    dialog.getByRole("button", { name: "Aller à Manuscrit" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await click("Lecteur virtuel");
  await page.keyboard.press("Control+k");
  await expect(dialog).toHaveCount(1);
  await expect(dialog).toContainText("Carnet de lecture");
  await click("Chapitre suivant");
  await expect(dialog).toContainText("Le bruit des caisses");
  await click("Ouvrir le chapitre dans le manuscrit");
  await expect(by("textbox", "Titre dans le plan")).toHaveValue(
    "L’ouverture · an 1",
  );
  await click("Lecteur virtuel");
  await click("Chapitre précédent");
  await expect(by("button", "Chapitre précédent")).toBeDisabled();
  await click("Fermer");
  await click("Agrandir le texte");
  await expect(by("textbox", "Texte de la scène")).toHaveCSS(
    "font-size",
    "20px",
  );
  await click("Réduire le texte");
  await page.keyboard.press("Control+k");
  await search.fill("dialoguer");
  await dialog.getByRole("button", { name: "Aller à Agents" }).click();
  await expect(page.locator("nav [aria-current]")).toHaveText("Agents");
  await page.locator("nav").getByRole("button", { name: "Manuscrit" }).click();
  await expect(by("textbox", "Titre dans le plan")).toHaveValue(
    "L’ouverture · an 1",
  );
  await click("Étoffer");
  await expect(dialog).toContainText("1 requête prévue");
  await by("checkbox", "Faire intervenir les sept assistants").check();
  await expect(dialog).toContainText("7 requêtes prévues");
  await by("checkbox", "Faire intervenir les sept assistants").uncheck();
  await click("Fermer");
  await page.locator(".project").click();
  await expect(dialog).toContainText("Importer une copie");
  await click("Fermer");
  for (const width of [1920, 1440, 1280, 1024, 840, 768, 690, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.locator("nav button")).toHaveCount(10);
    expect(
      await page
        .locator("nav button")
        .evaluateAll((items) =>
          items.every(
            (b) =>
              b.scrollWidth <= b.clientWidth + 1 &&
              b.getBoundingClientRect().right <=
                b.ownerDocument.documentElement.clientWidth + 1,
          ),
        ),
    ).toBe(true);
  }
  for (const btn of await page.locator("nav button").all()) {
    await btn.click();
    expect(await page.locator("html").evaluate((el) => el.scrollWidth)).toBe(
      320,
    );
  }
  await click("Guide de l’atelier");
  await expect(search).toBeVisible();
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(
    0,
  );
  await click("Fermer");
  await page.locator("nav").getByRole("button", { name: "Manuscrit" }).click();
  await click("Lecteur virtuel");
  await click("Chapitre précédent");
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(
    0,
  );
  await click("Fermer");
  expect(await json()).toEqual(first);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.locator(".project").click();
  await by("textbox", "Nouveau projet").fill("Ébauche du quai");
  await click("Créer");
  await expect(page.locator(".status")).toContainText("Enregistré");
  await page.locator(".project").click();
  await by("searchbox", "Chercher un projet").fill("memoires de dur");
  await click(first.title);
  await expect(page.locator(".status")).toContainText("Enregistré");
  await click("Manuscrit");
  await expect(by("textbox", "Titre dans le plan")).toHaveValue(
    "L’ouverture · an 28",
  );
  expect(await json()).toEqual(first);
  expect(errors).toEqual([]);
  console.log(
    "Guide, clavier, lecteur, taille du texte, neuf largeurs de 320 à 1920 px et export inchangé, sans réseau.",
  );
} finally {
  await browser.close();
}
