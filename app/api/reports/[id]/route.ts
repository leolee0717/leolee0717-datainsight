import { NextResponse } from "next/server";
import { ensureReportsTable, getPool } from "@/lib/db";
import { requireReportAdmin } from "@/lib/report-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = await requireReportAdmin();
  if (denied) return denied;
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
  const denied = await requireReportAdmin();
  if (denied) return denied;
  try {
    const { publisher, author, reportType } = await request.json();
    if (publisher !== undefined && !["行研部门", "BNEF", "Infolink", "SNE Research", "Mobility Global"].includes(publisher)) return NextResponse.json({ error: "请选择行研部门或三方研究机构" }, { status: 400 });
    if ((author !== undefined && typeof author !== "string") || (reportType !== undefined && typeof reportType !== "string")) return NextResponse.json({ error: "报告分类信息无效" }, { status: 400 });
    const { id } = await context.params;
    await ensureReportsTable();
    const result = await getPool().query("UPDATE datainsight_reports SET publisher=COALESCE($1,publisher), author=COALESCE($2,author), report_type=COALESCE($3,report_type) WHERE id=$4 AND category='research'", [publisher ?? null, author?.trim().slice(0,180) ?? null, reportType?.trim().slice(0,120) ?? null, id]);
    if (!result.rowCount) return NextResponse.json({ error: "市场报告不存在" }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Update research topic", error);
    return NextResponse.json({ error: "保存主题失败" }, { status: 500 });
  }
}
