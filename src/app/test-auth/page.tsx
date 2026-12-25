"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

// Page de test temporaire : à supprimer quand les vrais écrans seront faits.
export default function TestAuthPage() {
  const { data: session, isPending } = authClient.useSession();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  async function signUp() {
    setMessage("");
    const nameParts = name.trim().split(/\s+/);
    const firstName = nameParts[0] || "Test";
    const lastName = nameParts.slice(1).join(" ") || "AniBudget";
    const username = (email.split("@")[0] || "testuser").toLowerCase().replace(/[^a-z0-9_.]/g, "").slice(0, 50).padEnd(3, "x");
    const { error } = await authClient.signUp.email({ name: `${firstName} ${lastName}`, firstName, lastName, username, email, password });
    setMessage(error ? `Erreur : ${error.message}` : "Compte créé et connecté.");
  }

  async function signIn() {
    setMessage("");
    const { error } = await authClient.signIn.email({ email, password });
    setMessage(error ? `Erreur : ${error.message}` : "Connexion réussie.");
  }

  async function signOut() {
    await authClient.signOut();
    setMessage("Déconnecté.");
  }

  const field =
    "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-neutral-900";
  const button = "rounded-lg bg-[#0F6E56] px-4 py-2 font-medium text-white";

  return (
    <main className="mx-auto max-w-md space-y-6 p-8">
      <h1 className="text-2xl font-bold">Test de l’authentification</h1>

      <section className="rounded-lg border border-neutral-300 p-4">
        <p className="font-medium">État de la session</p>
        {isPending ? (
          <p>Chargement…</p>
        ) : session ? (
          <p>
            Connecté : {session.user.name} ({session.user.email})
          </p>
        ) : (
          <p>Non connecté.</p>
        )}
      </section>

      <section className="space-y-3">
        <input
          className={field}
          placeholder="Nom"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          className={field}
          type="email"
          placeholder="E-mail"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          className={field}
          type="password"
          placeholder="Mot de passe (8 caractères minimum)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <div className="flex gap-3">
          <button className={button} onClick={signUp}>
            Créer le compte
          </button>
          <button className={button} onClick={signIn}>
            Se connecter
          </button>
          <button className={button} onClick={signOut}>
            Se déconnecter
          </button>
        </div>
        {message && <p className="text-sm">{message}</p>}
      </section>
    </main>
  );
}
