export const rankingCategories = [
  { id: "power", label: "动力" },
  { id: "storage", label: "储能" },
  { id: "tier1", label: "Tier1" }
] as const;
export type RankingCategory = (typeof rankingCategories)[number]["id"];
export function isRankingCategory(value: unknown): value is RankingCategory {
  return rankingCategories.some(v => v.id === value);
}
export const rankingLabel = (category: RankingCategory) => rankingCategories.find(v => v.id === category)!.label;

export type RankingData = {
  fileName: string;
  headers: string[];
  rows: string[][];
  nameIndex: number;
  metricIndex: number;
  updatedAt?: string;
};
export const MAX_RANKING_BYTES = 1024 * 1024;
export const MAX_RANKING_ROWS = 5000;
export function metricValue(value: string): number | null {
  const text = value.trim();
  if (!text || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+|\d{1,3}(?:,\d{3})+(?:\.\d+)?)(?:[eE][+-]?\d+)?$/.test(text)) return null;
  const number = Number(text.replace(/,/g, ""));
  return Number.isFinite(number) ? number : null;
}
export function numericColumns(data: Pick<RankingData, "headers" | "rows">): number[] {
  return data.headers.map((_, i) => i).filter(i => data.rows.some(row => row[i].trim() !== "") && data.rows.every(row => row[i].trim() === "" || metricValue(row[i]) !== null));
}
export function validateRankingData(value: unknown): RankingData {
  if (!value || typeof value !== "object") throw new Error("榜单数据无效。");
  const data = value as Partial<RankingData>;
  if (typeof data.fileName !== "string" || !data.fileName.trim() || data.fileName.length > 240) throw new Error("文件名称无效。");
  if (!Array.isArray(data.headers) || data.headers.length < 2 || data.headers.length > 35 || data.headers.some(v => typeof v !== "string" || !v.trim() || v.length > 120) || new Set(data.headers).size !== data.headers.length) throw new Error("CSV 需要 2–35 个非空且不重复的列名。");
  const width = data.headers.length;
  if (!Array.isArray(data.rows) || !data.rows.length || data.rows.length > MAX_RANKING_ROWS ||
    data.rows.some(row => !Array.isArray(row) || row.length !== width || row.some(v => typeof v !== "string" || v.length > 2000))) throw new Error("CSV 需要 1–5000 行有效数据，每行列数应与表头一致。");
  const nameIndex = data.nameIndex, metricIndex = data.metricIndex;
  if (typeof nameIndex !== "number" || !Number.isInteger(nameIndex) || nameIndex < 0 || nameIndex >= width ||
    typeof metricIndex !== "number" || !Number.isInteger(metricIndex) || metricIndex < 0 || metricIndex >= width || nameIndex === metricIndex) throw new Error("请选择不同的名称列与排名指标列。");
  if (data.rows.some(row => !row[nameIndex].trim())) throw new Error("名称列不能有空值。");
  if (!numericColumns({headers: data.headers, rows: data.rows}).includes(metricIndex)) throw new Error("排名指标列须为数值，允许留空；单位请写在表头。");
  return { fileName: data.fileName.trim(), headers: data.headers, rows: data.rows, nameIndex, metricIndex };
}
export function rankRows(data: RankingData, metricIndex = data.metricIndex) {
  const ranked = data.rows.map((row, index) => ({ row, index, value: metricValue(row[metricIndex]) })).sort((a, b) =>
    a.value === null ? (b.value === null ? a.index - b.index : 1) :
      b.value === null ? -1 : b.value - a.value || a.index - b.index);
  let last: number | null = null, rank = 0;
  return ranked.map((entry, i) => {
    if (entry.value === null) return { ...entry, rank: null };
    if (entry.value !== last) rank = i + 1;
    last = entry.value;
    return { ...entry, rank };
  });
}
