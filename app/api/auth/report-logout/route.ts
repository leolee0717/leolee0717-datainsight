import { NextResponse } from "next/server";
import { reportCookieName } from "@/lib/report-session";
export async function POST() {
  const response = NextResponse.json({ success: true });
  response.cookies.set(reportCookieName, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}
