// Vérifie la configuration avant d’initialiser l’authentification.
export function authSecurityConfig() {
  const secret = process.env.BETTER_AUTH_SECRET;
  const baseURL = process.env.BETTER_AUTH_URL;
  if (!secret || secret.length < 32 || !baseURL) {
    throw new Error("BETTER_AUTH_SECRET et BETTER_AUTH_URL doivent être configurés.");
  }
  const url = new URL(baseURL);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.username || url.password || url.search || url.hash || url.pathname !== "/" ||
      (url.protocol !== "https:" && !(url.protocol === "http:" && local))) {
    throw new Error("BETTER_AUTH_URL doit être une origine HTTPS ou localhost.");
  }
  return { secret, baseURL: url.origin };
}
