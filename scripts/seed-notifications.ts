// Seed d'exemple pour tester la page Notifications.
// Usage : npx tsx scripts/seed-notifications.ts [email]
// Exemple : npx tsx scripts/seed-notifications.ts sergeanicetohua@gmail.com
import "dotenv/config";
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { user } from "../src/db/auth-schema";
import { appNotifications } from "../src/db/schema";

const email = process.argv[2] ?? "sergeanicetohua@gmail.com";
const daysAgo = (n: number, hours = 0) => new Date(Date.now() - n * 86400000 - hours * 3600000);

const samples = [
  // Aujourd'hui
  { type: "bienvenue", title: "Bienvenue sur AniBudget !", message: "Commence par créer ton budget pour suivre tes dépenses sereinement.", link: "/dashboard/budget", createdAt: daysAgo(0, 2), isRead: false },
  { type: "budget", title: "Dépenses égales au salaire", message: "Tes dépenses prévues égalent ton salaire pour décembre 2026. Il ne te restera rien à épargner ce mois-ci.", link: "/dashboard/budget", createdAt: daysAgo(0, 5), isRead: false },
  { type: "objectif", title: "Objectif à moitié atteint", message: "Tu as atteint 50 % de ton objectif « Nouveau téléphone ». Continue comme ça !", link: "/dashboard/projects/1", createdAt: daysAgo(0, 26), isRead: true },
  // Hier
  { type: "conseil", title: "Petit conseil budget", message: "Si tu réduis 5 000 FCFA sur les sorties, tu économises 5 000 par mois, soit 60 000 par an.", link: "/dashboard/statistics", createdAt: daysAgo(1, 3), isRead: false },
  { type: "bilan", title: "Bilan disponible", message: "Ton bilan de novembre est prêt. Découvre où part ton argent.", link: "/dashboard/statistics", createdAt: daysAgo(1, 8), isRead: false },
  // Plus ancien
  { type: "objectif", title: "Objectif terminé", message: "Félicitations, tu as atteint ton objectif « Urgence voiture » !", link: "/dashboard/projects/2", createdAt: daysAgo(4, 2), isRead: true },
  { type: "securite", title: "Mot de passe modifié", message: "Ton mot de passe a été modifié. Si ce n'est pas toi, contacte-nous.", link: "/dashboard/profile", createdAt: daysAgo(9, 4), isRead: false },
];

async function main() {
  const [account] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
  if (!account) {
    console.error(`Aucun compte trouvé pour ${email}`);
    process.exit(1);
  }
  await db.insert(appNotifications).values(
    samples.map((s) => ({ userId: account.id, type: s.type, title: s.title, message: s.message, link: s.link, isRead: s.isRead, createdAt: s.createdAt })),
  );
  console.log(`${samples.length} notifications de test insérées pour ${email}`);
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
