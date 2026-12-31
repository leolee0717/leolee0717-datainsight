// Run against a local test server with distinct passwords. No valid write is sent.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3099";
const viewerPassword = process.env.REPORTS_ACCESS_PASSWORD;
const adminPassword = process.env.REPORTS_ADMIN_PASSWORD;
const secret = process.env.SESSION_SECRET;
assert(viewerPassword && adminPassword && viewerPassword !== adminPassword && secret, "Set distinct test passwords and SESSION_SECRET");
const request = (path, method = "GET", cookie = "", body) => fetch(base + path, {
  method, headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
  ...(body !== undefined ? { body: JSON.stringify(body) } : {})
});
async function login(password, role) {
  const r = await request("/api/auth/report-login", "POST", "", { password });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).role, role);
  const cookie = r.headers.get("set-cookie")?.split(";")[0];
  assert(cookie);
  const session = await request("/api/auth/report-session", "GET", cookie);
  assert.deepEqual(await session.json(), { authenticated: true, role });
  return cookie;
}
const viewer = await login(viewerPassword, "viewer");
const admin = await login(adminPassword, "admin");
const id = "11111111-1111-4111-8111-111111111111";
const writes = [
  ["/api/reports", "POST", { category: "research" }],
  ["/api/rankings?category=power", "PUT", {}],
  ["/api/reports", "POST", { category: "general" }],
  ["/api/reports/" + id, "DELETE", undefined],
  ["/api/reports/" + id, "PATCH", { publisher: "BNEF" }],
  ["/api/reports/" + id + "/cover", "PUT", {}]
];
const legacyPayload = Buffer.from(JSON.stringify({ exp: Date.now() + 60000 })).toString("base64url");
const legacy = "di_report_session=" + legacyPayload + "." + createHmac("sha256", secret).update(legacyPayload).digest("base64url");
const forged = viewer.slice(0, viewer.lastIndexOf(".") + 1) + "invalid";
for (const [path, method, body] of writes) {
  for (const [cookie, expected] of [["", 401], [viewer, 403], [legacy, 403], [forged, 401]]) {
    assert.equal((await request(path, method, cookie, body)).status, expected, method + " " + path);
  }
}
// Deliberately invalid requests exercise validation without writing a report.
assert.equal((await request("/api/reports", "POST", admin, {})).status, 400);
assert.equal((await request("/api/reports/" + id, "PATCH", admin, { publisher: "Invalid" })).status, 400);
assert.equal((await request("/api/reports/" + id + "/cover", "PUT", admin, {})).status, 400);
assert.equal((await request("/api/reports", "GET")).status, 401);
assert.equal((await request("/api/rankings?category=power", "GET")).status, 401);
assert.equal((await request("/api/rankings?category=unknown", "GET", viewer)).status, 400);
assert.equal((await request("/api/rankings?category=power", "PUT", admin, {})).status, 400);
assert.equal((await request("/api/reports/" + id + "/download")).status, 401);
assert.equal((await request("/api/reports/" + id + "/cover")).status, 401);
const wrong = await request("/api/auth/report-login", "POST", "", { password: "invalid-password" });
assert.equal(wrong.status, 401);
console.log("PASS: viewer/admin roles, legacy and forged cookies, 6 guarded write requests, admin validation and unauthenticated reads.");
