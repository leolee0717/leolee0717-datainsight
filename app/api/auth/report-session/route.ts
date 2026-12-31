import { NextResponse } from "next/server";
import { hasReportSession } from "@/lib/report-session";
export const dynamic = "force-dynamic";
export async function GET() {
  return NextResponse.json({ authenticated: await hasReportSession() });
}
