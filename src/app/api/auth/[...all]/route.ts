import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { and, eq } from "drizzle-orm";
import { rateLimit } from "@/lib/security-rate-limit";
import { readLimitedJson } from "@/lib/limited-json";
import { clearVerificationCookie, matchesVerificationCookie, verificationCookie } from "@/lib/email-verification-binding";

const handlers = toNextJsHandler(auth);
const authPath = (request: Request) => new URL(request.url).pathname.replace(/^\/api\/auth\//, "");
function withCookie(response: Response, cookie: string) {
  const headers = new Headers(response.headers);
  headers.append("Set-Cookie", cookie);
  headers.set("Cache-Control", "no-store");
  headers.set("Referrer-Policy", "no-referrer");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
export async function GET(request: Request) {
  const action = authPath(request);
  if (action === "verify-email") {
    if (!matchesVerificationCookie(request)) {
      return new Response("Ouvre ce lien dans le navigateur utilisé pour créer ton compte ou te connecter.", {
        status: 403, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
      });
    }
    return withCookie(await handlers.GET(request), clearVerificationCookie());
  }
  if (action !== "get-session") return Response.json({ message: "Route indisponible." }, { status: 404 });
  const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  if (session && !session.user.emailVerified) return Response.json(null, { headers: { "Cache-Control": "no-store" } });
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
    const response = await handlers.POST(request);
    const error = !signup && response.status === 403 ? await response.clone().json().catch(() => null) : null;
    if (signup && response.ok) {
      // Better Auth renvoie aussi un utilisateur synthétique pour une adresse déjà inscrite.
      const result = await response.clone().json().catch(() => null);
      if (typeof result?.user?.id === "string") {
        const [created] = await db.select({ id: user.id }).from(user)
          .where(and(eq(user.id, result.user.id), eq(user.email, body.email.trim().toLowerCase()))).limit(1);
        if (created) return withCookie(response, verificationCookie(body.email.trim().toLowerCase()));
      }
    }
    if (error?.code === "EMAIL_NOT_VERIFIED") {
      return withCookie(response, verificationCookie(body.email.trim().toLowerCase()));
    }
    return response;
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
