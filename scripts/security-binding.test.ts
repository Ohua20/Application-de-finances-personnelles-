import test from "node:test";
import assert from "node:assert/strict";
import { matchesVerificationCookie, verificationCookie } from "../src/lib/email-verification-binding";
import { codeDigest, hashEquals, isPasswordAllowed } from "../src/lib/password-reset";

test("la vérification est liée à l’adresse et au navigateur", () => {
  const cookie = verificationCookie("alice@example.com").split(";")[0];
  const request = (email: string, value = cookie) => {
    // Le jeton synthétique teste uniquement la liaison. Better Auth vérifie sa signature séparément.
    const payload = Buffer.from(JSON.stringify({ email })).toString("base64url");
    return new Request("https://example.com/api/auth/verify-email?token=" + encodeURIComponent("x." + payload + ".x"),
      { headers: { cookie: value } });
  };
  assert.equal(matchesVerificationCookie(request("alice@example.com")), true);
  assert.equal(matchesVerificationCookie(request("bob@example.com")), false);
  assert.equal(matchesVerificationCookie(request("alice@example.com", "")), false);
  assert.equal(matchesVerificationCookie(request("alice@example.com", cookie + "0")), false);
});

test("les codes sont liés à l’adresse et les mots de passe sont bornés", () => {
  const digest = codeDigest("alice@example.com", "123456");
  assert.equal(hashEquals(digest, "alice@example.com", "123456"), true);
  assert.equal(hashEquals(digest, "bob@example.com", "123456"), false);
  assert.equal(hashEquals(digest, "alice@example.com", "123457"), false);
  assert.equal(isPasswordAllowed("Exemple!123"), true);
  assert.equal(isPasswordAllowed("a".repeat(129)), false);
});
