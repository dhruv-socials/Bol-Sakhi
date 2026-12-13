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

export const unauthorized = () => new HttpError(401, "unauthenticated", "Sign in required");
export const forbidden = (msg = "Not allowed") => new HttpError(403, "forbidden", msg);
export const notFound = (what = "Resource") => new HttpError(404, "not_found", `${what} not found`);
export const badRequest = (msg: string, details?: unknown) => new HttpError(400, "bad_request", msg, details);
export const conflict = (msg: string, details?: unknown) => new HttpError(409, "conflict", msg, details);

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch (e) {
    if (e instanceof SyntaxError) throw badRequest("Invalid JSON body");
    throw e;
  }
}

/** Wrap a route handler: maps HttpError/ZodError to JSON; never leaks internals. */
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
          { ok: false, error: "validation", message: "Invalid request", details: e.issues.map((i) => ({ path: i.path, message: i.message })) },
          { status: 400 },
        );
      }
      console.error("[api] unhandled", e instanceof Error ? e.name : typeof e);
      return Response.json({ ok: false, error: "internal", message: "Something went wrong" }, { status: 500 });
    }
  };
}
