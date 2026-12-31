import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { getReportRole } from "@/lib/report-session";
import { isRankingCategory, MAX_RANKING_BYTES, validateRankingData } from "@/lib/rankings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const state = globalThis as unknown as { rankingsTableReady?: Promise<unknown> };
async function ensureRankingsTable() {
  if (!state.rankingsTableReady) {
    state.rankingsTableReady = getPool().query(`
      CREATE TABLE IF NOT EXISTS datainsight_rankings (
        category TEXT PRIMARY KEY CHECK (category IN ('power', 'storage', 'tier1')),
        dataset JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `).catch(error => { state.rankingsTableReady = undefined; throw error; });
  }
  await state.rankingsTableReady;
}
const reply = (data: unknown, status = 200) => NextResponse.json(data, {status, headers: {"Cache-Control": "no-store"}});

export async function GET(request: NextRequest) {
  if (!(await getReportRole())) return reply({error:"请先登录平台。"}, 401);
  const category = request.nextUrl.searchParams.get("category");
  if (!isRankingCategory(category)) return reply({error:"无效的榜单分类。"}, 400);
  try {
    await ensureRankingsTable();
    const result = await getPool().query("SELECT dataset, updated_at FROM datainsight_rankings WHERE category = $1", [category]);
    const row = result.rows[0];
    return reply({data: row ? {...row.dataset, updatedAt: row.updated_at} : null});
  } catch (error) {
    console.error("Ranking list error", error);
    return reply({error:"榜单数据库暂时不可用，请检查数据库连接。"}, 503);
  }
}

export async function PUT(request: NextRequest) {
  const role = await getReportRole();
  if (!role) return reply({error:"请先登录平台。"}, 401);
  if (role !== "admin") return reply({error:"仅管理员可更新榜单。"}, 403);
  const category = request.nextUrl.searchParams.get("category");
  if (!isRankingCategory(category)) return reply({error:"无效的榜单分类。"}, 400);
  let data: ReturnType<typeof validateRankingData>;
  try {
    if (Number(request.headers.get("content-length") || 0) > MAX_RANKING_BYTES) return reply({error:"榜单数据不得超过 1 MB。"}, 413);
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > MAX_RANKING_BYTES) return reply({error:"榜单数据不得超过 1 MB。"}, 413);
    data = validateRankingData(JSON.parse(raw));
  } catch (error) {
    return reply({error:error instanceof Error ? error.message : "CSV 数据无效。"}, 400);
  }
  try {
    await ensureRankingsTable();
    const result = await getPool().query(
      "INSERT INTO datainsight_rankings(category,dataset) VALUES($1,$2::jsonb) ON CONFLICT(category) DO UPDATE SET dataset=EXCLUDED.dataset, updated_at=NOW() RETURNING updated_at",
      [category, JSON.stringify(data)]
    );
    return reply({data: {...data, updatedAt: result.rows[0].updated_at}});
  } catch (error) {
    console.error("Ranking update error", error);
    return reply({error:"保存失败，请检查数据库连接。"}, 503);
  }
}
