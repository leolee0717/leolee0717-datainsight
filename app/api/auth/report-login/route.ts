import { NextRequest, NextResponse } from "next/server";
import { createSession, reportCookieName, samePassword, type ReportRole } from "@/lib/report-session";

export async function POST(request: NextRequest) {
  const viewerPassword = process.env.REPORTS_ACCESS_PASSWORD;
  const adminPassword = process.env.REPORTS_ADMIN_PASSWORD;
  if ((!viewerPassword && !adminPassword) || (process.env.SESSION_SECRET?.length ?? 0) < 32) {
    return NextResponse.json({ error: "请先在 Railway 配置报告访问密码和 SESSION_SECRET。" }, { status: 503 });
  }
  const body = await request.json().catch(() => null);
  const password = body?.password;
  if (typeof password !== "string" || !password || password.length > 4096) return NextResponse.json({ error: "密码不正确" }, { status: 401 });
  let role: ReportRole | null = null;
  // The same password can never authenticate an administrator and a viewer.
  if (viewerPassword && samePassword(password, viewerPassword)) role = "viewer";
  else if (adminPassword && samePassword(password, adminPassword)) role = "admin";
  if (!role) return NextResponse.json({ error: "密码不正确" }, { status: 401 });
  const response = NextResponse.json({ success: true, role }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(reportCookieName, createSession(role), {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/", maxAge: 7 * 24 * 60 * 60
  });
  return response;
}
