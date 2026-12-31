"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import { ArrowDownToLine, FileUp, LogOut, Search, ShieldCheck, Trophy, RefreshCw, X } from "lucide-react";
import RankingSources from "./ranking-sources";
import WorkspaceSidebar from "@/app/components/workspace-sidebar";
import { isRankingCategory, rankingCategories, rankingLabel, numericColumns, rankRows, validateRankingData, MAX_RANKING_BYTES, type RankingCategory, type RankingData } from "@/lib/rankings";

async function readCsv(file: File): Promise<RankingData> {
  if (file.size === 0 || file.size > MAX_RANKING_BYTES) throw new Error("请选择非空且不超过 1 MB 的 CSV 文件。");
  const parsed = Papa.parse<string[]>(await file.text(), { skipEmptyLines: "greedy", delimiter: "", dynamicTyping: false });
  if (parsed.errors.some(e => e.type !== "Delimiter")) throw new Error("CSV 格式有误，请检查引号及列数。");
  const [first, ...rawRows] = parsed.data;
  const headers = (first || []).map(value => value.trim());
  const rows = rawRows.map(row => row.map(value => value.trim()));
  if (headers.length < 2 || !rows.length || rows.some(row => row.length !== headers.length)) throw new Error("CSV 第一行应为表头，且每行列数一致。");
  const numeric = numericColumns({headers, rows});
  const nameIndex = headers.findIndex((_, i) => !numeric.includes(i) && rows.every(row => row[i]));
  const names = nameIndex >= 0 ? nameIndex : headers.findIndex((_, i) => numeric.some(metric => metric !== i) && rows.every(row => row[i]));
  const metricIndex = numeric.find(i => i !== names) ?? -1;
  return validateRankingData({fileName:file.name, headers, rows, nameIndex:names, metricIndex});
}
const safeCsv = (value: string) => /^[=+@\t\r\n-]/.test(value) && !/^[+-]?\d+(?:\.\d+)?$/.test(value) ? "'" + value : value;
function exportRanking(data: RankingData, metric: number, category: RankingCategory) {
  const rows = rankRows(data, metric).map(entry => [entry.rank === null ? "" : String(entry.rank), ...entry.row.map(safeCsv)]);
  const content = Papa.unparse([["排名", ...data.headers.map(safeCsv)], ...rows]);
  const url = URL.createObjectURL(new Blob(["\uFEFF" + content], {type:"text/csv;charset=utf-8"}));
  const a = document.createElement("a"); a.href=url; a.download=rankingLabel(category)+"-数据榜单.csv"; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function RankingsClient() {
  const [category, setCategory] = useState<RankingCategory>("power");
  const [role, setRole] = useState<"viewer" | "admin" | null>(null);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [data, setData] = useState<RankingData | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [metric, setMetric] = useState(0);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState<RankingData | null>(null);
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const fileRef = useRef<HTMLInputElement>(null);
  const request = useRef(0);

  useEffect(() => {
    const onLocation = () => {
      const value = new URLSearchParams(window.location.search).get("category");
      setCategory(isRankingCategory(value) ? value : "power");
    };
    onLocation(); window.addEventListener("popstate", onLocation);
    fetch("/api/auth/report-session", {cache:"no-store"}).then(r=>r.json()).then(result=>setRole(result.role === "admin" || result.role === "viewer" ? result.role : null)).catch(()=>setRole(null)).finally(()=>setChecking(false));
    return () => window.removeEventListener("popstate",onLocation);
  }, []);

  const load = useCallback(async () => {
    const id = ++request.current;
    setLoading(true); setData(null); setError("");setLoadFailed(false);
    try {
      const response = await fetch("/api/rankings?category="+category, {cache:"no-store"});
      const result = await response.json();
      if (id !== request.current) return;
      if (response.status === 401) {setRole(null);return;}
      if (!response.ok) throw new Error(result.error || "读取榜单失败");
      setData(result.data); setMetric(result.data?.metricIndex || 0);
    } catch (err) {if (id === request.current) {setLoadFailed(true);setError(err instanceof Error ? err.message : "读取榜单失败");}}
    finally {if (id === request.current) setLoading(false);}
  }, [category]);
  useEffect(() => {
    setPage(1);setQuery("");setMessage("");setDraft(null);setData(null);
    if (role) void load();
    return () => {request.current++;};
  }, [category, role, load]);

  function selectCategory(value: RankingCategory) {
    if (saving || (draft && value !== category && !window.confirm("未保存的导入数据将丢失，是否切换分类？"))) return;
    if (value === category) return;
    request.current++;setData(null);setLoading(!!role);setCategory(value);
    const url = new URL(window.location.href);url.searchParams.set("category",value);window.history.replaceState(null,"",url);
  }

  async function login(e: React.FormEvent) {
    e.preventDefault();setError("");setLoginBusy(true);
    try {
      const response = await fetch("/api/auth/report-login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "登录失败");
      setLoading(true);setRole(result.role);setPassword("");
    } catch (err) {setError(err instanceof Error ? err.message : "登录失败");}
    finally {setLoginBusy(false);}
  }
  async function logout() {
    if (saving) return;
    try {
      const response = await fetch("/api/auth/report-logout",{method:"POST"});
      if (!response.ok) throw new Error("退出登录失败");
      request.current++;setRole(null);setData(null);setDraft(null);setError("");
    } catch (err) {setError(err instanceof Error ? err.message : "退出登录失败");}
  }
  async function upload(file?: File) {
    if (!file || role !== "admin") return;
    const id = request.current;
    try {
      const parsed = await readCsv(file);
      if (id === request.current) {setDraft(parsed);setError("");}
    } catch (err) {if (id === request.current) setError(err instanceof Error ? err.message : "读取 CSV 失败");}
    finally {if (fileRef.current) fileRef.current.value="";}
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();if (!draft || role !== "admin") return;
    if (data && !window.confirm("确认替换当前「"+rankingLabel(category)+"」榜单？其他分类不会受影响。")) return;
    setSaving(true);setError("");setMessage("");
    try {
      const cleaned = validateRankingData(draft);
      const body = JSON.stringify(cleaned);
      if (new Blob([body]).size > MAX_RANKING_BYTES) throw new Error("解析后的数据超过 1 MB，请缩小 CSV 文件。");
      const response = await fetch("/api/rankings?category="+category,{method:"PUT",headers:{"Content-Type":"application/json"},body});
      const result = await response.json();
      if (response.status === 401) {setRole(null);setDraft(null);throw new Error("登录已过期，请重新登录。");}
      if (!response.ok) throw new Error(result.error || "保存失败");
      setData(result.data);setMetric(result.data.metricIndex);setDraft(null);setPage(1);setQuery("");setMessage("榜单已保存至云端。");
    } catch (err) {setError(err instanceof Error ? err.message : "保存失败");}
    finally {setSaving(false);}
  }
  const numeric = useMemo(()=>data ? numericColumns(data) : [],[data]);
  const filtered = useMemo(()=>data ? rankRows(data,metric).filter(entry=>!query.trim() || entry.row.some(value=>value.toLowerCase().includes(query.trim().toLowerCase()))) : [],[data,metric,query]);
  const pages = Math.max(1,Math.ceil(filtered.length/50));
  const current = Math.min(page,pages);
  const label = rankingLabel(category);
  return <main className="shell rankings-shell">
    <WorkspaceSidebar page="rankings" category={category} onCategory={selectCategory}/>
    <section className="main">
      <header className="topbar research-topbar"><div className="breadcrumb">工作空间 <span>/</span> 数据榜单 <span>/</span> {label}</div>{role && <div className="research-account"><span><ShieldCheck size={15}/>{role === "admin" ? "管理员" : "普通用户"}</span><button className="research-secondary" onClick={logout} disabled={saving}><LogOut size={15}/> 退出登录</button></div>}</header>
      {checking ? <div className="reports-loading">正在检查访问权限…</div> : !role ? <div className="research-content"><section className="reports-login"><div className="reports-logo">DI</div><h1>数据榜单</h1><p>使用已有的普通用户或管理员密码登录。</p><form onSubmit={login}><label htmlFor="ranking-password">访问密码</label><input id="ranking-password" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="输入访问密码"/>{error && <div className="reports-error" role="alert">{error}</div>}<button type="submit" className="reports-primary" disabled={loginBusy}>{loginBusy?"登录中…":"安全登录"}</button></form></section></div> :
        <div className="content ranking-content">
          <div className="page-heading ranking-heading"><div><h1>{label}榜单</h1><p>按数值指标自动排名，支持筛选及导出。</p></div><div className="ranking-actions"><button className="button outline" onClick={load} disabled={loading || saving || !!draft}><RefreshCw size={15}/> 刷新</button>{data && <button className="button outline" onClick={()=>exportRanking(data,metric,category)}><ArrowDownToLine size={15}/> 导出全榜 CSV</button>}{role === "admin" && <button className="button primary" disabled={loading || saving || loadFailed} onClick={()=>fileRef.current?.click()}><FileUp size={15}/> 导入 CSV</button>}</div></div>
          <div className="ranking-tabs" aria-label="榜单分类">{rankingCategories.map(item=><button key={item.id} className={item.id===category?"selected":""} aria-pressed={item.id===category} disabled={saving} onClick={()=>selectCategory(item.id)}>{item.label}</button>)}</div>
          <input type="file" hidden ref={fileRef} accept=".csv,.tsv,text/csv,text/tab-separated-values" onChange={e=>void upload(e.target.files?.[0])}/>
          {error && <div className="reports-error" role="alert">{error}</div>}{message && <div className="notice" role="status">{message}</div>}
          {loading ? <div className="reports-loading">正在加载榜单…</div> : !data ? <div className="empty-state ranking-empty"><div><Trophy size={32}/></div><h3>{error ? "暂时无法加载榜单" : "暂无"+label+"榜单数据"}</h3><p>{error ? "请刷新或稍后重试。" : role==="admin" ? "导入含有名称列和数值指标列的 CSV 文件即可创建榜单。" : "等待管理员上传实际榜单数据。"}</p>{!error && role==="admin" && <button className="button primary" onClick={()=>fileRef.current?.click()}><FileUp size={16}/> 导入 CSV</button>}</div> :
          <section className="panel ranking-panel">
            <div className="panel-heading ranking-panel-heading"><div><h2>{data.fileName}</h2><p>{data.rows.length} 条记录{data.updatedAt && " · 更新于 " + new Date(data.updatedAt).toLocaleString("zh-CN")}</p></div><label>排名指标<select value={metric} onChange={e=>{setMetric(Number(e.target.value));setPage(1)}}>{numeric.filter(i=>i!==data.nameIndex).map(i=><option key={i} value={i}>{data.headers[i]}</option>)}</select></label></div>
            <div className="search-box ranking-search"><Search size={16}/><input aria-label="搜索榜单" placeholder="搜索名称或其他字段…" value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/></div>
            <div className="table-wrap"><table className="ranking-table"><thead><tr><th>排名</th>{data.headers.map((header,i)=><th key={i} className={i===metric?"ranking-metric":""}>{header}{i===metric?" ↓":""}</th>)}</tr></thead><tbody>{filtered.slice((current-1)*50,current*50).map(entry=><tr key={entry.index}><td><span className={entry.rank!==null && entry.rank<=3?"rank-top":""}>{entry.rank ?? "—"}</span></td>{entry.row.map((value,i)=><td key={i} className={i===metric?"ranking-metric":""}>{value || "—"}</td>)}</tr>)}</tbody></table>{!filtered.length && <div className="empty">没有匹配的记录。</div>}</div>
            <div className="ranking-pagination"><span>共 {filtered.length} 条 · 并列值同名次，缺失指标不参与排名</span><div><button className="button outline" disabled={current<=1} onClick={()=>setPage(current-1)}>上一页</button><span>{current} / {pages}</span><button className="button outline" disabled={current>=pages} onClick={()=>setPage(current+1)}>下一页</button></div></div>
          </section>}
          <RankingSources key={category} category={category} role={role}/>
        </div>}
    </section>
    {draft && role==="admin" && <div className="modal-backdrop"><section className="modal ranking-modal" role="dialog" aria-modal="true" aria-label="导入榜单"><div className="modal-head"><div><h2>导入{label}榜单</h2><p>{draft.fileName} · {draft.rows.length} 条记录</p></div><button className="icon-button" aria-label="关闭" disabled={saving} onClick={()=>{setDraft(null);setError("")}}><X size={18}/></button></div><form onSubmit={save}><label>名称列<select className="modal-input" value={draft.nameIndex} onChange={e=>setDraft({...draft,nameIndex:Number(e.target.value)})}>{draft.headers.map((v,i)=><option key={i} value={i}>{v}</option>)}</select></label><label>默认排名指标<select className="modal-input" value={draft.metricIndex} onChange={e=>setDraft({...draft,metricIndex:Number(e.target.value)})}>{numericColumns(draft).map(i=><option key={i} value={i}>{draft.headers[i]}</option>)}</select></label><p className="ranking-import-note">保存后所有已登录用户可查看本分类最新榜单。已有榜单将被替换，其他分类不受影响。</p>{error && <div className="reports-error" role="alert">{error}</div>}<div className="modal-actions"><button type="button" className="button ghost" disabled={saving} onClick={()=>{setDraft(null);setError("")}}>取消</button><button type="submit" className="button primary" disabled={saving}>{saving?"保存中…":"保存至云端"}</button></div></form></section></div>}
  </main>;
}
