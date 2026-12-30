import Link from "next/link";

export default function ResetPasswordPage() {
  return (
    <main className="auth-page">
      <section className="auth-card auth-register">
        <div className="auth-card-top">
          <h1>Lien de réinitialisation invalide</h1>
          <p>Retourne à la connexion et demande un nouveau code pour modifier ton mot de passe.</p>
          <Link className="auth-submit" href="/login">Retour à la connexion</Link>
        </div>
      </section>
    </main>
  );
}
