import { chromium, expect } from "@playwright/test";
import { copyFile, readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { URL, pathToFileURL } from "node:url";
import process from "node:process";
import console from "node:console";

const previous = process.env.SILLAGE_PREVIOUS;
const current = new URL("../build/atelier/Sillage.html", import.meta.url);
const dir = await mkdtemp(join(tmpdir(), "sillage-reprise-"));
const file = join(dir, "Sillage.html");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const page = await browser.newPage({ viewport: { width: 1480, height: 940 } });
page.setDefaultTimeout(5000);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.route(/^https?:/, (route) => {
  errors.push(route.request().url());
  return route.abort();
});
const by = (role, name) => page.getByRole(role, { name, exact: true });
const click = (name) => by("button", name).click();
const fill = (name, v) => by("textbox", name).fill(v);
const combo = (name, label) => by("combobox", name).selectOption({ label });
const saved = () => expect(page.locator(".status")).toContainText("Enregistré");
const shot = async (label) => {
  if (process.env.SHOTS)
    await page.screenshot({ path: join(process.env.SHOTS, label + ".png") });
};
async function json(button = "Exporter le projet JSON") {
  const pending = page.waitForEvent("download");
  await click(button);
  return JSON.parse(await readFile(await (await pending).path(), "utf8"));
}
async function size(width, height) {
  await page.setViewportSize({ width, height });
  await expect
    .poll(() => page.locator("html").evaluate((el) => el.scrollWidth))
    .toBeLessThanOrEqual(width);
}
try {
  await copyFile(previous || current, file);
  await page.goto(pathToFileURL(file).href);
  await click("Fiches");
  await fill("Titre de la fiche", "Le secrétaire de nuit");
  await click("Table ronde");
  await click("Essayer La huitième caisse");
  await click("Commencer");
  await click("Une réplique");
  await expect(page.locator(".roomLine").first()).toBeVisible();
  await saved();
  const old = await json();
  expect(previous ? [4, 5, 6, 7, 8, 9, 10, 11, 12, 13] : [14]).toContain(
    old.format,
  );
  expect(old.meetings[0].events.length).toBeGreaterThan(0);
  await copyFile(current, file);
  await page.reload();
  const migrated = await json();
  expect(migrated.format).toBe(14);
  expect(migrated).toMatchObject({ ...old, format: 14 });
  expect(migrated.cards[0].name).toBe("Le secrétaire de nuit");
  await click("Fiches");
  await click("Contexte");
  await fill("Histoire publique", "Le port est fermé le dimanche.");
  await saved();
  await page.reload();
  await click("Fiches");
  await click("Contexte");
  await expect(by("textbox", "Histoire publique")).toHaveValue(
    "Le port est fermé le dimanche.",
  );
  if (previous) {
    await page.locator("button.project").click();
    expect(await json("Exporter l’original · format " + old.format)).toEqual(
      old,
    );
    await page.keyboard.press("Escape");
    console.log(
      "Reprise → 0.14 au même emplacement, projet et séance conservés, export original identique.",
    );
  }
  await click("Essai libre");
  await click("Nouveau personnage");
  await fill("Nom du personnage", "Ambre");
  await combo("Inspiration pour la jeunesse", "Aîné des rues");
  await click("Ajouter ce souvenir");
  await by("checkbox", "Partager · Jeunesse").check();
  await click("Liens");
  await by("slider", "Respect").press("End");
  await fill("Histoire de leur relation", "A grandi sur le même quai.");
  await click("Contexte");
  await page
    .getByText("Créer un groupe ou une autre fiche", { exact: true })
    .click();
  await fill("Type de groupe", "Clunk");
  await fill("Nom de la fiche", "Le Guet");
  await click("Créer la fiche");
  await expect(by("radio", "Clunk")).toBeChecked();
  await combo("Ajouter un membre", "Ambre");
  await fill("Histoire interne", "Les sentinelles arrivent à minuit.");
  await expect(page.locator(".pov")).toContainText(
    "Les sentinelles arrivent à minuit.",
  );
  await click("Chronologie");
  await click("Ajouter un événement");
  await fill("Événement", "Levée du jour");
  await combo("Ajouter un témoin", "Ambre");
  await fill("Sa version des faits", "J’ai vu la brume se lever.");
  await click("Sources");
  await click("Ajouter une source");
  await fill("Titre du document", "Livre de bord");
  await fill("Extraits du document", "Premier feuillet.");
  await by("checkbox", "Ambre").check();
  await saved();
  const changed = await json();
  expect(changed.feelings.at(-1).values.Respect).toBe(5);
  expect(changed.cards.find((x) => x.name === "Ambre").story.youth).toContain(
    "sœur",
  );
  expect(changed.timeline.at(-1).witnesses[0].text).toContain("brume");
  expect(changed.sources[0].readers).toHaveLength(1);
  await page.reload();
  expect(await json()).toEqual(changed);
  await click("Essai libre");
  await click("Essayer Le reçu de Dûr");
  await saved();
  await combo("Moment du récit", "Jour 4 · Le déchargement");
  const knowledge = page.locator(".pov");
  await expect(knowledge).toContainText("J’ai signé pour sept");
  await expect(knowledge).not.toContainText("Nélo a déclaré huit");
  await shot("essai");
  await combo("Moment du récit", "Jour 7 · Le manifeste");
  await expect(knowledge).toContainText("Nélo a déclaré huit");
  await click("Chronologie");
  await click("Lecteur");
  await expect(page.locator(".storyStack")).toContainText(
    "Nélo découvre le reçu",
  );
  await click("Auteur");
  await shot("chronique");
  await size(320, 740);
  await click("Sources");
  await click("Chronologie");
  await shot("essai-mobile");
  await size(1480, 940);
  await click("Portrait");
  await click("Discuter");
  await fill("Votre message", "Qu’indique le manifeste ?");
  await click("Envoyer");
  await expect(page.locator(".history")).toContainText("Nélo a déclaré huit");
  await click("Retour à l’essai");
  await combo("Liberté du récit", "Documentaire");
  await combo("Interlocuteur", "Nélo");
  await click("Discuter");
  await click("Que sais-tu ?");
  await expect(page.locator(".history")).toContainText(
    "Registre du quai, p. 12",
  );
  await click("Retour à l’essai");
  await click("Préparer une rencontre");
  await fill("Sujet public", "Le reçu du dispensaire");
  await click("Ouvrir la séance");
  await click("Une réplique");
  await expect(page.locator(".roomLog")).toContainText("Sept caisses reçues");
  await saved();
  const trial = await json();
  expect(trial.meetings[0].frame).toMatchObject({
    at: 7,
    freedom: "Documentaire",
  });
  await page.reload();
  expect(await json()).toEqual(trial);
  await page.locator("button.project").click();
  await click(changed.title);
  await saved();
  expect(await json()).toEqual(changed);
  // Le lien direct crée une copie une seule fois, même après rechargement.
  await page.goto("about:blank");
  await page.goto(pathToFileURL(file).href + "#recu-de-dur");
  await expect(page.locator("nav [aria-current]")).toHaveText("Essai libre");
  await expect(page.locator(".project")).toContainText("Le reçu de Dûr");
  await expect(by("textbox", "Nom du personnage")).toHaveValue("Dagna");
  await fill("Nom du personnage", "Dagna de nuit");
  await saved();
  const direct = await json();
  await page.reload();
  expect(await json()).toEqual(direct);
  await page.locator("button.project").click();
  await click(changed.title);
  await saved();
  expect(await json()).toEqual(changed);

  if (previous && [7, 8, 9, 10].includes(old.format)) {
    const isolated = await browser.newContext();
    const before = await isolated.newPage();
    before.setDefaultTimeout(6000);
    const demo = join(dir, "Dur.html");
    const button = (name) => before.getByRole("button", { name, exact: true });
    const backup = async (name = "Exporter le projet JSON") => {
      await expect(before.locator(".status")).toContainText("Enregistré");
      const request = before.waitForEvent("download");
      await button(name).click();
      return JSON.parse(await readFile(await (await request).path(), "utf8"));
    };
    await copyFile(previous, demo);
    await before.goto(pathToFileURL(demo).href + "#jours-incertains");
    await button("Simuler jusqu’au jour 30").click();
    await expect(before.locator(".wDecision")).toContainText(
      "Décision majeure",
    );
    const initial = await backup();
    expect(initial.worlds[0].pending).toBeDefined();
    await copyFile(current, demo);
    await before.reload();
    await button("Vie du monde").click();
    const upgraded = await backup();
    expect(upgraded).toMatchObject({ ...initial, format: 14 });
    expect(upgraded.worlds[0].society.houses).toEqual([]);
    await button("Autoriser").click();
    await expect(before.locator(".status")).toContainText("Enregistré");
    await before.locator("button.project").click();
    expect(await backup("Exporter l’original · format " + old.format)).toEqual(
      initial,
    );
    await before.keyboard.press("Escape");
    await before.locator(".wModes button").nth(2).click();
    await button("Simuler jusqu’au jour 30").click();
    await expect(before.locator(".wControl")).toContainText("Terminé", {
      timeout: 12000,
    });
    const after = await backup();
    await before.reload();
    expect(await backup()).toEqual(after);
    await isolated.close();
    console.log(
      "Les jours incertains repris pendant une décision, original identique et simulation terminée après migration.",
    );
  }
  if (previous && [5, 6].includes(old.format)) {
    const isolated = await browser.newContext();
    const oldPage = await isolated.newPage();
    oldPage.setDefaultTimeout(5000);
    const demo = join(dir, "Dur.html");
    await copyFile(previous, demo);
    await oldPage.goto(pathToFileURL(demo).href + "#recu-de-dur");
    const button = (name) => oldPage.getByRole("button", { name, exact: true });
    await button("Contexte").click();
    const story = oldPage.getByRole("textbox", {
      name: "Histoire publique",
      exact: true,
    });
    await story.fill("Le médecin connaît les quais.");
    await expect(oldPage.locator(".status")).toContainText("Enregistré");
    await copyFile(current, demo);
    await oldPage.reload();
    await button("Essai libre").click();
    await button("Contexte").click();
    await expect(story).toHaveValue("Le médecin connaît les quais.");
    if (old.format === 6) await button("Vie du monde").click();
    const extend = button(
      old.format === 6
        ? "Ajouter Les jours incertains"
        : "Ajouter la suite du reçu de Dûr",
    );
    await extend.click();
    await expect(extend).toHaveCount(0);
    await expect(oldPage.locator(".status")).toContainText("Enregistré");
    await oldPage.reload();
    await button("Essai libre").click();
    await expect(
      oldPage
        .getByRole("combobox", { name: "Parcours", exact: true })
        .locator("option"),
    ).toHaveCount(old.format === 6 ? 4 : 3);
    await button("Contexte").click();
    await expect(story).toHaveValue("Le médecin connaît les quais.");
    await isolated.close();
    console.log(
      "Copie du reçu de Dûr enrichie une seule fois après reprise, texte d’auteur intact.",
    );
  }
  expect(errors).toEqual([]);
  console.log(
    "Portrait, lien, chronologie, discussion, table documentaire, 320 px et retour au projet validés.",
  );
} catch (e) {
  console.error(errors);
  await shot("story-failure");
  throw e;
} finally {
  await browser.close();
  await rm(dir, { recursive: true, force: true });
}
