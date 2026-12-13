import { expect, test } from "@playwright/test";
import { uiLogin } from "./helpers";

test("supervisor assignment, worker visit, follow-up and corrected version share one record", async ({ browser, page: supervisor }, info) => {
  test.skip(info.project.name !== "desktop", "The multi-session journey runs in the desktop project.");
  await uiLogin(supervisor, "meena@demo.bolsakhi.in");
  await expect(supervisor).toHaveURL(/\/s\/?$/);
  const workerContext = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: { width: 360, height: 800 } });
  let restorePreferences: Record<string, string | boolean> | undefined;
  try {
    const worker = await workerContext.newPage();
    await uiLogin(worker, "sunita@demo.bolsakhi.in");
    await expect(worker).toHaveURL(/\/w\/?$/);
    const prior = (await (await worker.request.get("/api/worker/bootstrap")).json()).data;
    restorePreferences = { uiLang: prior.me.lang, responseLang: prior.prefs?.responseLang ?? prior.me.lang, quietMode: prior.prefs?.quietMode ?? false };
    expect((await worker.request.put("/api/me/preferences", { data: { uiLang: "en", responseLang: "en", quietMode: true } })).ok()).toBe(true);

    await supervisor.goto("/s/tasks");
    await supervisor.getByRole("button", { name: "Create task" }).click();
    const createTask = supervisor.getByRole("dialog", { name: "Create task" });
    await createTask.getByLabel("Centre", { exact: true }).selectOption("ctr_rampur");
    await createTask.getByLabel("Beneficiary", { exact: true }).selectOption("ben_priya_r");
    await createTask.getByLabel("Assigned worker", { exact: true }).selectOption("usr_sunita");
    const instructions = `Record the weight and check the previous reading. Demo ${Date.now()}.`;
    await createTask.getByLabel("Instructions", { exact: true }).fill(instructions);
    await createTask.screenshot({ path: info.outputPath("supervisor-assignment.png") });
    const created = supervisor.waitForResponse((response) => response.url().endsWith("/api/sup/tasks") && response.request().method() === "POST");
    await createTask.getByRole("button", { name: "Assign task" }).click();
    expect((await created).ok()).toBe(true);
    await expect(supervisor.getByText("Task created", { exact: true })).toBeVisible();

    const openTasks = await worker.request.get("/api/worker/bootstrap");
    expect(openTasks.ok()).toBe(true);
    const task = (await openTasks.json()).data.tasks.find((item: { instructions: string }) => item.instructions === instructions);
    expect(task).toBeTruthy();
    await worker.goto(`/w/tasks/${task.id}`);
    await expect(worker.getByText(instructions, { exact: true })).toBeVisible();
    await worker.getByRole("button", { name: "Start", exact: true }).click();
    await expect(worker).toHaveURL(/\/w\/talk/);
    await worker.getByRole("button", { name: "Type instead", exact: true }).first().click();
    await worker.getByRole("textbox", { name: "Your words" }).fill("Weight 10.6 kilos. She has a cough.");
    await worker.getByRole("button", { name: "Send", exact: true }).click();
    await expect(worker.getByText(/10\.6/).first()).toBeVisible();
    const saving = worker.waitForResponse((response) => response.url().endsWith("/api/ops") && response.request().method() === "POST");
    await worker.getByRole("button", { name: "Confirm", exact: true }).click();
    const result = (await (await saving).json()).results[0];
    expect(result.status).toBe("applied");

    await supervisor.reload();
    const completed = supervisor.getByRole("listitem").filter({ hasText: instructions });
    await completed.getByRole("link", { name: "Open completed record" }).click();
    await expect(supervisor.getByText(/10\.6/).first()).toBeVisible();
    await supervisor.screenshot({ path: info.outputPath("supervisor-record.png"), fullPage: true });
    const reviewing = supervisor.waitForResponse((response) => response.url().endsWith("/api/sup/reviews") && response.request().method() === "POST");
    await supervisor.getByRole("button", { name: /mark.*reviewed/i }).click();
    expect((await reviewing).ok()).toBe(true);
    await supervisor.getByRole("button", { name: "Assign follow-up" }).click();
    const followUp = supervisor.getByRole("dialog", { name: "Assign follow-up" });
    const followingUp = supervisor.waitForResponse((response) => response.url().endsWith("/api/sup/reviews") && response.request().method() === "POST");
    await followUp.getByRole("button", { name: "Assign follow-up" }).click();
    const reviewed = await (await followingUp).json();
    const followUpTaskId = (reviewed.data ?? reviewed).followUpTaskId;
    expect(followUpTaskId).toBeTruthy();
    await expect(supervisor.getByText("Follow-up task assigned", { exact: true })).toBeVisible();

    const refreshed = await worker.request.get("/api/worker/bootstrap");
    const tasks = (await refreshed.json()).data.tasks;
    const completedTask = tasks.find((item: { id: string }) => item.id === task.id);
    expect(completedTask.completedRecordId).toBe(result.entityId);
    expect(["completed", "reviewed"]).toContain(completedTask.status);
    expect(tasks.find((item: { id: string }) => item.id === followUpTaskId)).toMatchObject({ type: "follow_up", beneficiaryId: "ben_priya_r" });

    await worker.goto(`/w/records/home_visit/${result.entityId}`);
    await worker.getByRole("button", { name: /correct record|correct entry|make a correction/i }).click();
    await worker.getByLabel(/weight/i).fill("10.8");
    await worker.getByLabel(/reason/i).fill("The final scale reading was 10.8 kg.");
    await worker.getByRole("button", { name: "Confirm", exact: true }).click();
    await worker.getByRole("button", { name: "Save record", exact: true }).click();
    await expect(worker.getByText(/version 2/i).first()).toBeVisible();
    await supervisor.reload();
    await expect(supervisor.getByText(/changed after review/i).first()).toBeVisible();
    await expect(supervisor.getByText(/10\.8/).first()).toBeVisible();
    const versions = await supervisor.request.get(`/api/records/home_visit/${result.entityId}`);
    expect((await versions.json()).data.versions.map((version: { version: number }) => version.version)).toEqual([2, 1]);
  } finally {
    if (restorePreferences) await workerContext.request.put("/api/me/preferences", { data: restorePreferences }).catch(() => undefined);
    await workerContext.close();
  }
});
