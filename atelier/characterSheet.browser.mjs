import { chromium, expect } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { URL } from "node:url";
import process from "node:process";
import console from "node:console";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const page = await browser.newPage({ viewport: { width: 1366, height: 850 } });
page.setDefaultTimeout(5000);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.route(/^https?:/, (r) => {
  errors.push(r.request().url());
  return r.abort();
});
const by = (role, name) => page.getByRole(role, { name, exact: true });
const click = (name) => by("button", name).click();
const dialog = page.getByRole("dialog");
const shot = async (label) => {
  if (process.env.SHOTS)
    await page.screenshot({ path: join(process.env.SHOTS, label + ".png") });
};
const preview = by("textbox", "Aperçu de la fiche LLM");
async function download(label) {
  const job = page.waitForEvent("download");
  await click(label);
  const file = await job;
  return {
    name: file.suggestedFilename(),
    text: await readFile(await file.path(), "utf8"),
  };
}
const project = async () =>
  JSON.parse((await download("Exporter le projet JSON")).text);
try {
  await page.goto(
    new URL("../build/atelier/Sillage.html#recu-de-dur", import.meta.url)
      .href,
  );
  await expect(page.locator(".status")).toContainText("Enregistré");
  const old = await project();
  await click("Fiches");
  const trigger = by("button", "Fiche LLM");
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toContainText("Dagna");
  const time = dialog.getByRole("spinbutton");
  await time.fill("4");
  await time.press("Enter");
  await expect(preview).toHaveValue(/sept caisses/);
  await expect(preview).not.toHaveValue(/huit caisses/);
  await shot("llm-day4");
  const early = await download("Télécharger .md");
  expect(early.name).toMatch(/Dagna.*4\.md$/);
  expect(early.text).toBe(await preview.inputValue());
  await time.fill("7");
  await time.press("Enter");
  await expect(preview).toHaveValue(/huit caisses/);
  const late = await download("Télécharger .md");
  await click("Copier");
  await expect(dialog.getByRole("status")).toHaveText(/copiée|sélectionné/);
  await by("checkbox", "Biographie").uncheck();
  await by("combobox", "Format").selectOption("json");
  const data = await download("Télécharger .json");
  expect(data.text).toBe(await preview.inputValue());
  expect(JSON.parse(data.text).rubriques.Biographie).toBeUndefined();
  expect(data.text).not.toContain("réserve de deux jours");
  if (process.env.SHOTS)
    for (const d of [early, late, data])
      await writeFile(join(process.env.SHOTS, d.name), d.text);
  for (const width of [320, 740, 1366]) {
    await page.setViewportSize({ width, height: 790 });
    await expect
      .poll(() => dialog.evaluate((el) => el.scrollWidth - el.clientWidth))
      .toBeLessThan(2);
    if (width === 320) await shot("llm-320");
  }
  await page.addStyleTag({ content: ":root{font-size:200%}" });
  expect(
    await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThan(2);
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await page.reload();
  await click("Essai libre");
  await by("combobox", "Moment du récit").selectOption({
    label: "Jour 4 · Le déchargement",
  });
  await click("Fiche LLM");
  await expect(time).toHaveValue("4");
  await expect(preview).not.toHaveValue(/huit caisses/);
  await click("Fermer");
  await click("Agents");
  const controls = page.locator(".contextToggle");
  if ((await controls.getAttribute("aria-expanded")) === "false")
    await controls.click();
  await page
    .locator(".storyFrame > summary")
    .filter({ hasText: "Cadre du récit" })
    .click();
  await by("combobox", "Moment du récit").selectOption({
    label: "Jour 7 · Le manifeste",
  });
  await click("Fiche LLM");
  await expect(time).toHaveValue("7");
  await expect(preview).toHaveValue(/huit caisses/);
  await click("Fermer");
  expect(await project()).toEqual(old);
  expect(errors).toEqual([]);
  console.log(
    "Exports Markdown et JSON, aperçu, copie, dates, clavier, 320 px et projet intact.",
  );
} catch (e) {
  await shot("llm-error");
  console.log(errors);
  throw e;
} finally {
  await browser.close();
}
