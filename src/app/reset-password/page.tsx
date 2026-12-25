"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { IoArrowBackOutline, IoCheckmarkCircle, IoEyeOffOutline, IoEyeOutline, IoLockClosedOutline } from "react-icons/io5";
import { authClient } from "@/lib/auth-client";

function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (password !== confirm) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }
    if (!token) {
      setError("Lien de réinitialisation invalide. Refais une demande depuis la page de connexion.");
      return;
    }
    setBusy(true);
    try {
      const result = await authClient.resetPassword({ newPassword: password, token });
      if (result.error) {
        setError(result.error.message || "Ce lien est invalide ou a expiré.");
        return;
      }
      setDone(true);
    } catch {
      setError("Impossible de joindre le serveur. Vérifiez votre connexion.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-card auth-enter-late auth-register">
      {done ? (
        <div className="auth-card-top">
          <div className="auth-modal-icon ok" style={{ margin: "0 auto 14px" }}><IoCheckmarkCircle aria-hidden="true" /></div>
          <h1>Mot de passe mis à jour</h1>
          <p>Tu peux maintenant te connecter avec ton nouveau mot de passe.</p>
        </div>
      ) : !token ? (
        <div className="auth-card-top">
          <div className="auth-mark"><IoLockClosedOutline aria-hidden="true" /></div>
          <h1>Lien invalide</h1>
          <p>Ce lien de réinitialisation est incomplet ou a expiré.</p>
        </div>
      ) : (
        <>
          <div className="auth-card-top">
            <div className="auth-mark"><IoLockClosedOutline aria-hidden="true" /></div>
            <div className="eyebrow">NOUVEAU MOT DE PASSE</div>
            <h1>Choisis ton nouveau mot de passe</h1>
          </div>
          <form className="auth-form" onSubmit={submit}>
            <label className="auth-password-field">Nouveau mot de passe
              <span className="auth-input-wrap">
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="8 caractères minimum"
                  minLength={8}
                  value={password}
                  onChange={(event) => { setPassword(event.target.value); setError(""); }}
                  required
                  suppressHydrationWarning
                />
                <button type="button" className="auth-password-toggle" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}>
                  {showPassword ? <IoEyeOffOutline aria-hidden="true" /> : <IoEyeOutline aria-hidden="true" />}
                </button>
              </span>
            </label>
            <label>Confirme le mot de passe
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Répète ton mot de passe"
                minLength={8}
                value={confirm}
                onChange={(event) => { setConfirm(event.target.value); setError(""); }}
                required
                suppressHydrationWarning
              />
            </label>
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button className="button auth-submit" type="submit" disabled={busy}>
              <span>{busy ? "Un instant…" : "Réinitialiser"}</span><b>→</b>
            </button>
          </form>
        </>
      )}
      <div className="auth-switch"><Link href="/login">Retour à la connexion</Link></div>
    </section>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="auth-page">
      <div className="auth-decor auth-decor-one" /><div className="auth-decor auth-decor-two" />
      <header className="auth-topbar auth-enter">
        <Link href="/login" className="auth-back" aria-label="Retour à la connexion"><IoArrowBackOutline aria-hidden="true" /></Link>
        <Link href="/" className="auth-brand"><span className="brand-mark">a</span><span>Ani<span className="brand-light">Budget</span></span></Link>
      </header>
      <Suspense fallback={null}>
        <ResetPasswordForm />
      </Suspense>
      <div className="auth-footer"><span>ANIBUDGET</span><i>·</i><span>Ton argent. Tes choix. Tes projets.</span></div>
    </main>
  );
}
