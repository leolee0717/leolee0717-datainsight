"use client";

import { useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer,
  Tooltip, XAxis, YAxis
} from "recharts";
import {
  Activity, ArrowDownToLine, BarChart3, CloudUpload, FileSpreadsheet,
  FileText, FolderOpen, LayoutDashboard, Plus, Search, Sparkles, Trash2,
  TrendingUp, X
} from "lucide-react";

type Row = Record<string, string | number>;
type SavedReport = { id: string; name: string; createdAt: string; summary: string; html: string };

const demo: Row[] = [
  { month: "1月", revenue: 128, cost: 82, orders: 920 },
  { month: "2月", revenue: 146, cost: 91, orders: 1040 },
  { month: "3月", revenue: 139, cost: 88, orders: 980 },
  { month: "4月", revenue: 175, cost: 103, orders: 1210 },
  { month: "5月", revenue: 192, cost: 112, orders: 1390 },
  { month: "6月", revenue: 218, cost: 126, orders: 1580 },
  { month: "7月", revenue: 207, cost: 121, orders: 1490 },
  { month: "8月", revenue: 246, cost: 139, orders: 1770 }
];

const money = (n: number) => new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 1 }).format(n);
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export default function Home() {
  const [rows, setRows] = useState<Row[]>(demo);
  const [fileName, setFileName] = useState("示例业务数据.csv");
  const [active, setActive] = useState("overview");
  const [chartKey, setChartKey] = useState("revenue");
  const [reports, setReports] = useState<SavedReport[]>([]);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("已载入示例数据，可以上传自己的 CSV 文件开始分析。");
  const [showSave, setShowSave] = useState(false);
  const [reportName, setReportName] = useState("业务数据分析报告");
  const inputRef = useRef<HTMLInputElement>(null);

  const keys = useMemo(() => Object.keys(rows[0] || {}), [rows]);
  const numericKeys = useMemo(() => keys.filter(k => rows.some(r => typeof r[k] === "number" || (String(r[k] ?? "").trim() !== "" && Number.isFinite(Number(r[k]))))), [keys, rows]);
  const chartData = useMemo(() => rows.slice(0, 100).map((r, i) => ({
    ...r,
    label: String(r[keys.find(k => !numericKeys.includes(k)) || ""] ?? i + 1),
    ...Object.fromEntries(numericKeys.map(k => [k, Number(r[k]) || 0]))
  })), [rows, keys, numericKeys]);
  const selectedKey = numericKeys.includes(chartKey) ? chartKey : numericKeys[0];
  const total = selectedKey ? rows.reduce((s, r) => s + (Number(r[selectedKey]) || 0), 0) : 0;
  const average = rows.length ? total / rows.length : 0;
  const first = rows.length ? Number(rows[0][selectedKey] || 0) : 0;
  const last = rows.length ? Number(rows[rows.length - 1][selectedKey] || 0) : 0;
  const change = first ? ((last - first) / Math.abs(first)) * 100 : 0;

  function upload(file?: File) {
    if (!file) return;
    Papa.parse<Row>(file, {
      header: true, dynamicTyping: true, skipEmptyLines: true,
      complete: result => {
        const clean = result.data.filter(r => Object.values(r).some(v => v !== "" && v !== null && v !== undefined));
        if (!clean.length) { setNotice("文件中没有可读取的数据，请检查 CSV 格式。"); return; }
        setRows(clean); setFileName(file.name); setChartKey("");
        setNotice(`成功导入 ${clean.length} 行数据。`);
        setActive("overview");
      },
      error: err => setNotice("读取失败：" + err.message)
    });
  }

  function makeHtml(name: string): string {
    const headers = keys;
    const body = rows.slice(0, 500).map(r => "<tr>" + headers.map(k => "<td>" + escapeHtml(String(r[k] ?? "")) + "</td>").join("") + "</tr>").join("");
    return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>${escapeHtml(name)}</title>
    <style>body{font:15px Arial,sans-serif;margin:40px;color:#172033}h1{color:#142b55}p{color:#526078}.metric{display:inline-block;padding:16px 22px;background:#f2f5fa;border-radius:12px;margin:8px 8px 8px 0}table{border-collapse:collapse;width:100%;margin-top:24px}td,th{border:1px solid #dce3ed;padding:9px;text-align:left}th{background:#edf2f8}</style>
    <h1>${escapeHtml(name)}</h1><p>生成时间：${new Date().toLocaleString("zh-CN")} · 数据来源：${escapeHtml(fileName)}</p>
    <div class="metric"><b>数据行数</b><br>${rows.length}</div><div class="metric"><b>指标合计（${escapeHtml(selectedKey || "—")}）</b><br>${money(total)}</div><div class="metric"><b>平均值</b><br>${money(average)}</div><div class="metric"><b>首末期变化</b><br>${change.toFixed(1)}%</div>
    <h2>数据明细</h2><table><thead><tr>${headers.map(k => "<th>" + escapeHtml(k) + "</th>").join("")}</tr></thead><tbody>${body}</tbody></table><p>由 DataInsight 生成</p></html>`;
  }

  function saveReport() {
    const html = makeHtml(reportName);
    const item = { id: crypto.randomUUID(), name: reportName, createdAt: new Date().toLocaleString("zh-CN"), summary: `${rows.length} 行 · ${selectedKey || "未选择指标"}合计 ${money(total)}`, html };
    const next = [item, ...reports]; setReports(next); localStorage.setItem("datainsight-reports", JSON.stringify(next));
    setShowSave(false); setNotice("报告已保存到本浏览器，可在“报告库”中下载。");
  }

  function download(name: string, content: string, type = "text/html") {
    const blob = new Blob([content], { type: type + ";charset=utf-8" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
  }

  function exportCsv() {
    download("datainsight-data.csv", Papa.unparse(rows), "text/csv");
  }

  return <main className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-icon"><Activity size={21}/></div><div><b>DataInsight</b><small>DATA WORKSPACE</small></div></div>
      <div className="nav-label">工作空间</div>
      <button className={active === "overview" ? "nav active" : "nav"} onClick={() => setActive("overview")}><LayoutDashboard size={18}/> 数据总览</button>
      <button className={active === "explore" ? "nav active" : "nav"} onClick={() => setActive("explore")}><BarChart3 size={18}/> 数据探索</button>
      <button className={active === "reports" ? "nav active" : "nav"} onClick={() => setActive("reports")}><FolderOpen size={18}/> 报告库 <span className="count">{reports.length}</span></button>
      <div className="side-bottom"><div className="storage-icon"><CloudUpload size={18}/></div><b>本地工作区</b><p>当前版本将报告保存在本浏览器中。</p><span className="local-tag">LOCAL STORAGE</span></div>
    </aside>

    <section className="main">
      <header className="topbar"><div className="breadcrumb">工作空间 <span>/</span> {active === "reports" ? "报告库" : active === "explore" ? "数据探索" : "数据总览"}</div><div className="top-actions"><a className="button ghost" href="/reports">报告中心</a><button className="button ghost" onClick={() => inputRef.current?.click()}><CloudUpload size={16}/> 上传数据</button><button className="button primary" onClick={() => setShowSave(true)}><Plus size={16}/> 生成报告</button><input ref={inputRef} hidden type="file" accept=".csv,.tsv,text/csv" onChange={e => upload(e.target.files?.[0])}/></div></header>
      <div className="content">
        {active !== "reports" ? <>
          <div className="page-heading"><div><div className="eyebrow">DATA ANALYTICS / WORKSPACE</div><h1>{active === "explore" ? "数据探索" : "数据总览"}</h1><p>让数据更清晰，让决策更有依据。</p></div><button className="button outline" onClick={exportCsv}><ArrowDownToLine size={16}/> 导出 CSV</button></div>
          <div className="notice"><Sparkles size={16}/><span>{notice}</span><button onClick={() => setNotice("")}><X size={15}/></button></div>
          <div className="source-row"><div className="source-file"><div className="file-icon"><FileSpreadsheet size={19}/></div><div><b>{fileName}</b><small>{rows.length} 条记录 · {keys.length} 个字段</small></div></div><button className="text-button" onClick={() => inputRef.current?.click()}>更换数据文件</button></div>
          <div className="metrics">
            <div className="metric-card"><div className="metric-top">记录总数 <span className="metric-icon"><FileSpreadsheet size={17}/></span></div><strong>{money(rows.length)}</strong><small>当前数据集</small></div>
            <div className="metric-card"><div className="metric-top">指标合计 <span className="metric-icon"><Activity size={17}/></span></div><strong>{money(total)}</strong><small>{selectedKey || "暂无数值字段"}</small></div>
            <div className="metric-card"><div className="metric-top">平均值 <span className="metric-icon"><BarChart3 size={17}/></span></div><strong>{money(average)}</strong><small>按记录计算</small></div>
            <div className="metric-card"><div className="metric-top">首末期变化 <span className="metric-icon"><TrendingUp size={17}/></span></div><strong className={change >= 0 ? "positive" : "negative"}>{change >= 0 ? "+" : ""}{change.toFixed(1)}%</strong><small>首条记录至末条记录</small></div>
          </div>
          <div className="panel chart-panel"><div className="panel-heading"><div><h2>指标趋势</h2><p>选择数值字段，查看数据变化</p></div><select value={selectedKey || ""} onChange={e => setChartKey(e.target.value)}>{numericKeys.map(k => <option key={k} value={k}>{k}</option>)}</select></div>
            {numericKeys.length ? <div className="chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{top:10,right:12,left:0,bottom:0}}><defs><linearGradient id="fillData" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4678dc" stopOpacity={0.22}/><stop offset="95%" stopColor="#4678dc" stopOpacity={0.01}/></linearGradient></defs><CartesianGrid stroke="#edf0f5" vertical={false}/><XAxis dataKey="label" tickLine={false} axisLine={false} tick={{fill:"#8792a5",fontSize:12}}/><YAxis tickLine={false} axisLine={false} tick={{fill:"#8792a5",fontSize:12}}/><Tooltip contentStyle={{border:"1px solid #e5eaf1",borderRadius:10,boxShadow:"0 8px 24px #18243a12"}}/><Area type="monotone" dataKey={selectedKey} stroke="#4778d8" strokeWidth={2.5} fill="url(#fillData)" /></AreaChart></ResponsiveContainer></div> : <div className="empty">没有检测到数值字段，请上传包含数字列的 CSV 文件。</div>}
          </div>
          <div className="panel table-panel"><div className="panel-heading"><div><h2>数据预览</h2><p>展示前 10 条记录</p></div><span className="table-count">{rows.length} 条记录</span></div><div className="table-wrap"><table><thead><tr>{keys.map(k => <th key={k}>{k}</th>)}</tr></thead><tbody>{rows.slice(0,10).map((r,i)=><tr key={i}>{keys.map(k=><td key={k}>{String(r[k] ?? "—")}</td>)}</tr>)}</tbody></table></div></div>
        </> : <><div className="page-heading"><div><div className="eyebrow">YOUR DOCUMENTS</div><h1>报告库</h1><p>集中管理已生成的分析报告，并随时下载。</p></div><button className="button primary" onClick={() => {setActive("overview");setShowSave(true)}}><Plus size={16}/> 新建报告</button></div>
          <div className="search-box"><Search size={17}/><input placeholder="搜索报告名称或摘要..." value={query} onChange={e=>setQuery(e.target.value)}/></div>
          {reports.filter(r=>(r.name+" "+r.summary).toLowerCase().includes(query.toLowerCase())).length ? <div className="report-list">{reports.filter(r=>(r.name+" "+r.summary).toLowerCase().includes(query.toLowerCase())).map(r=><div className="report-card" key={r.id}><div className="report-file"><FileText size={21}/></div><div className="report-info"><b>{r.name}</b><small>{r.createdAt} · {r.summary}</small></div><button className="button outline small" onClick={()=>download(r.name+".html",r.html)}><ArrowDownToLine size={15}/> 下载</button><button className="icon-button" title="删除报告" onClick={()=>{const next=reports.filter(x=>x.id!==r.id);setReports(next);localStorage.setItem("datainsight-reports",JSON.stringify(next))}}><Trash2 size={16}/></button></div>)}</div> : <div className="empty-state"><div><FolderOpen size={28}/></div><h3>还没有保存的报告</h3><p>完成数据分析后，点击“生成报告”即可创建第一份报告。</p><button className="button primary" onClick={()=>{setActive("overview");setShowSave(true)}}>生成第一份报告</button></div>}
        </>}
        <footer>DataInsight <span>·</span> 数据分析与报告工作台 <span className="footer-right">当前数据仅保存在本地浏览器</span></footer>
      </div>
    </section>
    {showSave && <div className="modal-backdrop" onClick={()=>setShowSave(false)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><h2>生成分析报告</h2><p>报告将保存到本地报告库，并可下载为 HTML 文件。</p></div><button className="icon-button" onClick={()=>setShowSave(false)}><X size={18}/></button></div><label>报告名称</label><input className="modal-input" value={reportName} onChange={e=>setReportName(e.target.value)} autoFocus/><div className="report-summary"><b>报告内容</b><span>{rows.length} 条数据记录</span><span>{numericKeys.length} 个数值字段</span><span>指标：{selectedKey || "未选择"}</span></div><div className="modal-actions"><button className="button ghost" onClick={()=>setShowSave(false)}>取消</button><button className="button primary" disabled={!reportName.trim()} onClick={saveReport}><FileText size={16}/> 保存并生成</button></div></div></div>}
  </main>;
}