import { ZodError } from "zod";
import { unstable_rethrow } from "next/navigation";

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message?: string,
    public details?: unknown,
  ) {
    super(message ?? code);
  }
}

export const unauthorized = () => new HttpError(401, "unauthenticated", "Sign in to continue");
export const forbidden = (msg = "You do not have access to this") => new HttpError(403, "forbidden", msg);
export const notFound = (what = "Resource") => new HttpError(404, "not_found", `${what} not found`);
export const badRequest = (msg: string, details?: unknown) => new HttpError(400, "bad_request", msg, details);
export const conflict = (msg: string, details?: unknown) => new HttpError(409, "conflict", msg, details);

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch (e) {
    if (e instanceof SyntaxError) throw badRequest("The request body is not valid JSON");
    throw e;
  }
}

/** Wrap a route handler. It turns HttpError and ZodError into JSON responses and never exposes internal details. */
export function route<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      unstable_rethrow(e);
      if (e instanceof HttpError) {
        return Response.json({ ok: false, error: e.code, message: e.message, details: e.details }, { status: e.status });
      }
      if (e instanceof ZodError) {
        return Response.json(
          { ok: false, error: "validation", message: "Some fields are missing or invalid", details: e.issues.map((i) => ({ path: i.path, message: i.message })) },
          { status: 400 },
        );
      }
      console.error("[api] unhandled", e instanceof Error ? e.name : typeof e);
      return Response.json({ ok: false, error: "internal", message: "Something went wrong on the server. Try again." }, { status: 500 });
    }
  };
}
