import type { APIRequestContext, Page } from "@playwright/test";
export const PASSWORD = "sakhi-demo-2026";

export async function apiLogin(request: APIRequestContext, email: string) {
  const base = process.env.E2E_BASE_URL ?? `http://localhost:${process.env.E2E_PORT ?? 3300}`;
  const r = await request.post("/api/auth/sign-in/email", { data: { email, password: PASSWORD }, headers: { origin: base } });
  if (!r.ok()) throw new Error(`login failed ${r.status()} ${await r.text()}`);
}

export async function uiLogin(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
}
