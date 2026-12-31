import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { ensureReportsTable, getPool } from "@/lib/db";
import { hasReportSession } from "@/lib/report-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!(await hasReportSession())) return NextResponse.json({ error: "请先登录报告中心" }, { status: 401 });
  try {
    await ensureReportsTable();
    const q = (request.nextUrl.searchParams.get("q") || "").trim();
    const type = (request.nextUrl.searchParams.get("type") || "").trim();
    const values: unknown[] = [];
    let where = "";
    if (q) { values.push("%" + q + "%"); where += ` AND (name ILIKE $1 OR description ILIKE $1 OR file_name ILIKE $1)`; }
    if (type) { values.push(type); where += ` AND mime_type = $${values.length}`; }
    const result = await getPool().query(
      `SELECT id, name, description, file_name, mime_type, file_size, created_at FROM datainsight_reports WHERE TRUE ${where} ORDER BY created_at DESC LIMIT 300`,
      values
    );
    return NextResponse.json({ reports: result.rows });
  } catch (error) {
    console.error("Report list error", error);
    return NextResponse.json({ error: "报告数据库尚未配置或暂时不可用，请检查 Railway 的 DATABASE_URL。" }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (!(await hasReportSession())) return NextResponse.json({ error: "请先登录报告中心" }, { status: 401 });
  try {
    const body = await request.json();
    const name = String(body.name || "").trim().slice(0, 180);
    const description = String(body.description || "").trim().slice(0, 1000);
    const fileName = String(body.fileName || "report").split(/[\\/]/).pop()!.slice(0, 240);
    const mimeType = String(body.mimeType || "application/octet-stream").slice(0, 150);
    const encoded = String(body.data || "");
    if (!name || !encoded) return NextResponse.json({ error: "报告名称和文件内容不能为空" }, { status: 400 });
    if (encoded.length > 16 * 1024 * 1024) return NextResponse.json({ error: "文件过大，单个文件上限为 12 MB" }, { status: 413 });
    const data = Buffer.from(encoded, "base64");
    if (!data.length || data.length > 12 * 1024 * 1024) return NextResponse.json({ error: "文件为空或超过 12 MB" }, { status: 413 });
    await ensureReportsTable();
    const id = randomUUID();
    await getPool().query(
      "INSERT INTO datainsight_reports (id,name,description,file_name,mime_type,file_size,file_data) VALUES ($1,$2,$3,$4,$5,$6,$7)",
      [id, name, description, fileName, mimeType, data.length, data]
    );
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    console.error("Report upload error", error);
    return NextResponse.json({ error: "保存失败，请检查数据库连接和文件格式。" }, { status: 500 });
  }
}
