"use client";

import { useEffect, useState } from "react";
import { LogOut, ShieldCheck } from "lucide-react";
import RankingSources from "./ranking-sources";
import WorkspaceSidebar from "@/app/components/workspace-sidebar";
import { isRankingCategory, rankingCategories, rankingLabel, type RankingCategory } from "@/lib/rankings";

export default function RankingsClient() {
  const [category, setCategory] = useState<RankingCategory>("power");
  const [role, setRole] = useState<"viewer" | "admin" | null>(null);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onLocation = () => {
      const value = new URLSearchParams(window.location.search).get("category");
      setCategory(isRankingCategory(value) ? value : "power");
    };
    onLocation();
    window.addEventListener("popstate", onLocation);
    fetch("/api/auth/report-session", {cache:"no-store"})
      .then(r=>r.json())
      .then(result=>setRole(result.role === "admin" || result.role === "viewer" ? result.role : null))
      .catch(()=>setRole(null))
      .finally(()=>setChecking(false));
    return () => window.removeEventListener("popstate",onLocation);
  }, []);

  function selectCategory(value: RankingCategory) {
    if (value === category) return;
    setCategory(value);
    setError("");
    const url = new URL(window.location.href);
    url.searchParams.set("category",value);
    window.history.replaceState(null,"",url);
  }

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError("");setLoginBusy(true);
    try {
      const response = await fetch("/api/auth/report-login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "登录失败");
      setRole(result.role === "admin" || result.role === "viewer" ? result.role : null);
      setPassword("");
    } catch (err) {setError(err instanceof Error ? err.message : "登录失败");}
    finally {setLoginBusy(false);}
  }

  async function logout() {
    setError("");
    try {
      const response = await fetch("/api/auth/report-logout",{method:"POST"});
      if (!response.ok) throw new Error("退出登录失败");
      setRole(null);
    } catch (err) {setError(err instanceof Error ? err.message : "退出登录失败");}
  }

  const label = rankingLabel(category);
  return <main className="shell rankings-shell">
    <WorkspaceSidebar page="rankings" category={category} onCategory={selectCategory}/>
    <section className="main">
      <header className="topbar research-topbar">
        <div className="breadcrumb">工作空间 <span>/</span> 数据榜单 <span>/</span> {label}</div>
        {role && <div className="research-account"><span><ShieldCheck size={15}/>{role === "admin" ? "管理员" : "普通用户"}</span><button className="research-secondary" onClick={logout}><LogOut size={15}/> 退出登录</button></div>}
      </header>
      {checking ? <div className="reports-loading">正在检查访问权限…</div> : !role ? 
        <div className="research-content"><section className="reports-login"><div className="reports-logo">DI</div><h1>数据榜单</h1><p>使用已有的普通用户或管理员密码登录。</p>
          <form onSubmit={login}><label htmlFor="ranking-password">访问密码</label><input id="ranking-password" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="输入访问密码"/>{error && <div className="reports-error" role="alert">{error}</div>}<button type="submit" className="reports-primary" disabled={loginBusy}>{loginBusy?"登录中…":"安全登录"}</button></form>
        </section></div> :
        <div className="content ranking-content">
          <div className="page-heading ranking-heading"><div><h1>{label}榜单</h1><p>浏览榜单 PDF 文件及来源网页。</p></div></div>
          <div className="ranking-tabs" aria-label="榜单分类">{rankingCategories.map(item=><button key={item.id} className={item.id===category?"selected":""} aria-pressed={item.id===category} onClick={()=>selectCategory(item.id)}>{item.label}</button>)}</div>
          {error && <div className="reports-error" role="alert">{error}</div>}
          <RankingSources key={category} category={category} role={role}/>
        </div>}
    </section>
  </main>;
}
