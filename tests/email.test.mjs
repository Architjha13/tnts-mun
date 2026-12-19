import { strict as assert } from "node:assert";
import test from "node:test";
import {
  canonicalOrigin,
  publicOrigin,
  emailRedirect,
  readChallenge,
} from "../lib/redirects.ts";
import { completeConfirmation } from "../lib/confirmation.ts";
import { roles } from "../lib/model.ts";
import { communityUrls } from "../lib/media.ts";
import { readFileSync } from "node:fs";
import sharp from "sharp";

test("Email redirects never fall back to local dev or to a URL with credentials or a path", () => {
  for (const invalid of [
    undefined,
    "",
    "http://localhost:3000",
    "https://localhost",
    "https://127.0.0.1",
    "https://[::1]",
    "https://host.local",
    "https://sub.localhost",
    "https://name@domain.org",
    "https://tn.ts/foo",
    "//tn.ts",
    "https://tn.ts?redirect=bad",
    "file:///test",
  ]) {
    assert.equal(publicOrigin(invalid), canonicalOrigin);
  }
  assert.equal(publicOrigin("https://summit.org/"), "https://summit.org");
  const origin = publicOrigin(process.env.NEXT_PUBLIC_SITE_URL);
  assert.equal(emailRedirect(), origin + "/auth/callback");
  assert.equal(emailRedirect(true), origin + "/auth/recovery");
});
const hash = "a".repeat(64);
const parse = (q, recovery = false) =>
  readChallenge(new URLSearchParams(q), recovery);
test("Invalid, expired, conflicting and cross-flow email links are rejected", () => {
  for (const q of [
    "",
    "code=",
    "code=a&error=expired",
    "code=a&code=b",
    "error_code=otp_expired",
    "code=a&token_hash=" + hash,
    "code=a%20b",
    "token_hash=bad&type=email",
    "token_hash=" + hash + "&type=recovery",
    "token_hash=" + hash + "&type=invite",
    "token_hash=" + hash + "&type=email&type=signup",
  ])
    assert.equal(parse(q), null);
  assert.equal(parse("token_hash=" + hash + "&type=email", true), null);
});
function fixture(role, ok = true) {
  const actions = [];
  const result = ok
    ? { data: { session: {}, user: { id: "verified-account" } }, error: null }
    : { data: { session: null, user: null }, error: { code: "expired" } };
  const db = {
    auth: {
      exchangeCodeForSession(code) {
        actions.push(code);
        return result;
      },
      verifyOtp(input) {
        actions.push(input);
        return result;
      },
    },
    from(table) {
      assert.equal(table, "profiles");
      return this;
    },
    select(field) {
      assert.equal(field, "role");
      return this;
    },
    eq(field, id) {
      assert.equal(field, "id");
      actions.push(id);
      return this;
    },
    single() {
      return { data: role ? { role } : null, error: role ? null : {} };
    },
  };
  return { db, actions };
}
test("PKCE routes all four roles by verified account ID, ignoring client-supplied destinations", async () => {
  for (const role of roles) {
    const { db, actions } = fixture(role);
    const params = parse(
      "code=one-time-code&role=admin&next=https://bad.invalid&id=other",
    );
    assert.equal(
      await completeConfirmation(db, params, false, roles),
      "/dashboard/" + role,
    );
    assert.deepEqual(actions, ["one-time-code", "verified-account"]);
  }
});
test("Email and recovery hashes use verifyOtp and separate fixed destinations", async () => {
  for (const type of ["email", "signup", "recovery"]) {
    const recovery = type === "recovery";
    const params = parse("token_hash=" + hash + "&type=" + type, recovery);
    const { db, actions } = fixture("delegate");
    assert.equal(
      await completeConfirmation(db, params, recovery, roles),
      recovery ? "/reset-password" : "/dashboard/delegate",
    );
    assert.deepEqual(actions, [
      { type, token_hash: hash },
      ...(recovery ? [] : ["verified-account"]),
    ]);
  }
});
test("Failed exchange never queries profiles, missing or unknown role never grants a dashboard", async () => {
  const { db, actions } = fixture("admin", false);
  const params = parse("code=stale");
  assert.equal(await completeConfirmation(db, params, false, roles), null);
  assert.deepEqual(actions, ["stale"]);
  for (const invalid of [null, "superuser", "../outside"]) {
    assert.equal(
      await completeConfirmation(fixture(invalid).db, params, false, roles),
      "/auth/link-expired?flow=profile",
    );
  }
});
test("Both social areas use the supplied links and only enable an official community invite", () => {
  const urls = communityUrls("");
  assert.equal(
    urls[0].url,
    "https://www.instagram.com/tnts_mun?lqvp=ZDNlZDc0MzIxNw==",
  );
  assert.equal(
    urls[1].url,
    "https://www.linkedin.com/company/the-near-touch-summit",
  );
  for (const value of [
    "",
    "https://chat.whatsapp.com.evil.test/invite",
    "javascript:void(0)",
    "https://chat.whatsapp.com/",
  ])
    assert.equal(communityUrls(value)[2].url, null);
  const url = "https://chat.whatsapp.com/approved";
  assert.equal(communityUrls(url)[2].url, url);
});
test("Logo, favicon and both globe sizes are available", async () => {
  const logo = readFileSync("public/images/tnts-logo.webp");
  assert.equal((await sharp(logo).metadata()).format, "webp");
  assert(
    readFileSync("public/favicon.svg", "utf8").includes(
      logo.toString("base64"),
    ),
  );
  for (const file of ["globe", "globe-sm"]) {
    const { width, height } = await sharp(
      "public/images/" + file + ".webp",
    ).metadata();
    assert.equal(width, height);
  }
});
