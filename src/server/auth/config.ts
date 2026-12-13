import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { getDb } from "@/server/db/client";
import * as schema from "@/server/db/schema";

function makeAuth() {
  return betterAuth({
    database: drizzleAdapter(getDb(), { provider: "pg", schema, usePlural: true }),
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined),
    trustedOrigins: [
      ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
      ...(process.env.VERCEL_PROJECT_PRODUCTION_URL ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`] : []),
      ...(process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : []),
      ...(process.env.NODE_ENV !== "production" ? ["http://localhost:3000", "http://localhost:3100", "http://localhost:3200", "http://127.0.0.1:3200"] : []),
    ],
    emailAndPassword: {
      enabled: true,
      // Accounts are provisioned by supervisors/admins (and the synthetic seed), not self sign-up.
      disableSignUp: true,
      minPasswordLength: 8,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 14, // 14 days: field workers stay signed in across offline days
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: true, maxAge: 60 * 5 },
    },
    user: {
      additionalFields: {
        role: { type: "string", input: false, defaultValue: "worker" },
        preferredLang: { type: "string", input: false, defaultValue: "hi" },
        active: { type: "boolean", input: false, defaultValue: true },
      },
    },
    // AUTH_RATE_LIMIT=off is set only by the local Playwright server, which signs in many times a minute.
    rateLimit: { enabled: process.env.AUTH_RATE_LIMIT !== "off", window: 60, max: 30 },
    advanced: { useSecureCookies: process.env.NODE_ENV === "production" },
    plugins: [nextCookies()],
  });
}

type Auth = ReturnType<typeof makeAuth>;
const g = globalThis as typeof globalThis & { __bolsakhiAuth?: Auth };

export function getAuth(): Auth {
  if (!g.__bolsakhiAuth) g.__bolsakhiAuth = makeAuth();
  return g.__bolsakhiAuth;
}
