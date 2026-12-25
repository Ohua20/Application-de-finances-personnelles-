import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import { eq, sql } from "drizzle-orm";
import * as authSchema from "@/db/auth-schema";
import { createNotification } from "@/lib/notifications";

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema: authSchema }),
  emailAndPassword: {
    enabled: true,
    autoSignIn: false,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    sendResetPassword: async ({ user, url }) => {
      // TODO: brancher un fournisseur d'email (Resend, SMTP…) pour envoyer `url` à user.email.
      console.log(`[auth] Lien de réinitialisation pour ${user.email} : ${url}`);
    },
  },
  user: {
    additionalFields: {
      firstName: { type: "string", required: true, input: true },
      lastName: { type: "string", required: true, input: true },
      username: { type: "string", required: true, input: true, unique: true },
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (createdUser) => {
          await createNotification({
            userId: createdUser.id,
            type: "bienvenue",
            title: "Bienvenue sur AniBudget !",
            message: "Commence par créer ton budget pour suivre tes dépenses sereinement.",
            link: "/dashboard/budget",
          }).catch((e) => console.error("[notifications] bienvenue:", e));
        },
      },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (context) => {
      if (context.path === "/sign-in/email") {
        const email = String(context.body.email ?? "").trim().toLowerCase();
        const [account] = await db.select({ isActive: authSchema.user.isActive }).from(authSchema.user).where(eq(authSchema.user.email, email)).limit(1);
        if (account && !account.isActive) {
          throw new APIError("FORBIDDEN", { message: "Ce compte est désactivé. Contactez l’assistance pour le réactiver." });
        }
        return;
      }
      if (context.path !== "/sign-up/email") return;
      const email = String(context.body.email ?? "").trim().toLowerCase();
      const password = String(context.body.password ?? "");
      const username = String(context.body.username ?? "").trim();
      const domain = email.split("@")[1];
      const [existingUsername] = await db.select({ id: authSchema.user.id }).from(authSchema.user)
        .where(sql`lower(${authSchema.user.username}) = lower(${username})`).limit(1);
      if (existingUsername) {
        throw new APIError("BAD_REQUEST", { message: "Ce pseudo est déjà utilisé. Choisissez-en un autre." });
      }
      if (!domain || !["gmail.com", "yahoo.com"].includes(domain)) {
        throw new APIError("BAD_REQUEST", { message: "Utilise une adresse Gmail ou Yahoo pour créer ton compte." });
      }
      if (password.length < 8 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
        throw new APIError("BAD_REQUEST", { message: "Le mot de passe doit contenir 8 caractères, une majuscule, une minuscule, un chiffre et un symbole." });
      }
      if (!/^[a-zA-Z0-9_.]{3,50}$/.test(username)) {
        throw new APIError("BAD_REQUEST", { message: "Le nom d’utilisateur doit contenir 3 à 50 lettres, chiffres, points ou tirets bas." });
      }
    }),
  },
  plugins: [
    admin({
      defaultRole: "user",
      adminRoles: ["admin"],
      bannedUserMessage:
        "Votre compte a été désactivé. Contactez l’administrateur AniBudget.",
    }),
    nextCookies(), // doit rester le dernier plugin
  ],
});
