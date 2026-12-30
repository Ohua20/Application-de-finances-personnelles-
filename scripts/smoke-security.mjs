import assert from "node:assert/strict";

const base = process.argv[2] || "http://localhost:3100";
const admin = process.argv[3] === "admin";
const post = (path, body, headers = {}) => fetch(base + path, {
  method: "POST",
  headers: { "Content-Type": "application/json", ...headers },
  body: JSON.stringify(body),
  redirect: "manual",
});

const home = await fetch(base);
assert.equal(home.headers.get("x-content-type-options"), "nosniff");
assert.equal(home.headers.get("x-frame-options"), "DENY");
assert.match(home.headers.get("content-security-policy") || "", /frame-ancestors 'none'/);
assert.equal((await post("/api/auth/sign-out", {}, { Origin: "https://untrusted.example" })).status, 403);
assert.equal((await post("/api/auth/sign-out", {}, { Cookie: "test=1" })).status, 403);
assert.equal((await post("/api/auth/sign-out", "x".repeat(140000), { Origin: base })).status, 413);
assert.equal((await post("/api/auth/request-password-reset", {}, { Origin: base })).status, 404);
if (admin) {
  assert.equal((await fetch(base + "/api/admin/users")).status, 401);
  assert.equal((await post("/api/otp/request", {}, { Origin: base })).status, 401);
} else {
  assert.equal((await fetch(base + "/api/budgets")).status, 401);
  assert.equal((await post("/api/password-reset/verify", { email: "invalid", code: "000000" }, { Origin: base })).status, 400);
  assert.equal((await post("/api/password-reset/request", { email: "invalid" }, { Origin: base })).status, 200);
}
console.log("Contrôles de sécurité HTTP réussis.");
