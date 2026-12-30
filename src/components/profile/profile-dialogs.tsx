"use client";

import { useEffect, useState, type ComponentType, type FormEvent, type ReactNode } from "react";
import {
  AlertCircle, ChevronRight, Circle, CheckCircle2, Eye, EyeOff, FileText, CircleHelp,
  KeyRound, Lock, LogOut, Mail, Phone, Save, ShieldCheck, User, X,
} from "lucide-react";
import { api } from "@/lib/api";
import { firstError } from "@/lib/projects";
import { btn, tone, ui } from "@/lib/home-styles";
import { Dialog } from "@/components/ui/dialog";

// ───────── À ADAPTER SI BESOIN ─────────
// Noms des champs de ton utilisateur
export const FIELD_LAST_NAME = "name"; // nom
export const FIELD_FIRST_NAME = "firstname"; // prénom
export const FIELD_USERNAME = "username"; // pseudo
// Routes de l'API (si tu utilises Better Auth : authClient.updateUser / authClient.changePassword)
export const PROFILE_PATH = "/profile";
export const PASSWORD_PATH = "/password";
// Contact du support
export const SUPPORT_PHONE = "0787699048";
export const SUPPORT_EMAIL = "sergeanicetohua@gmail.com";

const formatPhone = (phone: string) => phone.replace(/(\d{2})(?=\d)/g, "$1 ").trim();

const fieldCls = `h-[50px] w-full rounded-[14px] border px-3.5 text-[15px] font-bold outline-none placeholder:opacity-50 focus:border-[#18558B] dark:focus:border-[#3A8AD1] ${ui.inputSolid} ${ui.border} ${ui.text}`;
const Label = ({ children, first, htmlFor }: { children: ReactNode; first?: boolean; htmlFor?: string }) => (
  <label htmlFor={htmlFor} className={`mb-2 block text-[13.5px] font-extrabold ${ui.text} ${first ? "" : "mt-3.5"}`}>{children}</label>
);
const ErrorBox = ({ text }: { text: string }) => (
  <p className={`mt-3.5 flex items-start gap-2 rounded-xl p-3 text-[13px] font-bold leading-[18px] ${tone.danger.soft} ${tone.danger.text}`}>
    <AlertCircle size={18} className="shrink-0" /> {text}
  </p>
);
const SuccessBox = ({ text }: { text: string }) => (
  <p className={`mt-3.5 flex items-center gap-2 rounded-xl p-3 text-[13px] font-bold ${tone.ok.soft} ${tone.ok.text}`}>
    <CheckCircle2 size={18} className="shrink-0" /> {text}
  </p>
);

// Fenêtre standard : titre, bouton fermer, contenu défilant
function Shell({ open, title, Icon, onClose, children }: {
  open: boolean; title: string; Icon: ComponentType<{ size?: number }>; onClose: () => void; children: ReactNode;
}) {
  return (
    <Dialog open={open} onClose={onClose}>
      <div className="mb-4 flex items-center">
        <span className={`mr-3 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${ui.accentSoft} ${ui.accentText}`}><Icon size={22} /></span>
        <h2 className={`flex-1 truncate text-[19px] font-extrabold ${ui.text}`}>{title}</h2>
        <button aria-label="Fermer" onClick={onClose} className={`flex h-9 w-9 items-center justify-center rounded-full border ${ui.inputSolid} ${ui.border} ${ui.body}`}>
          <X size={20} />
        </button>
      </div>
      {children}
    </Dialog>
  );
}

const Actions = ({ onCancel, submitting, disabled, children }: { onCancel: () => void; submitting: boolean; disabled: boolean; children: ReactNode }) => (
  <div className="mt-[18px] space-y-2.5">
    <button type="submit" disabled={disabled} className={`${btn.base} ${btn.primary}`}>
      {submitting ? "Enregistrement…" : children}
    </button>
    <button type="button" onClick={onCancel} className={`${btn.base} ${btn.secondary}`}>Annuler</button>
  </div>
);

// ═══ 1. DÉCONNEXION : Oui / Non ═══
export function LogoutDialog({ open, loading, error, onCancel, onConfirm }: {
  open: boolean; loading: boolean; error?: string; onCancel: () => void; onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onClose={loading ? () => {} : onCancel}>
      <div className="flex flex-col items-center py-2 text-center">
        <span className={`mb-3.5 flex h-[84px] w-[84px] items-center justify-center rounded-full ${tone.danger.soft} ${tone.danger.fg}`}><LogOut size={40} /></span>
        <h2 className={`mb-2 text-[21px] font-extrabold ${ui.text}`}>Se déconnecter ?</h2>
        <p className={`mb-[22px] text-[14.5px] font-semibold leading-[21px] ${ui.body}`}>Voulez-vous vraiment vous déconnecter de votre compte ?</p>
        {error && <p role="alert" className="mb-3 text-sm text-red-600 dark:text-red-300">{error}</p>}
        <div className="flex w-full gap-3">
          <button className={`${btn.base} ${btn.secondary}`} onClick={onCancel} disabled={loading}>Non</button>
          <button className={`${btn.base} ${btn.danger}`} onClick={onConfirm} disabled={loading}>{loading ? "…" : "Oui"}</button>
        </div>
      </div>
    </Dialog>
  );
}

// ═══ 2. INFORMATIONS PERSONNELLES (pas l'e-mail) ═══
export function EditProfileDialog({ open, initial, onClose, onSaved }: {
  open: boolean;
  initial: { lastName: string; firstName: string; username: string; email: string };
  onClose: () => void;
  onSaved: () => void;
}) {
  const [lastName, setLastName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (open) {
      setLastName(initial.lastName); setFirstName(initial.firstName); setUsername(initial.username);
      setError(""); setSuccess(false);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const l = lastName.trim(), f = firstName.trim(), u = username.trim();
    if (!l || !f || !u) return setError("Le nom, le prénom et le pseudo sont obligatoires.");
    if (u.length < 3) return setError("Le pseudo doit contenir au moins 3 caractères.");

    setError("");
    setLoading(true);
    try {
      const res = await api(PROFILE_PATH, {
        method: "PUT",
        body: JSON.stringify({ [FIELD_LAST_NAME]: l, [FIELD_FIRST_NAME]: f, [FIELD_USERNAME]: u }),
      });
      if (!res.ok) return setError(firstError(res.data) ?? "Impossible d'enregistrer vos informations.");
      onSaved();
      setSuccess(true);
      setTimeout(onClose, 900);
    } catch {
      setError("Impossible de joindre le serveur.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Shell open={open} title="Informations personnelles" Icon={User} onClose={onClose}>
      <form onSubmit={submit}>
        <Label first htmlFor="pi-last">Nom</Label>
        <input id="pi-last" className={fieldCls} value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Votre nom" maxLength={100} />
        <Label htmlFor="pi-first">Prénom</Label>
        <input id="pi-first" className={fieldCls} value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Votre prénom" maxLength={100} />
        <Label htmlFor="pi-user">Pseudo</Label>
        <input id="pi-user" className={fieldCls} value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Votre pseudo" maxLength={50} autoCapitalize="none" autoCorrect="off" />

        <Label>Adresse e-mail</Label>
        <div className={`flex h-[50px] items-center rounded-[14px] border px-3.5 ${ui.gridSolid} ${ui.border}`}>
          <span className={`flex-1 truncate text-[15px] font-bold ${ui.body}`}>{initial.email || "—"}</span>
          <Lock size={18} className={ui.body} />
        </div>
        <p className={`mt-1.5 text-xs font-semibold leading-[17px] ${ui.body}`}>L'adresse e-mail ne peut pas être modifiée pour le moment.</p>

        {error && <ErrorBox text={error} />}
        {success && <SuccessBox text="Vos informations ont été mises à jour." />}
        <Actions onCancel={onClose} submitting={loading} disabled={loading || success}>
          <Save size={20} /> Enregistrer
        </Actions>
      </form>
    </Shell>
  );
}

// ═══ 3. SÉCURITÉ : changer son mot de passe ═══
function PasswordField({ label, value, onChange, placeholder, first }: {
  label: string; value: string; onChange: (v: string) => void; placeholder: string; first?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <>
      <Label first={first}>{label}</Label>
      <div className={`flex h-[50px] items-center rounded-[14px] border px-3.5 ${ui.inputSolid} ${ui.border}`}>
        <input
          type={show ? "text" : "password"} value={value} placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)} autoComplete="off"
          className={`min-w-0 flex-1 bg-transparent text-[15px] font-bold outline-none placeholder:opacity-50 ${ui.text}`}
        />
        <button type="button" aria-label={show ? "Masquer" : "Afficher"} onClick={() => setShow((s) => !s)} className={ui.body}>
          {show ? <EyeOff size={22} /> : <Eye size={22} />}
        </button>
      </div>
    </>
  );
}

const Rule = ({ ok, text }: { ok: boolean; text: string }) => (
  <p className={`flex items-center gap-2 text-[12.5px] font-semibold ${ok ? ui.positiveText : ui.body}`}>
    {ok ? <CheckCircle2 size={16} /> : <Circle size={16} />} {text}
  </p>
);

export function PasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (open) { setCurrent(""); setNext(""); setConfirm(""); setError(""); setSuccess(false); }
  }, [open]);

  const longEnough = next.length >= 8;
  const different = next.length > 0 && next !== current;
  const matches = confirm.length > 0 && confirm === next;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!current) return setError("Saisissez votre mot de passe actuel.");
    if (!longEnough) return setError("Le nouveau mot de passe doit contenir au moins 8 caractères.");
    if (!different) return setError("Le nouveau mot de passe doit être différent de l'actuel.");
    if (!matches) return setError("La confirmation ne correspond pas au nouveau mot de passe.");

    setError("");
    setLoading(true);
    try {
      const res = await api(PASSWORD_PATH, {
        method: "PUT",
        body: JSON.stringify({ current_password: current, password: next, password_confirmation: confirm }),
      });
      if (!res.ok) return setError(firstError(res.data) ?? "Impossible de modifier le mot de passe.");
      setSuccess(true);
      setCurrent(""); setNext(""); setConfirm("");
      setTimeout(onClose, 1200);
    } catch {
      setError("Impossible de joindre le serveur.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Shell open={open} title="Sécurité" Icon={ShieldCheck} onClose={onClose}>
      <form onSubmit={submit}>
        <p className={`text-xs font-semibold leading-[17px] ${ui.body}`}>Changez votre mot de passe pour protéger votre compte.</p>
        <PasswordField label="Mot de passe actuel" value={current} onChange={setCurrent} placeholder="Mot de passe actuel" />
        <PasswordField label="Nouveau mot de passe" value={next} onChange={setNext} placeholder="Nouveau mot de passe" />
        <PasswordField label="Confirmer le nouveau mot de passe" value={confirm} onChange={setConfirm} placeholder="Répétez le nouveau mot de passe" />

        <div className={`mt-3.5 space-y-1.5 rounded-[14px] border p-3 ${ui.gridSolid} ${ui.border}`}>
          <Rule ok={longEnough} text="8 caractères minimum" />
          <Rule ok={different} text="Différent du mot de passe actuel" />
          <Rule ok={matches} text="Les deux mots de passe sont identiques" />
        </div>

        {error && <ErrorBox text={error} />}
        {success && <SuccessBox text="Votre mot de passe a été modifié avec succès." />}
        <Actions onCancel={onClose} submitting={loading} disabled={loading || success}>
          <KeyRound size={20} /> Modifier le mot de passe
        </Actions>
      </form>
    </Shell>
  );
}

// ═══ 4. AIDE ET SUPPORT ═══
const FAQ = [
  { q: "Comment créer mon budget ?", a: "Dans l'onglet Budget, saisissez votre salaire puis vos dépenses par catégorie, et cliquez sur « Enregistrer mon budget »." },
  { q: "Comment fonctionne un projet ?", a: "Vous fixez un montant et une durée. L'application calcule la somme à mettre de côté à chaque période, et vous cochez chaque période réalisée." },
  { q: "Où retrouver mes anciens budgets ?", a: "Dans Profil, puis « Historique des budgets ». Cliquez sur un mois pour voir son détail et les conseils." },
];

export function HelpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const contact = `mt-2.5 flex items-center rounded-[20px] border p-3.5 ${ui.gridSolid} ${ui.border}`;
  return (
    <Shell open={open} title="Aide et support" Icon={CircleHelp} onClose={onClose}>
      <p className={`mb-1.5 text-sm font-semibold leading-5 ${ui.body}`}>Une question ou un problème ? Contactez-nous, nous vous répondrons dès que possible.</p>

      <a href={`tel:${SUPPORT_PHONE}`} className={contact}>
        <span className={`mr-3 flex h-[46px] w-[46px] items-center justify-center rounded-full ${tone.ok.soft} ${tone.ok.fg}`}><Phone size={22} /></span>
        <span className="flex-1">
          <span className={`block text-[14.5px] font-extrabold ${ui.text}`}>Nous appeler</span>
          <span className={`block text-[13.5px] font-semibold ${ui.body}`}>{formatPhone(SUPPORT_PHONE)}</span>
        </span>
        <ChevronRight size={18} className={ui.body} />
      </a>

      <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Aide AniBudget")}`} className={contact}>
        <span className={`mr-3 flex h-[46px] w-[46px] items-center justify-center rounded-full ${ui.accentSoft} ${ui.accentText}`}><Mail size={22} /></span>
        <span className="min-w-0 flex-1">
          <span className={`block text-[14.5px] font-extrabold ${ui.text}`}>Nous écrire</span>
          <span className={`block truncate text-[13.5px] font-semibold ${ui.body}`}>{SUPPORT_EMAIL}</span>
        </span>
        <ChevronRight size={18} className={ui.body} />
      </a>

      <h3 className={`mb-0.5 mt-[22px] text-base font-extrabold ${ui.text}`}>Questions fréquentes</h3>
      {FAQ.map((f) => (
        <div key={f.q} className={`mt-2.5 rounded-2xl border p-3.5 ${ui.gridSolid} ${ui.border}`}>
          <p className={`mb-1 text-sm font-extrabold ${ui.text}`}>{f.q}</p>
          <p className={`text-[13.5px] font-semibold leading-[19px] ${ui.body}`}>{f.a}</p>
        </div>
      ))}
    </Shell>
  );
}

// ═══ 5. CONDITIONS D'UTILISATION ═══
const TERMS = [
  { title: "1. Objet", text: "AniBudget est une application de gestion de budget personnel. Elle vous aide à planifier vos dépenses mensuelles, à suivre votre épargne et à préparer vos projets. En utilisant l'application, vous acceptez les présentes conditions." },
  { title: "2. Votre compte", text: "Vous êtes responsable de la confidentialité de votre mot de passe et de l'utilisation de votre compte. Les informations que vous fournissez à l'inscription doivent être exactes. En cas d'utilisation non autorisée de votre compte, contactez-nous sans délai." },
  { title: "3. Données personnelles", text: "Pour fournir le service, AniBudget enregistre vos informations de compte (nom, prénom, pseudo, adresse e-mail) ainsi que les données que vous saisissez : salaire, dépenses, budgets et projets. Ces données sont associées à votre compte et ne sont accessibles qu'après connexion. Nous ne vendons pas vos données personnelles." },
  { title: "4. Vos droits", text: "Vous pouvez modifier votre nom, votre prénom et votre pseudo depuis la rubrique « Informations personnelles », et changer votre mot de passe depuis « Sécurité ». Pour demander l'accès à vos données, leur correction ou la suppression de votre compte, écrivez-nous à l'adresse indiquée dans « Aide et support »." },
  { title: "5. Nature des informations affichées", text: "Les calculs, estimations et conseils proposés par l'application sont donnés à titre indicatif, à partir des montants que vous avez saisis. Ils ne constituent ni un conseil financier, ni une garantie de résultat. Les décisions que vous prenez restent les vôtres." },
  { title: "6. Utilisation acceptable", text: "Vous vous engagez à utiliser AniBudget de façon loyale : pas de tentative d'accès au compte d'un autre utilisateur, pas de perturbation du service, pas d'utilisation contraire à la loi." },
  { title: "7. Disponibilité et évolutions", text: "Nous faisons de notre mieux pour que l'application soit disponible en permanence, sans pouvoir garantir l'absence d'interruptions. Les fonctionnalités et les présentes conditions peuvent évoluer ; la date de dernière mise à jour est indiquée ci-dessus." },
  { title: "8. Contact", text: `Pour toute question sur ces conditions : ${SUPPORT_EMAIL} ou ${formatPhone(SUPPORT_PHONE)}.` },
];

export function TermsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Shell open={open} title="Conditions d'utilisation" Icon={FileText} onClose={onClose}>
      <p className={`mb-1 text-[12.5px] font-bold ${ui.accentText}`}>Dernière mise à jour : octobre 2026</p>
      {TERMS.map((s) => (
        <div key={s.title}>
          <h3 className={`mb-1 mt-4 text-[15px] font-extrabold ${ui.text}`}>{s.title}</h3>
          <p className={`text-[13.5px] font-semibold leading-5 ${ui.body}`}>{s.text}</p>
        </div>
      ))}
    </Shell>
  );
}
