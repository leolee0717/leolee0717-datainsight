"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, BookOpen, LayoutDashboard, BarChart3, FolderOpen, FileText, FileUp, Search, Download, ImagePlus, RefreshCw, X, ChevronDown, Trash2, LogOut, Clock, Paperclip, SlidersHorizontal, Eye, ShieldCheck } from "lucide-react";
import { isTopicFilter, researchTopics, topicForPublisher, matchesTopic, topicLabel, internalPublisher, type TopicFilter } from "@/lib/research-topics";
import { renderPdfCover } from "./pdf-cover";
import PdfPreview from "./pdf-preview";

type ResearchReport = {
  id: string; name: string; description: string; file_name: string; mime_type: string; file_size: number;
  industry: string; region: string; publisher: string; author: string; report_type: string; published_date: string | null; created_at: string; has_cover: boolean;
};
const PAGE_SIZE = 12;
const REPORT_TYPES = ["行业深度报告", "市场追踪", "数据报告", "专题研究", "政策与趋势", "简报", "其他"];
const sizeText = (n: number) => n < 1024 * 1024 ? (n / 1024).toFixed(1) + " KB" : (n / 1024 / 1024).toFixed(2) + " MB";
const isPdf = (type: string, name: string) => type === "application/pdf" || /\.pdf$/i.test(name);
const fileKind = (name: string) => name.split(".").pop()?.slice(0, 6).toUpperCase() || "FILE";
const fileAsDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(new Error("文件读取失败"));
  reader.readAsDataURL(file);
});
async function coverAsDataUrl(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
    throw new Error("请选择 2 MB 以内的 JPG、PNG、WebP 封面图片。");
  }
  return fileAsDataUrl(file);
}

function ReportCover({ item, revision }: { item: ResearchReport; revision: number }) {
  const root = useRef<HTMLDivElement>(null);
  const [source, setSource] = useState("");
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    setSource(""); setFailed(false); setLoading(false);
    if (item.has_cover || !isPdf(item.mime_type, item.file_name)) return;
    const controller = new AbortController();
    async function render() {
      setLoading(true);
      try {
        const response = await fetch("/api/reports/" + item.id + "/download", { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("读取 PDF 失败");
        const cover = await renderPdfCover(await response.arrayBuffer());
        if (!controller.signal.aborted) setSource(cover);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); void render(); }
    }, { rootMargin: "120px" });
    if (root.current) observer.observe(root.current);
    return () => { observer.disconnect(); controller.abort(); };
  }, [item.id, item.has_cover, item.mime_type, item.file_name, revision]);
  const img = !failed && (item.has_cover ? "/api/reports/" + item.id + "/cover?v=" + revision : source);
  return <div className="research-cover" ref={root}>
    {img ? <img src={img} alt={item.name + " 的报告封面"} loading="lazy" onError={() => setFailed(true)} /> :
      <div className="research-cover-placeholder"><FileText size={38} strokeWidth={1.3}/><span>{fileKind(item.file_name)}</span><small>{loading ? "生成封面中…" : "暂无封面"}</small></div>}
  </div>;
}

export default function ResearchClient() {
  const [authenticated, setAuthenticated] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [items, setItems] = useState<ResearchReport[]>([]);
  const [topic, setTopic] = useState<TopicFilter>("all");
  const [query, setQuery] = useState("");
  const [industryFilter, setIndustryFilter] = useState("");
  const [regionFilter, setRegionFilter] = useState("");
  const [authorFilter, setAuthorFilter] = useState("");
  const [reportTypeFilter, setReportTypeFilter] = useState("");
  const [sort, setSort] = useState("newest");
  const [detail, setDetail] = useState<ResearchReport | null>(null);
  const [showPdf, setShowPdf] = useState(false);
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("储能");
  const [region, setRegion] = useState("全球");
  const [publisher, setPublisher] = useState("BNEF");
  const [author, setAuthor] = useState("");
  const [reportType, setReportType] = useState("");
  const [publishedDate, setPublishedDate] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [coverRevisions, setCoverRevisions] = useState<Record<string, number>>({});
  const [editing, setEditing] = useState<ResearchReport | null>(null);
  const [editPublisher, setEditPublisher] = useState("");
  const [editAuthor, setEditAuthor] = useState("");
  const [editReportType, setEditReportType] = useState("");
  const [editCover, setEditCover] = useState<File | null>(null);
  const [editBusy, setEditBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const requestId = useRef(0);

  useEffect(() => {
    const initialTopic = new URLSearchParams(window.location.search).get("topic");
    if (isTopicFilter(initialTopic)) setTopic(initialTopic);
    const onPopState = () => {
      const value = new URLSearchParams(window.location.search).get("topic");
      setTopic(isTopicFilter(value) ? value : "all"); setPage(1);
    };
    window.addEventListener("popstate", onPopState);
    fetch("/api/auth/report-session", {cache:"no-store"}).then(r => r.json()).then(d => { setAuthenticated(!!d.authenticated); setIsAdmin(d.role === "admin"); }).catch(() => {}).finally(() => setChecking(false));
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const load = useCallback(async () => {
    const current = ++requestId.current;
    setLoading(true); setError("");
    try {
      const all: ResearchReport[] = [];
      for (let offset = 0; ; offset += 300) {
        const params = new URLSearchParams({ category: "research", offset: String(offset) });
        const response = await fetch("/api/reports?" + params.toString(), { cache: "no-store" });
        const result = await response.json();
        if (current !== requestId.current) return;
        if (response.status === 401) { setAuthenticated(false); setIsAdmin(false); setItems([]); return; }
        if (!response.ok) throw new Error(result.error || "读取市场报告失败");
        const batch: ResearchReport[] = result.reports || [];
        all.push(...batch);
        if (batch.length < 300) break;
        // Prevent an endless loop if an older API ignores the offset.
        if (offset > 0 && batch[0]?.id === all[0]?.id) throw new Error("服务器尚未完成升级，请稍后刷新。");
      }
      if (current === requestId.current) setItems(Array.from(new Map(all.map(item => [item.id, item])).values()));
    } catch (e) { if (current === requestId.current) setError(e instanceof Error ? e.message : "读取失败"); }
    finally { if (current === requestId.current) setLoading(false); }
  }, []);
  useEffect(() => { if (authenticated) void load(); return () => { requestId.current++; }; }, [authenticated, load]);

  function selectTopic(value: TopicFilter) {
    setTopic(value); setPage(1);
    const url = new URL(window.location.href);
    if (value === "all") url.searchParams.delete("topic"); else url.searchParams.set("topic", value);
    window.history.replaceState(null, "", url);
  }
  function openUpload() {
    if (!isAdmin) return;
    const selected = researchTopics.find(entry => entry.id === topic);
    setPublisher(topic === "internal" ? internalPublisher : selected?.label || "BNEF");
    setFormOpen(true); setError(""); setMessage("");
  }
  async function login(e: React.FormEvent) {
    e.preventDefault(); setLoginError(""); setLoginBusy(true);
    try {
      const r = await fetch("/api/auth/report-login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "登录失败");
      setAuthenticated(true); setIsAdmin(d.role === "admin"); setPassword("");
    } catch (e) { setLoginError(e instanceof Error ? e.message : "登录失败"); }
    finally { setLoginBusy(false); }
  }
  async function logout() {
    try {
      const response = await fetch("/api/auth/report-logout", {method: "POST"});
      if (!response.ok) throw new Error("退出登录失败，请重试。");
      requestId.current++; setAuthenticated(false); setIsAdmin(false); setItems([]); setEditing(null); setDetail(null); setShowPdf(false); setFormOpen(false);
    } catch(e) { setError(e instanceof Error ? e.message : "退出登录失败"); }
  }
  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin) return;
    if (!file || file.size === 0 || file.size > 12 * 1024 * 1024) { setError("请选择非空且不超过 12 MB 的报告文件。"); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      let cover = coverFile ? await coverAsDataUrl(coverFile) : "";
      if (!cover && isPdf(file.type, file.name)) {
        try { cover = await renderPdfCover(await file.arrayBuffer()); } catch { /* Report remains uploadable. */ }
      }
      const data = (await fileAsDataUrl(file)).split(",")[1] || "";
      const response = await fetch("/api/reports", { method: "POST", headers: { "Content-Type":"application/json" }, body: JSON.stringify({
        category: "research", name: name.trim() || file.name, industry, region, publisher, author, reportType, publishedDate, description,
        fileName: file.name, mimeType: isPdf(file.type, file.name) ? "application/pdf" : file.type || "application/octet-stream", data, cover
      }) });
      const result = await response.json();
      if (response.status === 401) { setAuthenticated(false); throw new Error("登录已过期，请重新登录。"); }
      if (!response.ok) throw new Error(result.error || "上传失败");
      setName(""); setAuthor(""); setReportType(""); setPublishedDate(""); setDescription(""); setFile(null); setCoverFile(null);
      if (fileRef.current) fileRef.current.value = "";
      if (coverRef.current) coverRef.current.value = "";
      setFormOpen(false); setQuery(""); setIndustryFilter(""); setRegionFilter(""); setAuthorFilter(""); setReportTypeFilter(""); setPage(1);
      selectTopic(publisher === internalPublisher ? "internal" : topicForPublisher(publisher) || "external");
      setMessage(cover ? "报告与封面已保存。" : "报告已保存。可在报告卡片中补充封面。");
      await load();
    } catch(e) { setError(e instanceof Error ? e.message : "上传失败"); }
    finally { setBusy(false); }
  }
  async function remove(item: ResearchReport) {
    if (!isAdmin) return;
    if (!window.confirm("确定删除「" + item.name + "」吗？此操作不可恢复。")) return;
    setError(""); setMessage("");
    try {
      const response = await fetch("/api/reports/" + item.id, {method: "DELETE"});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "删除失败");
      setItems(old => old.filter(entry => entry.id !== item.id)); setMessage("报告已删除。");
    } catch(e) { setError(e instanceof Error ? e.message : "删除失败"); }
  }
  function openEdit(item: ResearchReport) {
    if (!isAdmin) return;
    setEditing(item); setEditPublisher(item.publisher === internalPublisher ? internalPublisher : researchTopics.find(entry => entry.id === topicForPublisher(item.publisher))?.label || "");
    setEditAuthor(item.author || ""); setEditReportType(item.report_type || ""); setEditCover(null); setError(""); setMessage("");
  }
  async function saveEdit(e: React.FormEvent) {
    e.preventDefault(); if (!editing || !isAdmin) return;
    setEditBusy(true); setError("");
    try {
      if (editCover) {
        const cover = await coverAsDataUrl(editCover);
        const response = await fetch("/api/reports/" + editing.id + "/cover", {method:"PUT", headers:{"Content-Type":"application/json"}, body: JSON.stringify({cover})});
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "保存封面失败");
        setCoverRevisions(old => ({...old, [editing.id]: (old[editing.id] || 0) + 1}));
        setItems(old => old.map(item => item.id === editing.id ? {...item, has_cover: true} : item));
      }
      if ((editPublisher && editPublisher !== editing.publisher) || editAuthor !== (editing.author || "") || editReportType !== (editing.report_type || "")) {
        const response = await fetch("/api/reports/" + editing.id, {method:"PATCH", headers:{"Content-Type":"application/json"}, body: JSON.stringify({publisher: editPublisher || undefined, author: editAuthor, reportType: editReportType})});
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "保存主题失败");
        setItems(old => old.map(item => item.id === editing.id ? {...item, publisher: editPublisher || item.publisher, author: editAuthor.trim(), report_type: editReportType.trim()} : item));
      }
      setEditing(null); setMessage("报告信息已更新。");
    } catch(e) { setError(e instanceof Error ? e.message : "保存失败"); }
    finally { setEditBusy(false); }
  }

  const industries = useMemo(() => Array.from(new Set(items.map(item => item.industry).filter(Boolean))).sort(), [items]);
  const regions = useMemo(() => Array.from(new Set(items.map(item => item.region).filter(Boolean))).sort(), [items]);
  const authors = useMemo(() => Array.from(new Set(items.map(item => item.author).filter(Boolean))).sort(), [items]);
  const reportTypes = useMemo(() => Array.from(new Set(items.map(item => item.report_type).filter(Boolean))).sort(), [items]);
  const filtered = useMemo(() => items.filter(item => {
    const inTopic = matchesTopic(item.publisher, topic);
    const keyword = query.trim().toLowerCase();
    return inTopic && (!industryFilter || item.industry === industryFilter) && (!regionFilter || item.region === regionFilter) &&
      (!authorFilter || item.author === authorFilter) && (!reportTypeFilter || item.report_type === reportTypeFilter) &&
      [item.name,item.file_name,item.description,item.industry,item.region,item.publisher,item.author,item.report_type,item.published_date].some(value => (value || "").toLowerCase().includes(keyword));
  }).sort((a,b) => {
    const compare = (b.published_date || b.created_at).localeCompare(a.published_date || a.created_at) || b.created_at.localeCompare(a.created_at);
    return sort === "oldest" ? -compare : compare;
  }), [items, topic, query, industryFilter, regionFilter, authorFilter, reportTypeFilter, sort]);
  function resetFilters() { setQuery(""); setIndustryFilter(""); setRegionFilter(""); setAuthorFilter(""); setReportTypeFilter(""); selectTopic("all"); setSort("newest"); setPage(1); }
  function openDetail(item: ResearchReport) { setDetail(item); setShowPdf(false); }
  const hasFilters = !!(query || industryFilter || regionFilter || authorFilter || reportTypeFilter || topic !== "all");
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const currentItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return <main className="shell research-shell">
    <aside className="sidebar workspace-sidebar">
      <a className="brand workspace-brand" href="/"><div className="brand-icon"><Activity size={21}/></div><div><b>DataInsight</b><small>DATA WORKSPACE</small></div></a>
      <div className="nav-label">工作空间</div>
      <a className="nav" href="/" title="数据总览"><LayoutDashboard size={18}/> 数据总览</a>
      <a className="nav" href="/?view=explore" title="数据探索"><BarChart3 size={18}/> 数据探索</a>
      <a className="nav" href="/?view=reports" title="报告库"><FolderOpen size={18}/> 报告库</a>
      <a className="nav" href="/reports" title="报告中心"><FileText size={18}/> 报告中心</a>
      <button className="nav active" onClick={() => selectTopic("all")} title="市场报告"><BookOpen size={18}/> 市场报告 <ChevronDown className="research-chevron" size={15}/></button>
      <nav className="research-topic-nav" aria-label="市场报告主题">
        <button className={topic === "internal" ? "selected" : ""} onClick={() => selectTopic("internal")}>行研部门报告{authenticated && <span>{items.filter(item => matchesTopic(item.publisher,"internal")).length}</span>}</button><button className={topic === "external" ? "selected" : ""} onClick={() => selectTopic("external")}>三方机构报告{authenticated && <span>{items.filter(item => matchesTopic(item.publisher,"external")).length}</span>}</button><div className="research-nested-nav">{researchTopics.map(entry => <button key={entry.id} className={topic === entry.id ? "selected" : ""} onClick={() => selectTopic(entry.id)}>{entry.label}{authenticated && <span>{items.filter(item => topicForPublisher(item.publisher) === entry.id).length}</span>}</button>)}</div>
      </nav>
      <div className="side-bottom"><div className="storage-icon"><BookOpen size={18}/></div><b>行研资料库</b><p>报告与封面存储于云端。</p></div>
    </aside>
    <section className="main research-main">
      <header className="topbar research-topbar"><div className="breadcrumb">工作空间 <span>/</span> 市场报告{topic !== "all" && <><span>/</span>{topicLabel(topic)}</>}</div>
        {authenticated && <div className="research-account"><span><ShieldCheck size={15}/> {isAdmin ? "管理员" : "普通用户"}</span><button className="research-secondary" onClick={logout}><LogOut size={16}/> 退出登录</button></div>}
      </header>
      {checking ? <div className="reports-loading">正在检查访问权限…</div> : !authenticated ?
        <div className="research-content"><section className="reports-login"><div className="reports-logo">DI</div><h1>市场报告</h1><p>输入普通用户或管理员的访问密码登录。</p>
          <form onSubmit={login}><label htmlFor="research-password">访问密码</label><input id="research-password" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="输入访问密码"/>{loginError && <div className="reports-error" role="alert">{loginError}</div>}<button className="reports-primary" type="submit" disabled={loginBusy}>{loginBusy?"登录中…":"安全登录"}</button></form></section></div> :
        <div className="research-content">
          <div className="research-heading"><div><h1>市场报告</h1><p>浏览行业洞察、市场追踪与研究资料</p></div>{isAdmin && <button className="research-primary" onClick={openUpload}><FileUp size={17}/> 上传报告</button>}</div>
          <div className="research-browser">
            <aside className="research-filters" aria-label="筛选市场报告">
              <div className="research-filter-head"><SlidersHorizontal size={16}/><strong>筛选报告</strong></div>
              <div className="research-search"><Search size={18}/><input aria-label="搜索报告" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}} placeholder="搜索题目、摘要、关键词"/>{query && <button aria-label="清空搜索" onClick={()=>{setQuery("");setPage(1);}}><X size={16}/></button>}</div>
              <label>地区<select value={regionFilter} onChange={e=>{setRegionFilter(e.target.value);setPage(1);}}><option value="">全部地区</option>{regions.map(v=><option key={v}>{v}</option>)}</select></label>
              <label>行业<select value={industryFilter} onChange={e=>{setIndustryFilter(e.target.value);setPage(1);}}><option value="">全部行业</option>{industries.map(v=><option key={v}>{v}</option>)}</select></label>
              <label>研究机构<select value={topic} onChange={e=>{if(isTopicFilter(e.target.value))selectTopic(e.target.value);}}><option value="all">全部机构</option><option value="internal">行研部门报告</option><option value="external">三方机构报告</option>{researchTopics.map(v=><option key={v.id} value={v.id}>{v.label}</option>)}</select></label>
              <label>报告作者<select value={authorFilter} onChange={e=>{setAuthorFilter(e.target.value);setPage(1);}}><option value="">全部作者</option>{authors.map(v=><option key={v}>{v}</option>)}</select></label>
              <label>报告类型<select value={reportTypeFilter} onChange={e=>{setReportTypeFilter(e.target.value);setPage(1);}}><option value="">全部类型</option>{reportTypes.map(v=><option key={v}>{v}</option>)}</select></label>
              <button className="research-secondary research-reset" onClick={resetFilters}><RefreshCw size={15}/> 重置筛选</button>
            </aside>
            <section className="research-results" aria-label="报告列表">
              {error && !formOpen && !editing && <div role="alert" className="reports-error">{error}</div>}
              {message && <div role="status" className="reports-success">{message}</div>}
              <div className="research-result-line"><div><strong>{topic === "all" ? "全部报告" : topicLabel(topic)}</strong><span>{loading ? "正在加载…" : filtered.length + " 份报告"}</span></div><div className="research-result-tools"><select aria-label="报告排序" value={sort} onChange={e=>{setSort(e.target.value);setPage(1);}}><option value="newest">最新发布</option><option value="oldest">最早发布</option></select><button className="research-secondary" onClick={load} disabled={loading} aria-label="刷新报告"><RefreshCw size={15}/></button></div></div>
              {loading && !items.length ? <div className="research-empty">正在加载报告…</div> : !filtered.length ?
                <div className="research-empty"><BookOpen size={35} strokeWidth={1.4}/><h2>{hasFilters ? "没有匹配的报告" : "暂无报告"}</h2><p>{hasFilters ? "试试更换关键词或筛选条件。" : isAdmin ? "上传报告后将在此展示报告与摘要。" : "暂无可浏览的市场报告，请稍后查看。"}</p>{hasFilters ? <button className="research-secondary" onClick={resetFilters}>重置筛选</button> : isAdmin && <button className="research-primary" onClick={openUpload}><FileUp size={16}/> 上传报告</button>}</div> :
                <div className="research-list">{currentItems.map(item => <article className="research-entry" key={item.id}>
                  <div className="research-entry-body">
                    <div className="research-entry-tags"><span className="research-type-tag">{item.report_type || "市场报告"}</span>{(item.industry || item.region) && [item.industry,item.region].filter(Boolean).map((tag,i)=><span key={i}>{tag}</span>)}</div>
                    {item.publisher && <div className="research-publisher">{item.publisher}{item.author && " · " + item.author}</div>}
                    <h2><button className="research-title-link" onClick={()=>openDetail(item)}>{item.name}</button></h2>
                    {item.description && <p className="research-entry-description">{item.description}</p>}
                    <div className="research-entry-meta"><span><Clock size={14}/> {item.published_date ? "发布于 " + item.published_date.slice(0,10) : "收录于 " + item.created_at.slice(0,10)}</span><span><Paperclip size={14}/> {fileKind(item.file_name)} · {sizeText(Number(item.file_size))}</span></div>
                    <div className="research-entry-actions"><button onClick={()=>openDetail(item)}><Eye size={16}/> 浏览</button><a href={"/api/reports/" + item.id + "/download"} download={item.file_name}><Download size={16}/> 下载</a>{isAdmin && <><button title="编辑机构、分类和封面" onClick={()=>openEdit(item)}><ImagePlus size={15}/> 编辑</button><button className="research-danger" title="删除报告" aria-label={"删除 " + item.name} onClick={()=>remove(item)}><Trash2 size={15}/> 删除</button></>}</div>
                  </div>
                  <button className="research-cover-link" onClick={()=>openDetail(item)} aria-label={"浏览 " + item.name}><ReportCover item={item} revision={coverRevisions[item.id] || 0}/></button>
                </article>)}</div>}
              {pageCount > 1 && <div className="research-pagination"><button className="research-secondary" disabled={currentPage===1} onClick={()=>setPage(currentPage-1)}>上一页</button><span>{currentPage} / {pageCount}</span><button className="research-secondary" disabled={currentPage===pageCount} onClick={()=>setPage(currentPage+1)}>下一页</button></div>}
            </section>
          </div>
        </div>}
    </section>
    {authenticated && detail && <div className="modal-backdrop research-dialog-backdrop" onClick={()=>{setDetail(null);setShowPdf(false);}}><section className="research-dialog research-detail-dialog" role="dialog" aria-modal="true" aria-label="报告详情" onClick={e=>e.stopPropagation()}>
      <div className="research-dialog-head"><span className="research-type-tag">{detail.report_type || "市场报告"}</span><button className="icon-button" aria-label="关闭详情" onClick={()=>{setDetail(null);setShowPdf(false);}}><X size={20}/></button></div>
      <h2>{detail.name}</h2><div className="research-detail-meta">{[detail.publisher, detail.author, detail.industry, detail.region, detail.published_date].filter(Boolean).join(" · ")}</div>
      <p className="research-detail-description">{detail.description || "暂无报告摘要。"}</p>
      <div className="research-detail-file"><div><Paperclip size={16}/><span>{detail.file_name} · {sizeText(Number(detail.file_size))}</span></div><div>{isPdf(detail.mime_type, detail.file_name) && !showPdf && <button className="research-secondary" onClick={()=>setShowPdf(true)}><Eye size={16}/> 在线预览</button>}<a className="research-primary" href={"/api/reports/" + detail.id + "/download"} download={detail.file_name}><Download size={16}/> 下载原文件</a></div></div>
      {showPdf ? <PdfPreview key={detail.id} id={detail.id}/> : <div className="research-detail-cover"><ReportCover item={detail} revision={coverRevisions[detail.id] || 0}/>{!isPdf(detail.mime_type, detail.file_name) && <p>此文件格式请下载后阅读完整内容。</p>}</div>}
    </section></div>}
    {authenticated && isAdmin && formOpen && <div className="modal-backdrop research-dialog-backdrop"><section className="research-dialog" role="dialog" aria-modal="true" aria-label="上传市场报告">
      <div className="research-dialog-head"><h2>上传市场报告</h2><button className="icon-button" aria-label="关闭" disabled={busy} onClick={()=>{setFormOpen(false);setError("");}}><X size={20}/></button></div>
      <form className="research-input-grid" onSubmit={upload}>
        <label className="research-span">报告题目 <input value={name} onChange={e=>setName(e.target.value)} placeholder="不填写则使用文件名"/></label>
        <label>研究机构<select value={publisher} onChange={e=>setPublisher(e.target.value)}><option>{internalPublisher}</option>{researchTopics.map(entry=><option key={entry.id}>{entry.label}</option>)}</select></label>
        <label>报告作者<input value={author} onChange={e=>setAuthor(e.target.value)} placeholder="选填"/></label>
        <label>报告类型<select value={reportType} onChange={e=>setReportType(e.target.value)}><option value="">未分类</option>{REPORT_TYPES.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>发布日期<input type="date" value={publishedDate} onChange={e=>setPublishedDate(e.target.value)}/></label>
        <label>行业分类<select value={industry} onChange={e=>setIndustry(e.target.value)}>{["储能","电力与新能源","光伏","风电","电动汽车","电池产业链","人工智能","半导体","其他"].map(value=><option key={value}>{value}</option>)}</select></label>
        <label>国家 / 区域<input value={region} onChange={e=>setRegion(e.target.value)} placeholder="全球 / 中国 / 美国"/></label>
        <label className="research-span">关键词 / 摘要<textarea value={description} onChange={e=>setDescription(e.target.value)} rows={2}/></label>
        <label className="research-span research-upload-field">报告文件（最大 12 MB）<input ref={fileRef} type="file" required onChange={e=>setFile(e.target.files?.[0] || null)}/></label>
        <label className="research-span research-upload-field">封面图片（选填，最大 2 MB）<input ref={coverRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setCoverFile(e.target.files?.[0] || null)}/><small>未上传图片时，PDF 自动提取首页作为封面。</small></label>
        {error && <div className="reports-error research-span" role="alert">{error}</div>}
        <div className="research-dialog-actions research-span"><button type="button" className="research-secondary" disabled={busy} onClick={()=>{setFormOpen(false);setError("");}}>取消</button><button type="submit" className="research-primary" disabled={busy}>{busy?"正在处理并上传…":"上传并保存"}</button></div>
      </form>
    </section></div>}
    {authenticated && isAdmin && editing && <div className="modal-backdrop research-dialog-backdrop"><section className="research-dialog research-edit-dialog" role="dialog" aria-modal="true" aria-label="编辑报告"><div className="research-dialog-head"><h2>编辑报告</h2><button className="icon-button" aria-label="关闭" disabled={editBusy} onClick={()=>{setEditing(null);setError("");}}><X size={20}/></button></div><p>{editing.name}</p>
      <form className="research-input-grid" onSubmit={saveEdit}><label className="research-span">研究机构<select value={editPublisher} onChange={e=>setEditPublisher(e.target.value)}><option value="">保留原机构：{editing.publisher || "未填写"}</option><option>{internalPublisher}</option>{researchTopics.map(entry=><option key={entry.id}>{entry.label}</option>)}</select></label><label className="research-span">报告作者<input value={editAuthor} onChange={e=>setEditAuthor(e.target.value)} /></label><label className="research-span">报告类型<select value={editReportType} onChange={e=>setEditReportType(e.target.value)}><option value="">未分类</option>{Array.from(new Set([...REPORT_TYPES, ...reportTypes])).map(v=><option key={v}>{v}</option>)}</select></label><label className="research-span research-upload-field">替换封面（选填）<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setEditCover(e.target.files?.[0] || null)}/></label>{error && <div className="reports-error research-span" role="alert">{error}</div>}<div className="research-dialog-actions research-span"><button type="button" className="research-secondary" disabled={editBusy} onClick={()=>{setEditing(null);setError("");}}>取消</button><button type="submit" className="research-primary" disabled={editBusy}>{editBusy?"保存中…":"保存修改"}</button></div></form>
    </section></div>}
  </main>;
}
