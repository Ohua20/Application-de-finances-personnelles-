import test from "node:test";
import assert from "node:assert/strict";
import { codeDigest, hashEquals, isPasswordAllowed } from "../src/lib/password-reset";

test("les codes sont liés à l’adresse et les mots de passe sont bornés", () => {
  const digest = codeDigest("alice@example.com", "123456");
  assert.equal(hashEquals(digest, "alice@example.com", "123456"), true);
  assert.equal(hashEquals(digest, "bob@example.com", "123456"), false);
  assert.equal(hashEquals(digest, "alice@example.com", "123457"), false);
  assert.equal(isPasswordAllowed("Exemple!123"), true);
  assert.equal(isPasswordAllowed("a".repeat(129)), false);
});
