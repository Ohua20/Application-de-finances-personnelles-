import { headers } from "next/headers";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import { apiUser, badRequest, unauthorized } from "@/lib/api-server";
import { createNotification } from "@/lib/notifications";

export async function PUT(req: Request) {
  const user = await apiUser();
  if (!user) return unauthorized();

  const body = await req.json().catch(() => ({}));
  const current = String(body.current_password ?? "");
  const next = String(body.password ?? "");
  const confirm = String(body.password_confirmation ?? "");

  if (!current) return badRequest("Saisissez votre mot de passe actuel.");
  if (next.length < 8) return badRequest("Le nouveau mot de passe doit contenir au moins 8 caractères.");
  if (next === current) return badRequest("Le nouveau mot de passe doit être différent de l'actuel.");
  if (confirm !== next) return badRequest("La confirmation ne correspond pas au nouveau mot de passe.");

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
