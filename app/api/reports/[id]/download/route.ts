import { NextResponse } from "next/server";
import { ensureReportsTable, getPool } from "@/lib/db";
import { hasReportSession } from "@/lib/report-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await hasReportSession())) return NextResponse.json({ error: "请先登录报告中心" }, { status: 401 });
  try {
    const { id } = await context.params;
    await ensureReportsTable();
    const result = await getPool().query("SELECT file_name,mime_type,file_data FROM datainsight_reports WHERE id=$1", [id]);
    if (!result.rows.length) return NextResponse.json({ error: "报告不存在" }, { status: 404 });
    const row = result.rows[0];
    const safeName = String(row.file_name).replace(/[\r\n"]/g, "_");
    return new NextResponse(row.file_data, {
      headers: {
        "Content-Type": row.mime_type || "application/octet-stream",
        "Content-Length": String(row.file_data.length),
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(safeName)}`,
        "Cache-Control": "private, no-store"
      }
    });
  } catch (error) {
    console.error("Report download error", error);
    return NextResponse.json({ error: "下载失败，请检查数据库连接。" }, { status: 500 });
  }
}
