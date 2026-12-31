"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type ResearchReport = {id:string;name:string;description:string;file_name:string;mime_type:string;file_size:number;industry:string;region:string;publisher:string;published_date:string|null;created_at:string};
const sizeText=(n:number)=>n<1024*1024?(n/1024).toFixed(1)+" KB":(n/1024/1024).toFixed(2)+" MB";
const dateText=(s:string|null)=>s?new Date(s).toLocaleDateString("zh-CN"):"未填写";

export default function ResearchClient(){
  const [authenticated,setAuthenticated]=useState(false),[checking,setChecking]=useState(true),[password,setPassword]=useState(""),[loginError,setLoginError]=useState("");
  const [items,setItems]=useState<ResearchReport[]>([]),[query,setQuery]=useState(""),[industryFilter,setIndustryFilter]=useState(""),[regionFilter,setRegionFilter]=useState("");
  const [name,setName]=useState(""),[industry,setIndustry]=useState("储能"),[region,setRegion]=useState("全球"),[publisher,setPublisher]=useState(""),[publishedDate,setPublishedDate]=useState(""),[description,setDescription]=useState("");
  const [file,setFile]=useState<File|null>(null),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
  const fileRef=useRef<HTMLInputElement>(null);
  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{const p=new URLSearchParams({category:"research"});if(query.trim())p.set("q",query.trim());const r=await fetch("/api/reports?"+p.toString(),{cache:"no-store"});const d=await r.json();if(r.status===401){setAuthenticated(false);return;}if(!r.ok)throw new Error(d.error||"读取行研报告失败");setItems(d.reports||[]);}
    catch(e){setError(e instanceof Error?e.message:"读取失败");}finally{setLoading(false);}
  },[query]);
  useEffect(()=>{fetch("/api/auth/report-session").then(r=>r.json()).then(d=>{setAuthenticated(!!d.authenticated);setChecking(false);}).catch(()=>setChecking(false));},[]);
  useEffect(()=>{if(authenticated)load();},[authenticated,load]);
  async function login(e:React.FormEvent){e.preventDefault();setLoginError("");try{const r=await fetch("/api/auth/report-login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});const d=await r.json();if(!r.ok)throw new Error(d.error||"登录失败");setAuthenticated(true);setPassword("");}catch(e){setLoginError(e instanceof Error?e.message:"登录失败");}}
  async function logout(){await fetch("/api/auth/report-logout",{method:"POST"});setAuthenticated(false);setItems([]);}
  async function upload(e:React.FormEvent){
    e.preventDefault();if(!file){setError("请先选择报告文件");return;}if(file.size>12*1024*1024){setError("单个文件不能超过 12 MB");return;}
    setBusy(true);setError("");setMessage("");
    try{const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]||"");reader.onerror=()=>reject(new Error("文件读取失败"));reader.readAsDataURL(file);});
      const r=await fetch("/api/reports",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({category:"research",name:name.trim()||file.name,industry,region,publisher,publishedDate,description,fileName:file.name,mimeType:file.type||"application/octet-stream",data})});const d=await r.json();if(!r.ok)throw new Error(d.error||"上传失败");
      setName("");setPublisher("");setPublishedDate("");setDescription("");setFile(null);if(fileRef.current)fileRef.current.value="";setMessage("行研报告已保存到云端。");await load();
    }catch(e){setError(e instanceof Error?e.message:"上传失败");}finally{setBusy(false);}
  }
  async function remove(item:ResearchReport){if(!window.confirm("确定删除「"+item.name+"」吗？此操作不可恢复。"))return;try{const r=await fetch("/api/reports/"+item.id,{method:"DELETE"});const d=await r.json();if(!r.ok)throw new Error(d.error||"删除失败");setItems(old=>old.filter(x=>x.id!==item.id));setMessage("报告已删除。");}catch(e){setError(e instanceof Error?e.message:"删除失败");}}
  function download(item:ResearchReport){const a=document.createElement("a");a.href="/api/reports/"+item.id+"/download";a.download=item.file_name;document.body.appendChild(a);a.click();a.remove();}
  const industries=Array.from(new Set(items.map(x=>x.industry).filter(Boolean))),regions=Array.from(new Set(items.map(x=>x.region).filter(Boolean)));
  const visible=items.filter(x=>(!industryFilter||x.industry===industryFilter)&&(!regionFilter||x.region===regionFilter));
  if(checking)return <main className="reports-screen"><div className="reports-loading">正在检查访问权限…</div></main>;
  if(!authenticated)return <main className="reports-screen"><section className="reports-login"><a className="reports-back" href="/">← 返回 DataInsight</a><div className="reports-logo">DI</div><div className="reports-kicker">DATAINSIGHT / RESEARCH LIBRARY</div><h1>行研报告</h1><p>登录后管理行业研究报告。</p><form onSubmit={login}><label htmlFor="research-password">访问密码</label><input id="research-password" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="输入报告中心密码" required/>{loginError&&<div className="reports-error">{loginError}</div>}<button className="reports-primary" type="submit">安全登录</button></form><small>与报告中心使用同一访问密码。</small></section></main>;
  return <main className="reports-screen"><div className="reports-wrap">
    <header className="reports-header"><div><a className="reports-back" href="/">← 返回 DataInsight 工作台</a><div className="reports-kicker">DATAINSIGHT / INDUSTRY RESEARCH</div><h1>行研报告</h1><p>行业、区域、研究机构与发布日期维度的研究资料库。</p></div><div className="research-header-actions"><a className="reports-refresh" href="/reports">普通报告中心</a><button className="reports-logout" onClick={logout}>退出登录</button></div></header>
    <section className="reports-upload"><div className="reports-section-title"><div><h2>收录行研报告</h2><p>支持 PDF、Word、Excel、PowerPoint 等文件，单个文件最大 12 MB。</p></div><span className="reports-cloud">云端存储</span></div>
      <form className="research-form" onSubmit={upload}>
        <div><label>报告标题</label><input value={name} onChange={e=>setName(e.target.value)} placeholder="例如：2026 全球储能市场展望"/></div>
        <div><label>行业分类</label><select value={industry} onChange={e=>setIndustry(e.target.value)}><option>储能</option><option>电力与新能源</option><option>光伏</option><option>风电</option><option>电动汽车</option><option>电池产业链</option><option>人工智能</option><option>半导体</option><option>其他</option></select></div>
        <div><label>区域 / 国家</label><input value={region} onChange={e=>setRegion(e.target.value)} placeholder="全球 / 中国 / 英国 / 美国"/></div>
        <div><label>研究机构 / 发布方</label><input value={publisher} onChange={e=>setPublisher(e.target.value)} placeholder="例如：彭博新能源财经、Wood Mackenzie"/></div>
        <div><label>发布日期</label><input type="date" value={publishedDate} onChange={e=>setPublishedDate(e.target.value)}/></div>
        <div><label>关键词 / 摘要备注</label><input value={description} onChange={e=>setDescription(e.target.value)} placeholder="市场规模、装机预测、政策、竞争格局…"/></div>
        <div className="research-file"><label>报告文件</label><input ref={fileRef} type="file" onChange={e=>setFile(e.target.files?.[0]||null)} required/></div>
        <button className="reports-primary" type="submit" disabled={busy}>{busy?"正在上传…":"上传行研报告"}</button>
      </form>
      {file&&<div className="reports-selected">已选择：{file.name} · {sizeText(file.size)}</div>}
    </section>
    <section className="reports-library"><div className="reports-section-title"><div><h2>行研报告库</h2><p>共 {items.length} 份 · 可按标题、机构、行业和区域检索。</p></div><button className="reports-refresh" onClick={load}>↻ 刷新</button></div>
      <div className="reports-filters"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="搜索标题、关键词、研究机构、行业或区域…"/><select value={industryFilter} onChange={e=>setIndustryFilter(e.target.value)}><option value="">全部行业</option>{industries.map(x=><option key={x}>{x}</option>)}</select><select value={regionFilter} onChange={e=>setRegionFilter(e.target.value)}><option value="">全部区域</option>{regions.map(x=><option key={x}>{x}</option>)}</select></div>
      {error&&<div className="reports-error">{error}</div>}{message&&<div className="reports-success">{message}</div>}
      {loading?<div className="reports-empty">正在加载行研报告…</div>:visible.length===0?<div className="reports-empty"><div className="reports-empty-icon">▤</div><b>暂无匹配的行研报告</b><span>上传第一份行业研究报告，建立专属研究资料库。</span></div>:
      <div className="reports-table-wrap"><table className="reports-table"><thead><tr><th>报告标题</th><th>行业</th><th>区域</th><th>研究机构</th><th>发布日期</th><th>文件 / 大小</th><th>操作</th></tr></thead><tbody>{visible.map(x=><tr key={x.id}><td><b>{x.name}</b>{x.description&&<small>{x.description}</small>}</td><td>{x.industry||"—"}</td><td>{x.region||"—"}</td><td>{x.publisher||"—"}</td><td>{dateText(x.published_date)}</td><td>{x.file_name}<small>{sizeText(Number(x.file_size))}</small></td><td><button className="reports-download" onClick={()=>download(x)}>下载</button><button className="reports-delete" onClick={()=>remove(x)}>删除</button></td></tr>)}</tbody></table></div>}
      <div className="reports-footnote">行研报告与普通报告分开分类管理，文件统一保存在 Railway PostgreSQL 中。</div>
    </section>
  </div></main>;
}
