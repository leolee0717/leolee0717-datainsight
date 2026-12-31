import { createHash, createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const COOKIE = "di_report_session";
export type ReportRole = "viewer" | "admin";
function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters");
  return value;
}
function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}
export function samePassword(a: string, b: string) {
  return timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
}
// Bind administrator sessions to the currently configured administrator password.
function adminKey() {
  const admin = process.env.REPORTS_ADMIN_PASSWORD;
  const viewer = process.env.REPORTS_ACCESS_PASSWORD;
  if (!admin || (viewer && samePassword(admin, viewer))) return null;
  return sign("report-admin:" + admin);
}
export function createSession(role: ReportRole) {
  const key = role === "admin" ? adminKey() : null;
  if (role === "admin" && !key) throw new Error("Administrator password is not separately configured");
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + 7 * 24 * 60 * 60 * 1000, role, ...(key ? { adminKey: key } : {}) })).toString("base64url");
  return payload + "." + sign(payload);
}
export function sessionRole(token?: string): ReportRole | null {
  if (!token || token.length > 4096) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [payload, signature] = parts;
    if (!payload || !signature) return null;
    const expected = sign(payload);
    const a = Buffer.from(signature), b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof data.exp !== "number" || data.exp <= Date.now()) return null;
    if (data.role === "admin") {
      const key = adminKey();
      return key && typeof data.adminKey === "string" && samePassword(data.adminKey, key) ? "admin" : null;
    }
    // Existing signed sessions have no role and remain read-only.
    return data.role === undefined || data.role === "viewer" ? "viewer" : null;
  } catch { return null; }
}
export async function getReportRole() {
  const jar = await cookies();
  return sessionRole(jar.get(COOKIE)?.value);
}
export async function hasReportSession() {
  return (await getReportRole()) !== null;
}
export async function requireReportAdmin() {
  const role = await getReportRole();
  if (!role) return NextResponse.json({ error: "请先登录报告中心" }, { status: 401 });
  if (role !== "admin") return NextResponse.json({ error: "仅管理员可以上传、编辑或删除报告" }, { status: 403 });
  return null;
}
export const reportCookieName = COOKIE;
