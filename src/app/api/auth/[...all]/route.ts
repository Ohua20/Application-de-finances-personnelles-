import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { eq } from "drizzle-orm";
import { rateLimit } from "@/lib/security-rate-limit";
import { readLimitedJson } from "@/lib/limited-json";

const handlers = toNextJsHandler(auth);
const authPath = (request: Request) => new URL(request.url).pathname.replace(/^\/api\/auth\//, "");
export async function GET(request: Request) {
  const action = authPath(request);
  if (action !== "get-session") return Response.json({ message: "Route indisponible." }, { status: 404 });
  return handlers.GET(request);
}

export async function POST(request: Request) {
  const action = authPath(request);
  if (!["sign-in/email", "sign-up/email", "sign-out"].includes(action)) return Response.json({ message: "Route indisponible." }, { status: 404 });
  const path = new URL(request.url).pathname;
  if (path.endsWith("/sign-in/email") || path.endsWith("/sign-up/email")) {
    const body = await readLimitedJson(request.clone());
    if (!body || typeof body.email !== "string" || body.email.length > 255 ||
        typeof body.password !== "string" || body.password.length > 128) {
      return Response.json({ message: "Identifiants invalides." }, { status: 400 });
    }
    const signup = path.endsWith("/sign-up/email");
    const limited = await rateLimit(request, signup ? "web-signup" : "web-signin", body.email.trim(), signup ? 5 : 10, signup ? 3600 : 900);
    if (limited) return limited;
    return handlers.POST(request);
  }
  if (!new URL(request.url).pathname.endsWith("/sign-out")) return handlers.POST(request);

  // La session doit être lue avant que Better Auth ne la supprime.
  const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  const response = await handlers.POST(request);
  if (response.ok && session?.user.id) {
    try {
      await db.update(user).set({ lastLoggedOutAt: new Date() }).where(eq(user.id, session.user.id));
    } catch (error) {
      console.error("[auth] Impossible de journaliser la déconnexion", error);
    }
  }
  return response;
}
