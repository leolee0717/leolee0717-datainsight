import { NextRequest, NextResponse } from "next/server";
import { createSession, reportCookieName } from "@/lib/report-session";

export async function POST(request: NextRequest) {
  const password = process.env.REPORTS_ACCESS_PASSWORD;
  if (!password || !process.env.SESSION_SECRET) {
    return NextResponse.json({ error: "请先在 Railway 配置 REPORTS_ACCESS_PASSWORD 和 SESSION_SECRET。" }, { status: 503 });
  }
  const body = await request.json().catch(() => ({}));
  if (String(body.password || "") !== password) return NextResponse.json({ error: "密码不正确" }, { status: 401 });
  const response = NextResponse.json({ success: true });
  response.cookies.set(reportCookieName, createSession(), {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/", maxAge: 7 * 24 * 60 * 60
  });
  return response;
}
