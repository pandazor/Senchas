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
const ask = async (text) => {
  await by("textbox", "Votre message").fill(text);
  await click("Envoyer");
};
const stage = page.locator(".evolution");
try {
  await page.goto(
    new URL("../build/atelier/Sillage.html#recu-de-dur", import.meta.url)
      .href,
  );
  await combo("Interlocuteur", "Nélo");
  await click("Évolution");
  await combo("Moment du récit", "Jour 14 · Le quai vide");
  await expect(stage).toContainText("En attente");
  await expect(stage).not.toContainText("douanière");
  await combo("Moment du récit", "Jour 17 · Le mandat");
  await expect(stage).toContainText("En retard");
  await expect(stage).toContainText("douanière");
  await shot("evo-memory");
  await combo("Moment du récit", "Jour 30 · Une seconde livraison");
  await combo("Évolution des personnages", "Bac à sable");
  for (const [path, state, answer] of [
    ["Le détour", "Pardonnée", "confier la livraison"],
    ["Le marché", "Rompue", "Posez les clés"],
    ["Le double scellé", "Tenue", "deux scellés ensemble"],
  ]) {
    await combo("Parcours", path);
    await expect(stage).toContainText(state);
    await click("Relations");
    await expect(stage.locator("svg.evoChart")).toBeVisible();
    await shot("evo-" + state);
    await stage.locator(".evoPoint").last().click();
    await expect(stage.locator("blockquote")).toBeVisible();
    await click("Discuter");
    await ask("Vous acceptez cette livraison ?");
    await expect(page.locator(".history")).toContainText(answer);
    await click("Retour à l’essai");
  }
  const before = await json();
  await combo("Parcours", "Le détour");
  await combo("Évolution des personnages", "Auteur");
  await click("Discuter");
  await ask("Merci pour votre aide, Dagna !");
  await click("Retour à l’essai");
  const after = await json();
  expect(after.tracks[0].rows.length).toBeGreaterThan(
    before.tracks[0].rows.length,
  );
  expect(after.tracks.slice(1)).toEqual(before.tracks.slice(1));
  await stage.getByRole("button", { name: /^Bilan/ }).click();
  await stage
    .getByRole("button", { name: /^Retenir les effets mineurs/ })
    .click();
  await click("Mémoire");
  await expect(stage).toContainText("Soutien reçu");
  await combo("Nouvelle proposition", "Souvenir");
  await by("textbox", "Ce que je retiens").fill("La clef aux oiseaux");
  await click("Enregistrer la proposition");
  await stage
    .locator("article")
    .filter({ hasText: "La clef aux oiseaux" })
    .getByRole("button", { name: "Retenir", exact: true })
    .click();
  await click("Journal");
  await expect(by("textbox", "Brouillon du personnage")).toHaveValue(
    /clef aux oiseaux/,
  );
  await click("Profil");
  await combo("Sensibilités", "Conciliant");
  await by("checkbox", "Gratitude").check();
  await page.setViewportSize({ width: 320, height: 740 });
  for (const name of ["Relations", "Mémoire", "Profil"]) {
    await click(name);
    await expect
      .poll(() => stage.evaluate((el) => el.scrollWidth - el.clientWidth))
      .toBeLessThanOrEqual(1);
    await shot("evo-mobile-" + name);
  }
  await page.setViewportSize({ width: 1480, height: 940 });
  if (!(await by("combobox", "Évolution des personnages").isVisible()))
    await page.locator(".pov > summary").click();
  await combo("Évolution des personnages", "Autonome");
  await click("Préparer une rencontre");
  await by("textbox", "Sujet public").fill("Une livraison");
  await click("Ouvrir la séance");
  await click("Une réplique");
  await click("Bilan");
  await page.locator(".evoReview summary").first().click();
  await expect(stage).toBeVisible();
  await click("Mémoire");
  await shot("evo-review");
  const edited = await json();
  expect(edited.meetings[0].frame.policy).toBe("Autonome");
  expect(
    edited.tracks[0].rows.some(
      (r) => r.meeting === edited.meetings[0].id && r.status === "Retenu",
    ),
  ).toBeTruthy();
  await page.reload();
  expect(await json()).toEqual(edited);
  await click("Fiches");
  await click("Évolution");
  await expect(page.locator("dialog .evolution")).toBeVisible();
  expect(errors).toEqual([]);
  console.log(
    "Trois parcours de Dûr, dialogue, mémoire, profil, bilan, table autonome, 320 px et rechargement validés.",
  );
} catch (e) {
  console.error(errors);
  await shot("evo-error");
  throw e;
} finally {
  await browser.close();
}
