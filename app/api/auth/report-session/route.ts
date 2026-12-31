import { NextResponse } from "next/server";
import { getReportRole } from "@/lib/report-session";
export const dynamic = "force-dynamic";
export async function GET() {
  const role = await getReportRole();
  return NextResponse.json({ authenticated: role !== null, role }, { headers: { "Cache-Control": "no-store" } });
}
