import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(rel: string) {
  return readFileSync(resolve(process.cwd(), rel), "utf8");
}

const profileActionsSource = readSource("src/app/app/profile/actions.ts");
const profilePageSource = readSource("src/app/app/profile/page.tsx");
const accountSecurityCardSource = readSource("src/app/app/profile/AccountSecurityCard.tsx");

test("changePassword enforces email-password provider restriction server-side", () => {
  assert.match(profileActionsSource, /app_metadata/);
  assert.match(profileActionsSource, /providers|provider/);
  assert.match(profileActionsSource, /only available for email\/password accounts/i);
});

test("linked email identities still count as password-capable server-side", () => {
  assert.match(profileActionsSource, /providers\.(some|includes)\(/);
  assert.doesNotMatch(profileActionsSource, /providers\.every\(/);
});

test("profile page derives canChangePassword and passes it to AccountSecurityCard", () => {
  assert.match(profilePageSource, /canChangePassword/);
  assert.match(profilePageSource, /<AccountSecurityCard[^>]*canChangePassword=/);
});

test("profile page keeps password UI for accounts that include email among linked providers", () => {
  assert.match(profilePageSource, /providers\.(some|includes)\(/);
  assert.doesNotMatch(profilePageSource, /providers\.every\(/);
});

test("AccountSecurityCard uses canChangePassword to gate Change Password UI", () => {
  assert.match(accountSecurityCardSource, /canChangePassword/);
  assert.match(accountSecurityCardSource, /Google-authenticated accounts/i);
});
