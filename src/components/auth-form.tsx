"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  IoArrowBackOutline,
  IoCheckmarkCircle,
  IoCloseCircle,
  IoEllipseOutline,
  IoEyeOffOutline,
  IoEyeOutline,
  IoWarningOutline,
} from "react-icons/io5";
import { authClient } from "@/lib/auth-client";
import { ForgotPasswordDialog } from "@/components/forgot-password-dialog";

type Errors = Record<string, string>;

const FIELD_LABELS: Record<string, string> = {
  email: "Adresse email",
  password: "Mot de passe",
  firstName: "Prénom",
  lastName: "Nom",
  username: "Nom d’utilisateur",
  confirmation: "Confirmation du mot de passe",
  general: "Erreur",
};

const ALLOWED_DOMAINS = ["gmail.com", "yahoo.com"];

function validateEmail(raw: string): string {
  const value = raw.trim().toLowerCase();
  if (!value) return "L’adresse email est requise.";
  if (!/\S+@\S+\.\S+/.test(value)) return "L’adresse email saisie n’est pas valide. Exemple : nom@gmail.com";
  const domain = value.split("@")[1];
  if (!ALLOWED_DOMAINS.includes(domain)) return "L’adresse email doit être une adresse @gmail.com ou @yahoo.com.";
  return "";
}

function passwordChecks(password: string) {
  return [
    { label: "Au moins 8 caractères", ok: password.length >= 8 },
    { label: "Une lettre majuscule", ok: /[A-Z]/.test(password) },
    { label: "Une lettre minuscule", ok: /[a-z]/.test(password) },
    { label: "Un chiffre", ok: /[0-9]/.test(password) },
    { label: "Un caractère spécial (!@#$%…)", ok: /[^A-Za-z0-9]/.test(password) },
  ];
}

function mapServerError(message: string, form: { email: string; username: string }): Errors {
  const lower = message.toLowerCase();
  if (lower.includes("username")) {
    return { username: `Le nom d’utilisateur « ${form.username} » est déjà pris. Choisissez-en un autre.` };
  }
  if (lower.includes("already") || lower.includes("exist") || lower.includes("déjà")) {
    return { email: `L’adresse « ${form.email} » est déjà associée à un compte existant. Connectez-vous ou utilisez une autre adresse.` };
  }
  if (lower.includes("email")) {
    return { email: "L’adresse email saisie n’est pas valide. Exemple : nom@gmail.com" };
  }
  return { general: message || "Une erreur inattendue s’est produite. Réessayez." };
}

/* ---------- Petits composants ---------- */

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <span className="auth-field-error" role="alert">
      <IoWarningOutline aria-hidden="true" />
      <span>{message}</span>
    </span>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  error,
  show,
  onToggle,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  autoComplete: string;
  error?: string;
  show: boolean;
  onToggle: () => void;
  children?: React.ReactNode;
}) {
  return (
    <label className="auth-password-field">
      {label}
      <span className="auth-input-wrap">
        <input
          type={show ? "text" : "password"}
          className={error ? "auth-input-error" : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          placeholder={placeholder}
          suppressHydrationWarning
        />
        <button
          type="button"
          className="auth-password-toggle"
          onClick={onToggle}
          aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
        >
          {show ? <IoEyeOutline aria-hidden="true" /> : <IoEyeOffOutline aria-hidden="true" />}
        </button>
      </span>
      <FieldError message={error} />
      {children}
    </label>
  );
}

function ErrorOverlay({
  title,
  subtitle,
  errors,
  buttonLabel,
  onClose,
}: {
  title: string;
  subtitle: string;
  errors: Errors;
  buttonLabel: string;
  onClose: () => void;
}) {
  const entries = Object.entries(errors).filter(([, v]) => v);
  return (
    <div className="auth-overlay" role="alertdialog" aria-modal="true">
      <div className="auth-modal-card">
        <div className="auth-modal-icon err"><IoCloseCircle aria-hidden="true" /></div>
        <h2 className="auth-modal-title">{title}</h2>
        <p className="auth-modal-sub">{subtitle}</p>
        {entries.length > 0 && (
          <div className="auth-modal-errors">
            {entries.map(([field, msg]) => (
              <div className="auth-modal-error-item" key={field}>
                <IoWarningOutline aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span><b>{FIELD_LABELS[field] ?? field}</b>{msg}</span>
              </div>
            ))}
          </div>
        )}
        <button type="button" className="button auth-submit auth-modal-btn auth-modal-btn-err" onClick={onClose}>
          {buttonLabel}
        </button>
      </div>
    </div>
  );
}

function SuccessOverlay({
  title,
  children,
  buttonLabel,
  onDone,
}: {
  title: string;
  children: React.ReactNode;
  buttonLabel?: string;
  onDone?: () => void;
}) {
  return (
    <div className="auth-overlay" role="status" aria-live="polite">
      <div className="auth-modal-card">
        <div className="auth-modal-icon ok"><IoCheckmarkCircle aria-hidden="true" /></div>
        <h2 className="auth-modal-title">{title}</h2>
        <p className="auth-modal-sub">{children}</p>
        {buttonLabel ? (
          <button type="button" className="button auth-submit auth-modal-btn" onClick={onDone}>
            {buttonLabel}
          </button>
        ) : (
          <div className="auth-spinner" />
        )}
      </div>
    </div>
  );
}

/* ---------- Formulaire ---------- */

export function AuthForm({ mode, notice }: { mode: "login" | "register"; notice?: string }) {
  const router = useRouter();
  const isRegister = mode === "register";

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    username: "",
    email: "",
    password: "",
    confirmation: "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showErrorOverlay, setShowErrorOverlay] = useState(false);
  const [showForgot, setShowForgot] = useState(false);

  const checks = passwordChecks(form.password);

  // Message affiché seulement quand la confirmation a la même longueur que le mot de passe ;
  // il disparaît dès que la saisie est corrigée.
  const confirmMismatch =
    form.confirmation.length > 0 &&
    form.confirmation.length >= form.password.length &&
    form.password !== form.confirmation;

  function update(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: "" }));
  }

  function validateEmailOnBlur() {
    const message = validateEmail(form.email);
    if (message) setErrors((e) => ({ ...e, email: message }));
  }

  function validateRegister(): Errors {
    const e: Errors = {};
    if (!form.firstName.trim()) e.firstName = "Le prénom est requis.";
    if (!form.lastName.trim()) e.lastName = "Le nom est requis.";

    const username = form.username.trim();
    if (!username) e.username = "Le nom d’utilisateur est requis.";
    else if (!/^[a-zA-Z0-9_.]{3,50}$/.test(username)) {
      e.username = "Le nom d’utilisateur doit contenir 3 à 50 lettres, chiffres, points ou tirets bas.";
    }

    const emailError = validateEmail(form.email);
    if (emailError) e.email = emailError;

    if (!form.password) e.password = "Le mot de passe est requis.";
    else if (!checks.every((c) => c.ok)) e.password = "Le mot de passe ne respecte pas tous les critères ci-dessous.";

    if (form.password !== form.confirmation) {
      e.confirmation = "Les mots de passe ne correspondent pas. Vérifiez la confirmation.";
    }
    return e;
  }

  function validateLogin(): Errors {
    const e: Errors = {};
    if (!form.email.trim()) e.email = "L’email est requis";
    else {
      const emailError = validateEmail(form.email);
      if (emailError) e.email = emailError;
    }
    if (!form.password) e.password = "Le mot de passe est requis";
    return e;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = form.email.trim().toLowerCase();

    const found = isRegister ? validateRegister() : validateLogin();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setShowErrorOverlay(true);
      return;
    }

    setBusy(true);
    try {
      if (isRegister) {
        const firstName = form.firstName.trim();
        const lastName = form.lastName.trim();
        const username = form.username.trim();

        const result = await authClient.signUp.email({
          name: `${firstName} ${lastName}`,
          firstName,
          lastName,
          username,
          email,
          password: form.password,
        });
        if (result.error) {
          setErrors(mapServerError(result.error.message || "", { email, username }));
          setShowErrorOverlay(true);
          return;
        }
        setShowSuccess(true);
        window.setTimeout(() => {
          router.replace("/login");
          router.refresh();
        }, 1400);
      } else {
        const result = await authClient.signIn.email({ email, password: form.password });
        if (result.error) {
          setErrors(result.error.code === "EMAIL_NOT_VERIFIED"
            ? { general: "Un lien de vérification vient de t’être envoyé. Ouvre-le dans ce navigateur, puis reconnecte-toi." }
            : {});
          setShowErrorOverlay(true);
          return;
        }
        setShowSuccess(true);
        window.setTimeout(() => {
          router.push("/dashboard/home");
          router.refresh();
        }, 1400);
      }
    } catch {
      setErrors({ general: "Impossible de joindre le serveur. Vérifiez votre connexion internet et réessayez." });
      setShowErrorOverlay(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={`auth-page${isRegister ? " auth-page-register" : " auth-page-login"}`}>
      <div className="auth-decor auth-decor-one" /><div className="auth-decor auth-decor-two" />

      {/* Barre du haut : retour + AniBudget, alignés à gauche */}
      <header className="auth-topbar auth-enter">
        <Link href={isRegister ? "/login" : "/"} className="auth-back" aria-label="Retour">
          <IoArrowBackOutline aria-hidden="true" />
        </Link>
        <Link href="/" className="auth-brand" aria-label="AniBudget">
          <span className="auth-brand-word">Ani<span className="auth-brand-accent">Budget</span></span>
        </Link>
      </header>

      {/* Scène : la carte est centrée au milieu de l’écran */}
      <div className="auth-stage">
        <section className={`auth-card auth-enter${isRegister ? " auth-register" : " auth-login-overlay"}`}>
          <div className="auth-card-top">
            <h1>{isRegister ? "Créer un compte" : "Ravi de vous revoir !"}</h1>
            <p>{isRegister ? "Rejoignez AniBudget dès aujourd’hui" : "Connectez-vous à votre compte"}</p>
          </div>

          {notice && !isRegister && (
            <p className="auth-notice" role="status"><IoCheckmarkCircle aria-hidden="true" /><span>{notice}</span></p>
          )}

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            {isRegister && (
              <>
                <div className="auth-row">
                  <label>Prénom
                    <input
                      className={errors.firstName ? "auth-input-error" : undefined}
                      value={form.firstName}
                      onChange={(e) => update("firstName", e.target.value)}
                      autoComplete="given-name"
                      placeholder="Anicet"
                      suppressHydrationWarning
                    />
                    <FieldError message={errors.firstName} />
                  </label>

                  <label>Nom
                    <input
                      className={errors.lastName ? "auth-input-error" : undefined}
                      value={form.lastName}
                      onChange={(e) => update("lastName", e.target.value)}
                      autoComplete="family-name"
                      placeholder="Ohua"
                      suppressHydrationWarning
                    />
                    <FieldError message={errors.lastName} />
                  </label>
                </div>

                <label>Nom d’utilisateur
                  <input
                    className={errors.username ? "auth-input-error" : undefined}
                    value={form.username}
                    onChange={(e) => update("username", e.target.value)}
                    autoComplete="username"
                    placeholder="anicet_dev"
                    maxLength={50}
                    suppressHydrationWarning
                  />
                  <FieldError message={errors.username} />
                </label>
              </>
            )}

            <label>{isRegister ? "Adresse email" : "Email"}
              <input
                type="email"
                className={errors.email ? "auth-input-error" : undefined}
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
                onBlur={validateEmailOnBlur}
                autoComplete="email"
                placeholder="votre@email.com"
                suppressHydrationWarning
              />
              <FieldError message={errors.email} />
            </label>

            <PasswordField
              label="Mot de passe"
              value={form.password}
              onChange={(v) => update("password", v)}
              placeholder={isRegister ? "Minimum 8 caractères" : "Votre mot de passe"}
              autoComplete={isRegister ? "new-password" : "current-password"}
              error={errors.password}
              show={showPassword}
              onToggle={() => setShowPassword((v) => !v)}
            >
              {isRegister && form.password.length > 0 && (
                <span className="auth-checks">
                  {checks.map((c) => (
                    <span key={c.label} className={`auth-check${c.ok ? " ok" : ""}`}>
                      {c.ok ? <IoCheckmarkCircle aria-hidden="true" /> : <IoEllipseOutline aria-hidden="true" />}
                      {c.label}
                    </span>
                  ))}
                </span>
              )}
            </PasswordField>

            {isRegister && (
              <PasswordField
                label="Confirmer le mot de passe"
                value={form.confirmation}
                onChange={(v) => update("confirmation", v)}
                placeholder="Répétez le mot de passe"
                autoComplete="new-password"
                error={confirmMismatch ? "Les mots de passe ne correspondent pas. Vérifiez la confirmation." : errors.confirmation}
                show={showConfirm}
                onToggle={() => setShowConfirm((v) => !v)}
              />
            )}

            {!isRegister && (
              <div className="auth-extra">
                <button type="button" className="forgot-link auth-forgot-btn" onClick={() => setShowForgot(true)}>
                  Mot de passe oublié ?
                </button>
              </div>
            )}

            <button className="button auth-submit" type="submit" disabled={busy}>
              {busy ? <span className="auth-btn-spinner" /> : <span>{isRegister ? "S’inscrire" : "Se connecter"}</span>}
            </button>
          </form>

          <div className="auth-switch">
            {isRegister ? "Déjà un compte ?" : "Pas encore de compte ?"}{" "}
            <Link href={isRegister ? "/login" : "/register"}>{isRegister ? "Se connecter" : "S’inscrire"}</Link>
          </div>
        </section>
      </div>

      {showSuccess && isRegister && (
        <SuccessOverlay title="Inscription réussie !">
            Vérifie ton adresse avec le lien reçu par e-mail dans ce navigateur.<br />Tu vas être redirigé vers la connexion…
        </SuccessOverlay>
      )}
      {showSuccess && !isRegister && (
        <SuccessOverlay title="Connexion réussie !">
          Bienvenue sur AniBudget.<br />Vous allez être redirigé…
        </SuccessOverlay>
      )}
      {showErrorOverlay && (
        <ErrorOverlay
          title={isRegister ? "Inscription échouée" : "Connexion échouée"}
            subtitle={isRegister ? "Veuillez corriger les erreurs suivantes :" : errors.general ? "Vérifie les informations ci-dessous." : "Identifiant incorrect"}
          errors={errors}
          buttonLabel={isRegister ? "Corriger" : "Réessayer"}
          onClose={() => setShowErrorOverlay(false)}
        />
      )}
      {showForgot && !isRegister && <ForgotPasswordDialog initialEmail={form.email} onClose={() => setShowForgot(false)} />}
    </main>
  );
}
