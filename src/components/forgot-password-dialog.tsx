"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IoCheckmarkCircle, IoClose, IoEyeOffOutline,
  IoEyeOutline, IoLockClosed, IoEllipseOutline, IoWarningOutline,
} from "react-icons/io5";

/* Boîte de dialogue « Mot de passe oublié » — 3 étapes : e-mail, code, nouveau mot de passe. */

type Step = 1 | 2 | 3 | 4; // 4 = succès

const CODE_LENGTH = 6;
const CODE_TTL_S = 5 * 60;
const RESEND_COOLDOWN_S = 60;

const passwordChecks = (password: string) => [
  { label: "Au moins 8 caractères", ok: password.length >= 8 },
  { label: "Une lettre majuscule", ok: /[A-Z]/.test(password) },
  { label: "Une lettre minuscule", ok: /[a-z]/.test(password) },
  { label: "Un chiffre", ok: /[0-9]/.test(password) },
  { label: "Un caractère spécial (!@#$%…)", ok: /[^A-Za-z0-9]/.test(password) },
];

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

async function post(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && data?.ok !== false, data };
}

export function ForgotPasswordDialog({ initialEmail = "", onClose }: { initialEmail?: string; onClose: () => void }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [email, setEmail] = useState(initialEmail);
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(""));
  const [expiresAt, setExpiresAt] = useState(0); // timestamp ms
  const [resendAt, setResendAt] = useState(0); // timestamp ms
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resetToken, setResetToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);
  const verifyingRef = useRef(false);

  const code = digits.join("");
  const checks = passwordChecks(password);
  const pwdValid = checks.every((c) => c.ok) && password === confirm && confirm.length > 0;
  const secondsLeft = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  const resendLeft = Math.max(0, Math.ceil((resendAt - now) / 1000));

  // Horloge partagée (compte à rebours code + cooldown renvoi)
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const requestCode = useCallback(async (mail: string) => {
    await post("/api/password-reset/request", { email: mail });
    const t = Date.now();
    setExpiresAt(t + CODE_TTL_S * 1000);
    setResendAt(t + RESEND_COOLDOWN_S * 1000);
    setDigits(Array(CODE_LENGTH).fill(""));
    setError("");
    window.setTimeout(() => inputsRef.current[0]?.focus(), 50);
  }, []);

  async function sendCode(event?: React.FormEvent) {
    event?.preventDefault();
    const value = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(value)) {
      setError("Entre une adresse e-mail valide.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await requestCode(value);
      setStep(2);
    } catch {
      setError("Impossible de joindre le serveur. Vérifiez votre connexion.");
    } finally {
      setBusy(false);
    }
  }

  const verifyCode = useCallback(async (value: string) => {
    if (verifyingRef.current || value.length !== CODE_LENGTH) return;
    verifyingRef.current = true;
    setBusy(true);
    setError("");
    try {
      const { ok, data } = await post("/api/password-reset/verify", { email: email.trim().toLowerCase(), code: value });
      if (ok && data.resetToken) {
        setResetToken(data.resetToken);
        setStep(3);
      } else {
        setDigits(Array(CODE_LENGTH).fill(""));
        inputsRef.current[0]?.focus();
        setError(data.message || "Ce code n'est pas bon, essaie encore.");
      }
    } catch {
      setError("Impossible de joindre le serveur. Vérifiez votre connexion.");
    } finally {
      verifyingRef.current = false;
      setBusy(false);
    }
  }, [email]);

  // Vérification automatique dès que les 6 chiffres sont saisis
  useEffect(() => {
    if (step === 2 && /^\d{6}$/.test(code) && !busy) void verifyCode(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, step]);

  function setDigit(index: number, raw: string) {
    const d = raw.replace(/\D/g, "").slice(-1);
    setDigits((prev) => {
      const next = [...prev];
      next[index] = d;
      return next;
    });
    if (d && index < CODE_LENGTH - 1) inputsRef.current[index + 1]?.focus();
  }

  function onKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  }

  function onPaste(e: React.ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, CODE_LENGTH);
    if (!pasted) return;
    const next = Array(CODE_LENGTH).fill("");
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setDigits(next);
    inputsRef.current[Math.min(pasted.length, CODE_LENGTH - 1)]?.focus();
  }

  async function resetPassword(event: React.FormEvent) {
    event.preventDefault();
    if (!pwdValid || busy) return;
    setBusy(true);
    setError("");
    try {
      const { ok, data } = await post("/api/password-reset/reset", { token: resetToken, password });
      if (ok) {
        setStep(4);
      } else {
        setError(data.message || "Une erreur est survenue. Réessayez.");
      }
    } catch {
      setError("Impossible de joindre le serveur. Vérifiez votre connexion.");
    } finally {
      setBusy(false);
    }
  }

  const stepTitle: Record<Step, string> = {
    1: "Mot de passe oublié ? Pas de souci.",
    2: "Vérifie ta boîte mail",
    3: "Nouveau mot de passe",
    4: "Mot de passe modifié",
  };

  return (
    <div className="auth-overlay" role="dialog" aria-modal="true" aria-label="Mot de passe oublié">
      <div className="auth-modal-card auth-forgot-card">
        <div className="auth-forgot-head">
          <div className="auth-forgot-icon" aria-hidden="true">
            <IoLockClosed />
          </div>
          <button type="button" className="auth-forgot-close" onClick={onClose} aria-label="Fermer">
            <IoClose aria-hidden="true" />
          </button>
        </div>

        {step < 4 && (
          <div className="auth-steps" aria-label={`Étape ${step} sur 3`}>
            <span className="auth-steps-label">Étape {step} sur 3</span>
            <span className="auth-steps-dots">
              {[1, 2, 3].map((s) => <i key={s} className={s <= step ? "on" : ""} />)}
            </span>
          </div>
        )}

        <h2 className="auth-modal-title">{stepTitle[step]}</h2>

        {step === 1 && (
          <>
            <p className="auth-modal-sub">On t'envoie un code par e-mail pour créer un nouveau mot de passe.</p>
            <form className="auth-form auth-modal-form" onSubmit={sendCode} noValidate>
              <label>Email
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="Votre adresse email"
                  value={email}
                  disabled={Boolean(initialEmail)}
                  className={initialEmail ? "auth-email-locked" : undefined}
                  onChange={(e) => { setEmail(e.target.value); setError(""); }}
                  suppressHydrationWarning
                />
              </label>
              {error && <p className="auth-error" role="alert"><IoWarningOutline aria-hidden="true" /><span>{error}</span></p>}
              <button className="button auth-submit auth-modal-btn" type="submit" disabled={busy}>
                {busy ? <span className="auth-btn-spinner" /> : "Envoyer le code"}
              </button>
            </form>
          </>
        )}

        {step === 2 && (
          <>
            <p className="auth-modal-sub">Tape le code à 6 chiffres reçu à cette adresse :</p>
            <input
              className="auth-email-locked"
              type="email"
              value={email.trim().toLowerCase()}
              disabled
              readOnly
              aria-label="Adresse e-mail"
            />

            <div className="auth-otp" role="group" aria-label="Code à 6 chiffres">
              {digits.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => { inputsRef.current[i] = el; }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={i === 0 ? "one-time-code" : "off"}
                  maxLength={1}
                  value={d}
                  disabled={busy}
                  onChange={(e) => setDigit(i, e.target.value)}
                  onKeyDown={(e) => onKeyDown(i, e)}
                  onPaste={onPaste}
                  aria-label={`Chiffre ${i + 1}`}
                  className={error ? "auth-otp-box err" : "auth-otp-box"}
                />
              ))}
            </div>

            <p className={`auth-countdown${secondsLeft <= 30 ? " low" : ""}`}>
              Le code expire dans {fmt(secondsLeft)}
            </p>

            {error && <p className="auth-error" role="alert"><IoWarningOutline aria-hidden="true" /><span>{error}</span></p>}

            <button
              type="button"
              className="auth-resend"
              disabled={resendLeft > 0 || busy}
              onClick={() => void requestCode(email.trim().toLowerCase())}
            >
              {resendLeft > 0 ? `Renvoyer le code (${resendLeft}s)` : "Renvoyer le code"}
            </button>
          </>
        )}

        {step === 3 && (
          <form className="auth-form auth-modal-form" onSubmit={resetPassword} noValidate>
            <label className="auth-password-field">Nouveau mot de passe
              <span className="auth-input-wrap">
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="8 caractères minimum"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(""); }}
                  suppressHydrationWarning
                />
                <button type="button" className="auth-password-toggle" onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}>
                  {showPassword ? <IoEyeOutline aria-hidden="true" /> : <IoEyeOffOutline aria-hidden="true" />}
                </button>
              </span>
            </label>

            <label className="auth-password-field">Confirmer le mot de passe
              <span className="auth-input-wrap">
                <input
                  type={showConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Répétez le mot de passe"
                  value={confirm}
                  onChange={(e) => { setConfirm(e.target.value); setError(""); }}
                  suppressHydrationWarning
                />
                <button type="button" className="auth-password-toggle" onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? "Masquer le mot de passe" : "Afficher le mot de passe"}>
                  {showConfirm ? <IoEyeOutline aria-hidden="true" /> : <IoEyeOffOutline aria-hidden="true" />}
                </button>
              </span>
            </label>

            {password.length > 0 && (
              <span className="auth-checks">
                {checks.map((c) => (
                  <span key={c.label} className={`auth-check${c.ok ? " ok" : ""}`}>
                    {c.ok ? <IoCheckmarkCircle aria-hidden="true" /> : <IoEllipseOutline aria-hidden="true" />}
                    {c.label}
                  </span>
                ))}
              </span>
            )}
            {confirm.length > 0 && password !== confirm && (
              <p className="auth-error" role="alert"><IoWarningOutline aria-hidden="true" /><span>Les deux mots de passe ne sont pas identiques.</span></p>
            )}
            {error && <p className="auth-error" role="alert"><IoWarningOutline aria-hidden="true" /><span>{error}</span></p>}

            <button className="button auth-submit auth-modal-btn" type="submit" disabled={!pwdValid || busy}>
              {busy ? <span className="auth-btn-spinner" /> : "Enregistrer le nouveau mot de passe"}
            </button>
          </form>
        )}

        {step === 4 && (
          <div className="auth-forgot-sent">
            <div className="auth-modal-icon ok"><IoCheckmarkCircle aria-hidden="true" /></div>
            <p className="auth-modal-sub" style={{ fontSize: 17, fontWeight: 700 }}>✅ Mot de passe modifié</p>
            <button
              type="button"
              className="button auth-submit auth-modal-btn"
              onClick={() => { onClose(); router.push("/login?reset=1"); }}
            >
              Se connecter
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
