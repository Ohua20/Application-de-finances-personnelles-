import { headers } from "next/headers";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import { apiUser, badRequest, unauthorized } from "@/lib/api-server";
import { createNotification } from "@/lib/notifications";
import { isPasswordAllowed } from "@/lib/password-reset";
import { rateLimit } from "@/lib/security-rate-limit";
import { readLimitedJson } from "@/lib/limited-json";

export async function PUT(req: Request) {
  const user = await apiUser();
  if (!user) return unauthorized();

  const body = await readLimitedJson(req);
  const current = typeof body?.current_password === "string" ? body.current_password : "";
  const next = typeof body?.password === "string" ? body.password : "";
  const confirm = typeof body?.password_confirmation === "string" ? body.password_confirmation : "";

  if (!current || current.length > 128) return badRequest("Mot de passe actuel invalide.");
  if (!isPasswordAllowed(next)) return badRequest("Utilise 8 à 128 caractères avec une majuscule, une minuscule, un chiffre et un symbole.");
  if (next === current) return badRequest("Le nouveau mot de passe doit être différent de l'actuel.");
  if (confirm !== next) return badRequest("La confirmation ne correspond pas au nouveau mot de passe.");
  const limited = await rateLimit(req, "web-password-change", user.id, 8, 900);
  if (limited) return limited;

  try {
    await auth.api.changePassword({
      body: { currentPassword: current, newPassword: next, revokeOtherSessions: true },
      headers: await headers(),
    });
  } catch (e) {
    const message = e instanceof APIError ? e.body?.message : undefined;
    return Response.json({ message: message ?? "Mot de passe actuel incorrect." }, { status: 400 });
  }

  await createNotification({
    userId: user.id,
    type: "securite",
    title: "Mot de passe modifié",
    message: "Ton mot de passe a été modifié. Si ce n'est pas toi, contacte-nous.",
    link: "/dashboard/profile",
  }).catch(() => {});

  return Response.json({ ok: true });
}
