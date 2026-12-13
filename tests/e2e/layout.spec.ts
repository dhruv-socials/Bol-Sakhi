import { expect, test } from "@playwright/test";
import { apiLogin } from "./helpers";
import { t, type Lang } from "../../src/lib/i18n";

const languages: { account: string; lang: Lang; width: number }[] = [
  { account: "asha", lang: "en", width: 360 },
  { account: "sunita", lang: "hi", width: 320 },
  { account: "kavitha", lang: "ta", width: 390 },
  { account: "lakshmi", lang: "te", width: 412 },
];

for (const { account, lang, width } of languages) {
  test(`worker navigation fits in ${lang} on the ${width}px mobile and desktop layouts`, async ({ page }, info) => {
    if (info.project.name === "mobile") await page.setViewportSize({ width, height: 800 });
    await apiLogin(page.request, `${account}@demo.bolsakhi.in`);
    const settings = await page.request.put("/api/me/preferences", { data: { uiLang: lang, responseLang: lang, quietMode: true } });
    expect(settings.ok()).toBe(true);
    await page.goto("/w");
    await expect(page.getByRole("link", { name: t(lang, "nav.tasks"), exact: true }).first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath(`worker-${lang}.png`), fullPage: true });
    await page.goto("/w/talk");
    await expect(page.getByRole("button", { name: t(lang, "voice.typeInstead"), exact: true })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test("supervisor dashboard fits desktop and mobile", async ({ page }, info) => {
  if (info.project.name === "mobile") await page.setViewportSize({ width: 360, height: 800 });
  await apiLogin(page.request, "meena@demo.bolsakhi.in");
  await page.goto("/s");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("supervisor.png"), fullPage: true });
});
