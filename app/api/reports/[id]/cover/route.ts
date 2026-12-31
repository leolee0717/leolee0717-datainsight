import { NextResponse } from "next/server";
import { getPool, ensureReportsTable } from "@/lib/db";
import { hasReportSession } from "@/lib/report-session";
import { decodeCover } from "@/lib/report-cover";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await hasReportSession())) return NextResponse.json({ error: "请先登录报告中心" }, { status: 401 });
  try {
    const { id } = await context.params;
    await ensureReportsTable();
    const { rows } = await getPool().query("SELECT cover_data, cover_mime_type FROM datainsight_reports WHERE id=$1 AND category='research' AND cover_data IS NOT NULL", [id]);
    const row = rows[0];
    if (!row) return NextResponse.json({ error: "暂无封面" }, { status: 404 });
    if (!["image/png", "image/jpeg", "image/webp"].includes(row.cover_mime_type)) return NextResponse.json({ error: "封面格式无效" }, { status: 404 });
    return new NextResponse(row.cover_data, { headers: { "Content-Type": row.cover_mime_type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch (error) {
    console.error("Read research cover", error);
    return NextResponse.json({ error: "无法读取封面" }, { status: 500 });
  }
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await hasReportSession())) return NextResponse.json({ error: "请先登录报告中心" }, { status: 401 });
  try {
    const { id } = await context.params;
    const body = await request.json();
    let cover: ReturnType<typeof decodeCover>;
    try { cover = decodeCover(body.cover); }
    catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "封面无效" }, { status: 400 }); }
    if (!cover) return NextResponse.json({ error: "请选择封面图片" }, { status: 400 });
    await ensureReportsTable();
    const result = await getPool().query("UPDATE datainsight_reports SET cover_data=$1,cover_mime_type=$2 WHERE id=$3 AND category='research'", [cover.data, cover.mime, id]);
    if (!result.rowCount) return NextResponse.json({ error: "行研报告不存在" }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Update research cover", error);
    return NextResponse.json({ error: "保存封面失败" }, { status: 500 });
  }
}
