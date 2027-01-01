import { chromium, expect } from "@playwright/test";
import process from "node:process";
import { URL } from "node:url";
import console from "node:console";
import { readFile } from "node:fs/promises";
import { Buffer } from "node:buffer";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 875 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("request", (req) => {
  if (/^https?:/.test(req.url())) errors.push(req.url());
});
page.setDefaultTimeout(4000);
const btn = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => btn(name).click();
const shot = async (n) => {
  if (process.env.SHOTS)
    await page.screenshot({ path: process.env.SHOTS + "/" + n + ".png" });
};
try {
  await page.goto(
    new URL("../build/atelier/Sillage.html", import.meta.url).href,
  );
  await expect(page.getByText("Enregistré")).toBeVisible();
  await shot("desktop");
  await click("Un témoin embarrassant");
  await page.locator(".rootNode").click();
  await expect(page.getByText(/ne notez pas mon matricule/)).toBeVisible();
  await shot("temoin");
  await click("Aperçu");
  await page.getByLabel(/Scène terminée/).check();
  await page.getByLabel(/Droit de consultation/).check();
  await click("Comparer sa signature au registre");
  await expect(page.getByText(/Je vous le confirme/)).toHaveCount(0);
  await page.getByLabel("Jouer en tant que confident").check();
  await expect(page.getByText(/Je vous le confirme/)).toBeVisible();
  await click("Rejouer");
  await expect(page.getByText(/Je vous le confirme/)).toHaveCount(0);
  await click("Agents");
  await expect(page.getByLabel("Contexte", { exact: false })).toHaveValue("");
  await page.getByLabel("Je parle en tant que").selectOption("yes");
  await click("Des rumeurs ?");
  await click("Ta source ?");
  await expect(page.locator(".history")).toContainText(
    "conversation sur le quai",
  );
  const boxes = await page
    .locator(".history .exchange")
    .evaluateAll((items) =>
      items.map((el) => el.getBoundingClientRect().toJSON()),
    );
  expect(boxes[1].top).toBeGreaterThanOrEqual(boxes[0].bottom);
  await shot("confident");
  await page.getByLabel("Je parle en tant que").selectOption("no");
  await expect(page.locator(".history")).not.toContainText(
    "conversation sur le quai",
  );
  await page.getByRole("button", { name: /Le manutentionnaire/ }).click();
  await page.getByLabel("Votre message").fill("Pourquoi as-tu peur ?");
  await page.getByLabel("Votre message").press("Enter");
  await expect(page.locator(".history")).toContainText("matricule");
  await page.getByLabel("Style").selectOption("Recycleur");
  await page.getByLabel("Tempérament").selectOption("Tsundere");
  await page.getByLabel("Tic de langage").check();
  await page.getByLabel("Fin de phrase").fill("Pigé ?");
  await page.getByLabel(/Fréquence du tic/).press("End");
  await click("Que sais-tu ?");
  await expect(page.locator(".history")).toContainText("Pigé ?");
  await page.getByLabel("Tic de langage").uncheck();
  await page.getByRole("button", { name: /Le secrétaire/ }).click();
  await click("Scènes");
  await click("La huitième caisse");
  await click("Arbre des choix");
  await expect(page.locator(".wires")).toHaveCSS("width", "954px");
  await click("Écriture");
  const exported = page.waitForEvent("download");
  await click("Extrait de la scène");
  const downloadScene = await exported;
  if (process.env.SHOTS)
    await downloadScene.saveAs(process.env.SHOTS + "/extrait.json");
  const gameScene = JSON.parse(
    await readFile(await downloadScene.path(), "utf8"),
  );
  expect(gameScene.priority).toBe(1);
  expect(gameScene.notes).toBeUndefined();
  await click("Aperçu");
  const send = page.getByRole("button", { name: /Prélever 20/ });
  await expect(send).toBeDisabled();
  await expect(page.getByText("Demander un indicatif au receleur")).toHaveCount(
    0,
  );
  await page.getByText("Contexte d’essai", { exact: false }).click();
  await page.getByLabel("Repaire pirate").check();
  await expect(
    page.getByText("Demander un indicatif au receleur"),
  ).toBeVisible();
  await page.getByLabel(/60 s consécutives/).check();
  await page.getByLabel("Demander conseil").selectOption("dagna");
  await expect(page.getByText(/Je choisirais « Prélever/)).toBeVisible();
  await send.click();
  await expect(page.getByText(/· 0 biens disponibles/)).toBeVisible();
  await expect(page.getByText(/Le colis est parti/)).toBeVisible();
  await click("Rejouer");
  if (!(await page.getByLabel(/Temps écoulé/).isVisible()))
    await page.getByText("Contexte d’essai", { exact: false }).click();
  await page.getByLabel(/Temps écoulé/).fill("600");
  await page.getByLabel(/Temps écoulé/).press("Tab");
  await expect(page.getByText(/Le dispensaire cherche/)).toBeVisible();
  await click("Quitter l’aperçu");
  await page.locator(".choiceNode").first().click();
  await page.getByLabel("Conséquence immédiate").fill("La piste est claire.");
  await page.getByLabel("Route · atelier").selectOption("Fermer");
  await page.getByLabel("Nom de la route").fill("Dûr");
  await page.keyboard.press("Escape");
  await expect(page.getByText("La piste est claire.")).toBeVisible();
  await click("Aperçu");
  await click("Comparer les bordereaux");
  await expect(page.getByText(/Dûr fermée/)).toBeVisible();
  await click("Écriture");
  await shot("writing");
  await page.getByLabel("Titre de la scène").fill("Le dispensaire");
  await expect(page.getByText("Enregistré")).toBeVisible();
  await page.reload();
  await expect(page.locator("h1")).toHaveText("Le dispensaire");
  await click("Carte");
  await shot("board");
  await page.locator(".surface").dblclick({ position: { x: 50, y: 220 } });
  await expect(page.locator(".mapCard")).toHaveCount(8);
  await click("Annuler");
  await expect(page.locator(".mapCard")).toHaveCount(7);
  const node = page.locator(".mapCard").first();
  const before = await node.boundingBox();
  await node.dragTo(node, {
    sourcePosition: { x: 10, y: 15 },
    targetPosition: { x: 50, y: 45 },
  });
  expect((await node.boundingBox()).x).toBeGreaterThan(before.x + 15);
  await click("Lier");
  await page
    .getByRole("combobox", { name: "Vers", exact: true })
    .selectOption("dur");
  await page.getByLabel("Nature de la relation").fill("Conflit");
  await click("Enregistrer le lien");
  await expect(page.getByText("Conflit")).toBeVisible();
  await click("Fiches");
  await click("Personnaliser");
  await page.getByLabel("Masquer Âge").uncheck();
  await click("Terminer");
  await page.getByLabel("Âge").fill("41");
  await page.getByLabel("Ajouter une image").setInputFiles({
    name: "portrait.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4//8/AwAI/AL+KDvSAAAAAElFTkSuQmCC",
      "base64",
    ),
  });
  await expect(page.getByAltText("Illustration")).toBeVisible();
  await click("Lore");
  await page.getByLabel("Point de vue").selectOption("dagna");
  await expect(page.getByText(/sept caisses/)).toBeVisible();
  await expect(page.getByText(/soigner ses blessés/)).toHaveCount(0);
  await click("Agents");
  await page.getByRole("button", { name: /Le receleur/ }).click();
  await page.getByLabel("Votre message").fill("Que sais-tu du remorqueur ?");
  await click("Envoyer");
  await expect(
    page.locator(".talk").getByText(/Je connais l’indicatif/),
  ).toBeVisible();
  await expect(page.getByText(/soigner ses blessés/)).toHaveCount(0);
  const request = page.waitForEvent("download");
  await click("Exporter le projet JSON");
  const download = await request;
  const path = await download.path();
  const data = JSON.parse(await readFile(path, "utf8"));
  expect(data.cards[0].fields[3].value).toBe("41");
  expect(data.links).toHaveLength(7);
  await page.locator(".project").click();
  await page.getByLabel("Nouveau projet").fill("Mon livre");
  await click("Créer");
  await click("Écrire une scène");
  await page.getByLabel("Titre de la scène").fill("Prologue");
  await page.locator(".project").click();
  await expect(page.getByLabel("Importer une copie")).toBeEnabled();
  await page.getByLabel("Importer une copie").setInputFiles({
    name: "projet.json",
    mimeType: "application/json",
    buffer: await readFile(path),
  });
  await expect(page.locator("h1")).toHaveText("Le dispensaire");
  await page.setViewportSize({ width: 320, height: 740 });
  for (const tab of [
    "Scènes",
    "Écriture",
    "Aperçu",
    "Fiches",
    "Carte",
    "Lore",
    "Agents",
  ]) {
    await btn(tab).first().click();
    await page.waitForTimeout(100);
    expect(
      await page.locator("html").evaluate((el) => el.scrollWidth),
    ).toBeLessThanOrEqual(320);
    await shot("small-" + tab);
  }
  await page.setViewportSize({ width: 1280, height: 840 });
  await click("Scènes");
  await click("Écriture");
  await expect(page.getByText("Enregistré")).toBeVisible();
  const second = await page.context().newPage();
  await second.goto(page.url());
  await second.getByRole("button", { name: "Écriture" }).click();
  await page.getByLabel("Titre de la scène").fill("Premier auteur");
  await expect(page.getByText("Enregistré")).toBeVisible();
  await second.getByLabel("Titre de la scène").fill("Modification concurrente");
  await expect(second.getByText(/Conflit entre fenêtres/)).toBeVisible();
  await second.getByLabel("Titre de la scène").fill("Encore en conflit");
  await second.waitForTimeout(300);
  await second.close();
  await page.reload();
  await expect(page.locator("h1")).toHaveText("Premier auteur");
  await click("Écriture");
  await page.getByLabel("Titre de la scène").fill("Version à annuler");
  await click("Annuler");
  await expect(page.locator("h1")).toHaveText("Premier auteur");
  await click("Rétablir");
  await expect(page.locator("h1")).toHaveText("Version à annuler");
  await expect(page.getByText("Enregistré")).toBeVisible();
  expect(errors).toEqual([]);
  console.log(
    "Lecture, conditions, échéance, route, rechargement, carte, fiche, image, lore, agent, projets et 320 px validés.",
  );
} catch (e) {
  await shot("failure");
  console.log(errors);
  throw e;
} finally {
  await browser.close();
}
