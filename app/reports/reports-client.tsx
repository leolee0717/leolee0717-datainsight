"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Report = { id:string; name:string; description:string; file_name:string; mime_type:string; file_size:number; created_at:string };
const formatSize = (n:number) => n < 1024*1024 ? (n/1024).toFixed(1)+" KB" : (n/1024/1024).toFixed(2)+" MB";
const formatDate = (s:string) => new Date(s).toLocaleString("zh-CN");

export default function ReportsClient() {
  const [authenticated,setAuthenticated]=useState(false);
  const [isAdmin,setIsAdmin]=useState(false);
  const [checking,setChecking]=useState(true);
  const [password,setPassword]=useState("");
  const [loginError,setLoginError]=useState("");
  const [reports,setReports]=useState<Report[]>([]);
  const [query,setQuery]=useState("");
  const [type,setType]=useState("");
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  const [name,setName]=useState("");
  const [description,setDescription]=useState("");
  const [file,setFile]=useState<File|null>(null);
  const [uploading,setUploading]=useState(false);
  const [message,setMessage]=useState("");
  const fileRef=useRef<HTMLInputElement>(null);

  const loadReports=useCallback(async()=>{
    setLoading(true); setError("");
    try {
      const params=new URLSearchParams({category:"general"});
      if(query.trim()) params.set("q",query.trim());
      if(type) params.set("type",type);
      const res=await fetch("/api/reports?"+params.toString(),{cache:"no-store"});
      const data=await res.json();
      if(res.status===401){setAuthenticated(false);setIsAdmin(false);setReports([]);return;}
      if(!res.ok) throw new Error(data.error||"读取报告失败");
      setReports(data.reports||[]);
    } catch(e) { setError(e instanceof Error?e.message:"读取报告失败"); }
    finally {setLoading(false);}
  },[query,type]);

  useEffect(()=>{
    fetch("/api/auth/report-session").then(r=>r.json()).then(d=>{setAuthenticated(!!d.authenticated);setIsAdmin(d.role==="admin");setChecking(false);}).catch(()=>setChecking(false));
  },[]);
  useEffect(()=>{if(authenticated) loadReports();},[authenticated,loadReports]);

  async function login(e:React.FormEvent){
    e.preventDefault();setLoginError("");
    try {
      const res=await fetch("/api/auth/report-login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});
      const data=await res.json();if(!res.ok) throw new Error(data.error||"登录失败");
      setAuthenticated(true);setIsAdmin(data.role==="admin");setPassword("");
    } catch(e){setLoginError(e instanceof Error?e.message:"登录失败");}
  }
  async function logout(){await fetch("/api/auth/report-logout",{method:"POST"});setAuthenticated(false);setIsAdmin(false);setReports([]);}
  async function upload(e:React.FormEvent){
    e.preventDefault();if(!isAdmin)return;if(!file){setError("请先选择要上传的报告文件");return;}
    if(file.size>12*1024*1024){setError("单个文件不能超过 12 MB");return;}
    setUploading(true);setError("");setMessage("");
    try {
      const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]||"");reader.onerror=()=>reject(new Error("文件读取失败"));reader.readAsDataURL(file);});
      const res=await fetch("/api/reports",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:name.trim()||file.name,description,fileName:file.name,mimeType:file.type||"application/octet-stream",category:"general",data})});
      const result=await res.json();if(!res.ok) throw new Error(result.error||"上传失败");
      setName("");setDescription("");setFile(null);if(fileRef.current)fileRef.current.value="";
      setMessage("报告已安全保存到云端。");await loadReports();
    } catch(e){setError(e instanceof Error?e.message:"上传失败");}
    finally{setUploading(false);}
  }
  async function removeReport(report:Report){
    if(!isAdmin)return;
    if(!window.confirm("确定删除报告「"+report.name+"」吗？此操作不可恢复。"))return;
    try{const res=await fetch("/api/reports/"+report.id,{method:"DELETE"});const data=await res.json();if(!res.ok)throw new Error(data.error||"删除失败");setReports(old=>old.filter(r=>r.id!==report.id));setMessage("报告已删除。");}
    catch(e){setError(e instanceof Error?e.message:"删除失败");}
  }
  function download(report:Report){const a=document.createElement("a");a.href="/api/reports/"+report.id+"/download";a.download=report.file_name;document.body.appendChild(a);a.click();a.remove();}

  if(checking)return <main className="reports-screen"><div className="reports-loading">正在检查报告中心访问权限…</div></main>;
  if(!authenticated)return <main className="reports-screen"><section className="reports-login">
    <a className="reports-back" href="/">← 返回 DataInsight</a><div className="reports-logo">DI</div><div className="reports-kicker">DATAINSIGHT / PRIVATE WORKSPACE</div>
    <h1>报告中心</h1><p>使用普通用户或管理员密码登录。</p>
    <form onSubmit={login}><label htmlFor="report-password">访问密码</label><input id="report-password" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="输入报告中心密码" required/>
      {loginError&&<div className="reports-error">{loginError}</div>}<button className="reports-primary" type="submit">安全登录</button></form><small>访问密码由平台管理员在 Railway 环境变量中设置。</small>
  </section></main>;

  return <main className="reports-screen"><div className="reports-wrap">
    <header className="reports-header"><div><a className="reports-back" href="/">← 返回 DataInsight 工作台</a><div className="reports-kicker">DATAINSIGHT / DOCUMENT MANAGEMENT</div><h1>报告中心</h1><p>集中存储、浏览、检索和下载项目报告。</p><p><a href="/research">进入行研报告板块 →</a></p></div><div className="research-account"><span>{isAdmin?"管理员":"普通用户"}</span><button className="reports-logout" onClick={logout}>退出登录</button></div></header>
    {isAdmin&&<section className="reports-upload"><div className="reports-section-title"><div><h2>上传报告</h2><p>支持 PDF、Word、Excel、PowerPoint、CSV、HTML 及其他文件，单个文件最大 12 MB。</p></div><span className="reports-cloud">云端存储</span></div>
      <form onSubmit={upload} className="reports-upload-grid">
        <div><label>报告名称</label><input value={name} onChange={e=>setName(e.target.value)} placeholder="例如：项目分析报告"/></div>
        <div><label>关键词 / 备注</label><input value={description} onChange={e=>setDescription(e.target.value)} placeholder="例如：储能、英国、项目融资"/></div>
        <div className="reports-file-field"><label>选择报告文件</label><input ref={fileRef} type="file" onChange={e=>setFile(e.target.files?.[0]||null)} required/></div>
        <button className="reports-primary reports-upload-button" type="submit" disabled={uploading}>{uploading?"正在上传…":"上传并保存"}</button>
      </form>
      {file&&<div className="reports-selected">已选择：{file.name} · {formatSize(file.size)}</div>}
    </section>}
    <section className="reports-library"><div className="reports-section-title"><div><h2>云端报告库</h2><p>共显示最近 300 份报告，可按名称、文件名和关键词检索。</p></div><button className="reports-refresh" onClick={loadReports}>↻ 刷新</button></div>
      <div className="reports-filters"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="搜索报告名称、文件名或关键词…"/><select value={type} onChange={e=>setType(e.target.value)}><option value="">全部文件类型</option><option value="application/pdf">PDF</option><option value="text/html">HTML</option><option value="text/csv">CSV</option><option value="application/vnd.openxmlformats-officedocument.wordprocessingml.document">Word</option><option value="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet">Excel</option><option value="application/vnd.openxmlformats-officedocument.presentationml.presentation">PowerPoint</option></select></div>
      {error&&<div className="reports-error">{error}</div>}{message&&<div className="reports-success">{message}</div>}
      {loading?<div className="reports-empty">正在加载报告…</div>:reports.length===0?<div className="reports-empty"><div className="reports-empty-icon">▤</div><b>暂时没有匹配的报告</b><span>{isAdmin?"上传第一份报告，建立你的云端资料库。":"暂无匹配的报告，请更换查询条件或稍后查看。"}</span></div>:
      <div className="reports-table-wrap"><table className="reports-table"><thead><tr><th>报告名称</th><th>文件</th><th>大小</th><th>保存时间</th><th>操作</th></tr></thead><tbody>{reports.map(r=><tr key={r.id}><td><b>{r.name}</b>{r.description&&<small>{r.description}</small>}</td><td>{r.file_name}</td><td>{formatSize(Number(r.file_size))}</td><td>{formatDate(r.created_at)}</td><td><button className="reports-download" onClick={()=>download(r)}>下载</button>{isAdmin&&<button className="reports-delete" onClick={()=>removeReport(r)}>删除</button>}</td></tr>)}</tbody></table></div>}
      <div className="reports-footnote">报告内容保存在 Railway PostgreSQL 中；退出登录不会删除已保存文件。</div>
    </section>
  </div></main>;
}
