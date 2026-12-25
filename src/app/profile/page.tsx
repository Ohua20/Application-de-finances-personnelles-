import { eq } from "drizzle-orm";
import { db } from "@/db";
import { userSettings } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { updateProfile, savePreferences } from "@/app/actions";
import { PageHeading } from "@/components/app-shell";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const session = await requireUser();
  const params = await searchParams;
  const [settings] = await db.select().from(userSettings).where(eq(userSettings.userId, session.user.id)).limit(1);
  const firstName = session.user.firstName ?? "";
  const lastName = session.user.lastName ?? "";
  const initials = `${firstName.slice(0, 1)}${lastName.slice(0, 1)}`.toUpperCase() || "AB";
  const joined = new Date(session.user.createdAt).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

  return <>
    <PageHeading eyebrow="MON ESPACE" title="Un espace à ton image." description="Gère tes informations et les préférences de ton compte." />
    {params.error && <div className="form-alert">Vérifie tes informations. Le nom d’utilisateur est peut-être déjà utilisé.</div>}
    {params.saved && <div className="form-success">Tes modifications ont été enregistrées.</div>}
    <section className="profile-hero"><div className="avatar profile-avatar">{initials}</div><div className="profile-hero-copy"><span className="profile-member">MEMBRE DEPUIS {joined.toLocaleUpperCase("fr-FR")}</span><h2>{firstName} {lastName}</h2><p>{session.user.email}</p></div><span className="status-chip">Compte actif</span></section>
    <div className="profile-grid"><section className="panel profile-panel"><div className="panel-heading"><div><div className="eyebrow">INFORMATIONS PERSONNELLES</div><h2>Mes informations</h2></div></div><form action={updateProfile} className="profile-form"><label>Prénom<input name="firstName" autoComplete="given-name" defaultValue={firstName} required /></label><label>Nom<input name="lastName" autoComplete="family-name" defaultValue={lastName} required /></label><label>Nom d’utilisateur<input name="username" autoComplete="username" defaultValue={session.user.username} minLength={3} maxLength={50} required /></label><label>Adresse e-mail<input value={session.user.email} disabled /></label><button type="submit" className="button"><span>Enregistrer mes informations</span><b>→</b></button></form></section>
      <section className="panel profile-panel preferences-panel"><div className="panel-heading"><div><div className="eyebrow">PRÉFÉRENCES</div><h2>Mon confort</h2></div></div><form action={savePreferences}><div className="preference-row"><span className="pref-icon">◐</span><div><strong>Apparence</strong><span>Choisis le thème de ton espace</span></div><select className="preference-select" name="theme" defaultValue={settings?.theme ?? "system"}><option value="system">Système</option><option value="light">Clair</option><option value="dark">Sombre</option></select></div><div className="preference-row"><span className="pref-icon pref-green">¤</span><div><strong>Devise</strong><span>Devise utilisée dans tes budgets</span></div><span className="preference-value">{settings?.currency ?? "FCFA"}</span></div><label className="preference-row preference-checkbox"><span className="pref-icon pref-gold">♧</span><span className="preference-check-copy"><strong>Notifications</strong><span>Rappels et nouvelles importantes</span></span><input type="checkbox" name="notificationsEnabled" defaultChecked={settings?.notificationsEnabled ?? true} /></label><button type="submit" className="button button-secondary preference-save"><span>Enregistrer les préférences</span><b>→</b></button></form></section></div>
    <section className="account-note"><span>♙</span><div><strong>Ton compte, ton contrôle.</strong><p>Connecte-toi avec ton adresse e-mail et protège ton espace avec un mot de passe fort.</p></div><span className="account-spark">✦</span></section>
  </>;
}
