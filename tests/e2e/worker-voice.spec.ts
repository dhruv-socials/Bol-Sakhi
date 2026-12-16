import { expect, test, type Page } from "@playwright/test";
import { addDays, todayIST } from "../../src/lib/dates";
import { apiLogin, uiLogin } from "./helpers";

const EMAIL = "@demo.bolsakhi.in";

async function worker(page: Page, name: string, prefs: Record<string, boolean | string> = {}) {
  await apiLogin(page.request, name + EMAIL);
  const updated = await page.request.put("/api/me/preferences", {
    data: { uiLang: "en", responseLang: "en", quietMode: true, ...prefs },
  });
  expect(updated.ok()).toBe(true);
}

async function say(page: Page, text: string) {
  const entry = page.getByRole("textbox", { name: "Your words" });
  if (!(await entry.isVisible())) await page.getByRole("button", { name: "Type instead" }).first().click();
  await entry.fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}

async function bootstrap(page: Page) {
  const response = await page.request.get("/api/worker/bootstrap");
  expect(response.ok()).toBe(true);
  return (await response.json()).data;
}

test("worker corrects an inconsistent meal count and explicitly confirms a daily record", async ({ page }) => {
  await uiLogin(page, "asha" + EMAIL);
  await expect(page).toHaveURL(/\/w\/?$/);
  await worker(page, "asha");
  await page.goto("/w/talk");
  const date = addDays(todayIST(), -14);
  await say(page, `Attendance 28, hot meals 32 and 20 ration packets on ${date}`);
  await expect(page.getByText(/28.*32|32.*28/).first()).toBeVisible();
  await say(page, "Sorry, 26");
  await expect(page.getByRole("heading", { name: "Daily record", exact: true }).last()).toBeVisible();
  await say(page, "yes but");
  await expect(page.getByRole("button", { name: "Confirm", exact: true })).toBeVisible();
  expect((await bootstrap(page)).dailyRecords.some((entry: { recordDate: string }) => entry.recordDate === date)).toBe(false);
  const save = page.waitForResponse((response) => response.url().endsWith("/api/ops") && response.ok());
  await say(page, "yes");
  await save;
  await expect.poll(async () => (await bootstrap(page)).dailyRecords.find((entry: { recordDate: string }) => entry.recordDate === date)).toMatchObject({ attendance: 28, hotMeals: 26 });
});

test("worker resolves a code-mixed visit with two beneficiaries sharing a name", async ({ page }, info) => {
  await worker(page, "sunita");
  await page.goto("/w/talk");
  await say(page, "Priya ke ghar gayi, vajan 10.5 kilo, bukhar nahi hai");
  await expect(page.getByRole("button", { name: /Priya R/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath("voice-disambiguation.png"), fullPage: true });
  await page.getByRole("button", { name: /Priya R/ }).click();
  await expect(page.getByRole("button", { name: "Confirm", exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath("voice-confirmation.png"), fullPage: true });
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect.poll(async () => (await bootstrap(page)).visits.find((visit: { beneficiaryId: string; weightKg: number }) => visit.beneficiaryId === "ben_priya_r" && Number(visit.weightKg) === 10.5)).toBeTruthy();
});

test("cloud speech failures keep typed input, deterministic interpretation, and visual read-back available", async ({ page, browser }, info) => {
  const supervisor = await browser.newContext({ baseURL: info.project.use.baseURL });
  await apiLogin(supervisor.request, "meena" + EMAIL);
  const flags = await supervisor.request.put("/api/diagnostics/sim", { data: {
    userId: "usr_asha", flags: { sttPrimaryTimeout: true, sttAllFail: true, llmFail: true, ttsFail: true },
  } });
  expect(flags.ok()).toBe(true);
  try {
    await worker(page, "asha", { quietMode: false, handsFree: true });
    await page.addInitScript(() => {
      Object.defineProperty(window, "SpeechRecognition", { value: undefined });
      Object.defineProperty(window, "webkitSpeechRecognition", { value: undefined });
      Object.defineProperty(window, "speechSynthesis", { value: undefined });
      const NativeRecorder = window.MediaRecorder;
      window.MediaRecorder = class extends NativeRecorder {
        constructor(...args: ConstructorParameters<typeof MediaRecorder>) {
          super(...args);
          this.addEventListener("dataavailable", (event) => {
            if (event.data.size) document.documentElement.dataset.testMicReady = "true";
          });
        }
      };
    });
    await page.goto("/w/talk");
    const transcribe = page.waitForResponse((response) => response.url().endsWith("/api/voice/transcribe"));
    await page.getByRole("button", { name: "Tap to speak" }).click();
    await expect(page.getByText("Listening…", { exact: true })).toBeVisible();
    await page.waitForFunction(() => document.documentElement.dataset.testMicReady === "true");
    await page.getByRole("button", { name: /stop/i }).first().click();
    expect((await transcribe).ok()).toBe(false);
    await expect(page.getByText(/Sakhi could not make out your words/)).toBeVisible();

    const interpretation = page.waitForResponse((response) => response.url().endsWith("/api/voice/interpret"));
    const date = addDays(todayIST(), -15);
    await say(page, `Attendance 17, hot meals 16 and 12 ration packets on ${date}. Reference 777.`);
    expect((await (await interpretation).json()).used).toBe(false);
    await expect(page.getByText("Audio is unavailable. Read Sakhi’s reply here.")).toBeVisible();
    await page.getByRole("button", { name: "Confirm", exact: true }).click();
    await expect.poll(async () => (await bootstrap(page)).dailyRecords.some((entry: { recordDate: string }) => entry.recordDate === date)).toBe(true);
  } finally {
    await supervisor.request.put("/api/diagnostics/sim", { data: {
      userId: "usr_asha", flags: { sttPrimaryTimeout: false, sttAllFail: false, llmFail: false, ttsFail: false },
    } });
    await supervisor.close();
  }
});

test("offline worker shell saves locally and delivers once after reconnecting", async ({ page, context }, info) => {
  await worker(page, "asha");
  await page.goto("/w/talk");
  await expect(page.getByRole("heading", { name: "Talk to Sakhi", exact: true })).toBeVisible();
  if (process.env.E2E_DEV !== "1") {
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker?.controller)), { timeout: 20_000 }).toBe(true);
  }
  await context.setOffline(true);
  try {
    if (process.env.E2E_DEV !== "1") await page.reload();
    await expect(page.getByText("Offline", { exact: true }).first()).toBeVisible();
    const date = addDays(todayIST(), -16);
    await say(page, `Attendance 20, hot meals 18 and 15 ration packets on ${date}`);
    await page.getByRole("button", { name: "Confirm", exact: true }).click();
    await expect(page.getByText(/^Saved on this phone\./).first()).toBeVisible();
    await page.screenshot({ path: info.outputPath("voice-offline.png"), fullPage: true });
    await context.setOffline(false);
    const matches = async () => (await bootstrap(page)).dailyRecords.filter((entry: { recordDate: string }) => entry.recordDate === date);
    await expect.poll(async () => (await matches()).length).toBe(1);
    await page.reload();
    await expect.poll(async () => (await matches()).length).toBe(1);
  } finally {
    await context.setOffline(false);
  }
});

test("unavailable optional memory leaves core work accessible", async ({ page }) => {
  await worker(page, "asha", { memoryOptIn: true });
  await page.goto("/w");
  await expect(page.getByText("Asha Verma", { exact: false }).first()).toBeVisible();
  await page.goto("/w/talk");
  await say(page, "Register new beneficiary, name is Neha, she is pregnant, 24 years old, husband Ramesh");
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect.poll(async () => (await bootstrap(page)).beneficiaries.some((entry: { name: string }) => entry.name === "Neha")).toBe(true);
  await worker(page, "asha", { memoryOptIn: false });
});
