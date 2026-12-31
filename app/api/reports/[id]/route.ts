import { NextResponse } from "next/server";
import { ensureReportsTable, getPool } from "@/lib/db";
import { hasReportSession } from "@/lib/report-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await hasReportSession())) return NextResponse.json({ error: "请先登录报告中心" }, { status: 401 });
  try {
    const { id } = await context.params;
    await ensureReportsTable();
    const result = await getPool().query("DELETE FROM datainsight_reports WHERE id=$1", [id]);
    if (!result.rowCount) return NextResponse.json({ error: "报告不存在" }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Report delete error", error);
    return NextResponse.json({ error: "删除失败，请检查数据库连接。" }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await hasReportSession())) return NextResponse.json({ error: "请先登录报告中心" }, { status: 401 });
  try {
    const { publisher } = await request.json();
    if (!["BNEF", "Infolink", "SNE Research", "Mobility Global"].includes(publisher)) return NextResponse.json({ error: "请选择四个研究机构之一" }, { status: 400 });
    const { id } = await context.params;
    await ensureReportsTable();
    const result = await getPool().query("UPDATE datainsight_reports SET publisher=$1 WHERE id=$2 AND category='research'", [publisher, id]);
    if (!result.rowCount) return NextResponse.json({ error: "行研报告不存在" }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Update research topic", error);
    return NextResponse.json({ error: "保存主题失败" }, { status: 500 });
  }
}
