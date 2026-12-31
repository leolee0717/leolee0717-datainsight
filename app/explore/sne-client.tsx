"use client";
import {useEffect,useRef,useState} from "react";
import {CloudUpload,Database,RefreshCw,ShieldCheck,LogOut} from "lucide-react";
import {parseSneXlsx} from "@/lib/sne-xlsx";
type Role="viewer"|"admin"|null;
type Dataset={id:string;file_name:string;completed_at:string;row_count:number;dates:string[]};
async function request(url:string,init?:RequestInit){
  const res=await fetch(url,{...init,cache:"no-store"});
  const body=await res.json();
  if(!res.ok)throw Error(body.error||"请求失败");
  return body;
}
const post=(url:string,body:unknown)=>request(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
const endpoint="/api/sne/import";
const month=(m:string)=>m.slice(0,4)+"-"+m.slice(4,6);
export default function SneClient(){
  const [role,setRole]=useState<Role>(null),[checking,setChecking]=useState(true),[loading,setLoading]=useState(false);
  const [dataset,setDataset]=useState<Dataset|null>(null),[error,setError]=useState(""),[password,setPassword]=useState("");
  const [busy,setBusy]=useState(false),[progress,setProgress]=useState(""),[reload,setReload]=useState(0);
  const input=useRef<HTMLInputElement>(null);
  const message=(e:unknown)=>e instanceof Error?e.message:"请求失败，请重试";
  async function refresh(){
    setLoading(true);setError("");
    try{const result=await request(endpoint);setDataset(result.dataset);setReload(n=>n+1);}
    catch(e){setError(message(e));}finally{setLoading(false);}
  }
  useEffect(()=>{request("/api/auth/report-session").then(r=>setRole(r.role==="admin"||r.role==="viewer"?r.role:null)).catch(e=>setError(message(e))).finally(()=>setChecking(false));},[]);
  useEffect(()=>{if(role)void refresh();else setDataset(null);},[role]);
  useEffect(()=>{
    if(!busy||!progress)return;
    const prevent=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue="";};
    window.addEventListener("beforeunload",prevent);return()=>window.removeEventListener("beforeunload",prevent);
  },[busy,progress]);
  async function login(e:React.FormEvent){
    e.preventDefault();setError("");setBusy(true);
    try{const r=await post("/api/auth/report-login",{password});setRole(r.role);setPassword("");}
    catch(e){setError(message(e));}finally{setBusy(false);}
  }
  async function logout(){setError("");try{await post("/api/auth/report-logout",{});setRole(null);}catch(e){setError(message(e));}}
  async function upload(file?:File){
    if(!file||busy||role!=="admin")return;
    if(!/\.xlsx$/i.test(file.name)||file.size>250*1024*1024){setError("请选择不超过 250 MB 的 SNE XLSX 工作簿");return;}
    if(dataset&&!window.confirm("导入完整的新版本？当前数据将保留，待新版本完整入库后才切换。"))return;
    setBusy(true);setError("");setProgress("正在验证并读取工作簿…");
    try{
      let id:string|undefined;
      const count=await parseSneXlsx(file,async(rows,offset)=>{
        if(!id)id=(await post(endpoint,{action:"start",fileName:file.name})).id;
        await post(endpoint,{action:"batch",id,offset,rows});
      },n=>setProgress("已写入 "+n.toLocaleString("zh-CN")+" 条明细，请保持页面打开…"));
      setProgress("已写入 "+count.toLocaleString("zh-CN")+" 条，正在计算图表汇总并发布…");
      await post(endpoint,{action:"finish",id,count});
      setProgress("导入完成："+count.toLocaleString("zh-CN")+" 条记录");
      await refresh();
    }catch(e){setError(message(e)+"。如需重试，请重新选择完整工作簿；原已发布版本不受影响。");setProgress("");}
    finally{setBusy(false);if(input.current)input.current.value="";}
  }
  if(checking)return <div className="reports-loading">正在检查访问权限…</div>;
  if(!role)return <section className="reports-login"><div className="reports-logo">DI</div><h1>数据探索</h1><p>登录后查看全球新能源汽车销量与装机量看板。</p><form onSubmit={login}><label htmlFor="sne-password">访问密码</label><input id="sne-password" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="输入平台访问密码"/>{error&&<div className="reports-error" role="alert">{error}</div>}<button className="reports-primary" disabled={busy}>{busy?"登录中…":"安全登录"}</button></form></section>;
  return <section aria-label="SNE 数据探索">
    <div className="page-heading" style={{marginBottom:16}}><div><h1>数据探索</h1><p>全球新能源汽车销量与动力电池装机量 · SNE Research</p></div><div className="research-account"><span><ShieldCheck size={15}/>{role==="admin"?"管理员":"普通用户"}</span><button className="research-secondary" onClick={logout} disabled={busy}><LogOut size={15}/> 退出登录</button></div></div>
    <div className="source-row" style={{alignItems:"center",flexWrap:"wrap",gap:12,marginBottom:12}}>
      <div className="source-file"><div className="file-icon"><Database size={19}/></div><div style={{overflowWrap:"anywhere"}}><b>{dataset?.file_name||"SNE 数据库"}</b><small>{dataset?dataset.row_count.toLocaleString("zh-CN")+" 条明细 · 26 个字段 · "+month(dataset.dates[0])+" 至 "+month(dataset.dates[dataset.dates.length-1]):loading?"读取数据库…":"暂无已发布数据"}</small></div></div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button className="button outline" onClick={refresh} disabled={loading||busy}><RefreshCw size={16}/> 刷新</button>{role==="admin"&&<><button className="button primary" disabled={busy} onClick={()=>input.current?.click()}><CloudUpload size={16}/> {dataset?"更新 Excel 数据":"导入 Excel 数据"}</button><input ref={input} hidden type="file" accept=".xlsx" onChange={e=>{const file=e.target.files?.[0];e.target.value="";void upload(file)}}/></>}</div>
    </div>
    {progress&&<div className="notice" role="status">{progress}</div>}
    {error&&<div className="reports-error" role="alert">{error}</div>}
    {dataset?<div className="panel" style={{padding:0,overflow:"hidden"}}><iframe key={reload} title="全球新能源汽车销量与装机量可视化看板" src={"/api/sne/dashboard?v="+encodeURIComponent(dataset.id)} sandbox="allow-scripts allow-downloads" style={{display:"block",width:"100%",height:"calc(100vh - 220px)",minHeight:720,border:0}}/></div>:!loading&&!error?<div className="panel" style={{padding:28}}><h2>等待 SNE 数据导入</h2><p style={{marginTop:8}}>{role==="admin"?"选择 SNE 标准 XLSX 工作簿（26 字段）。导入完成后自动生成可交互看板。":"管理员发布数据后，即可查看看板。"}</p></div>:null}
  </section>;
}
