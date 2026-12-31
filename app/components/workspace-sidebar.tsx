"use client";

import { useEffect, useState } from "react";
import { Activity, BookOpen, BarChart3, ChevronDown, ChevronRight, CloudUpload, FolderOpen, LayoutDashboard, Menu, Trophy, X } from "lucide-react";
import { researchTopics, type TopicFilter } from "@/lib/research-topics";
import { rankingCategories, type RankingCategory } from "@/lib/rankings";

type Props = {
  page: "home" | "research" | "rankings";
  view?: string;
  reportCount?: number;
  onView?: (view: string) => void;
  topic?: TopicFilter;
  onTopic?: (topic: TopicFilter) => void;
  topicCounts?: Partial<Record<TopicFilter, number>>;
  category?: RankingCategory;
  onCategory?: (category: RankingCategory) => void;
};

export default function WorkspaceSidebar({ page, view = "overview", reportCount, onView, topic = "all", onTopic, topicCounts, category = "power", onCategory }: Props) {
  const [branch, setBranch] = useState<"research" | "rankings" | null>(page === "home" ? null : page);
  const [external, setExternal] = useState(page === "research" && topic !== "all" && topic !== "internal");
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    if (page === "research") { setBranch("research"); setExternal(topic !== "all" && topic !== "internal"); }
    if (page === "rankings") setBranch("rankings");
  }, [page, topic, category]);

  const toggleBranch = (next: "research" | "rankings") => setBranch(old => old === next ? null : next);
  const homeLink = (id: string, label: string, Icon: typeof LayoutDashboard) => {
    const selected = page === "home" && view === id;
    return <a className={"nav" + (selected ? " active" : "")} aria-current={selected ? "page" : undefined} href={id === "overview" ? "/" : "/?view=" + id} onClick={e => {
      if (onView && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) { e.preventDefault(); onView(id); setBranch(null); setMobileOpen(false); }
    }}><Icon size={18}/><span>{label}</span>{id === "reports" && reportCount !== undefined && <span className="count">{reportCount}</span>}</a>;
  };
  function topicLink(id: TopicFilter, label: string) {
    const selected = page === "research" && topic === id;
    return <a key={id} className={"tree-link" + (selected ? " selected" : "")} href={id === "all" ? "/research" : "/research?topic=" + id} aria-current={selected ? "page" : undefined} onClick={e => {
      if (onTopic && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {e.preventDefault(); onTopic(id); setMobileOpen(false);}
    }}><span>{label}</span>{topicCounts?.[id] !== undefined && <span className="tree-count">{topicCounts[id]}</span>}</a>;
  }
  return <aside className="sidebar workspace-sidebar tree-sidebar">
    <div className="tree-brand-row"><a className="brand workspace-brand" href="/"><div className="brand-icon"><Activity size={21}/></div><div><b>DataInsight</b><small>DATA WORKSPACE</small></div></a><button className="tree-mobile-toggle" aria-label={mobileOpen ? "收起目录" : "展开目录"} aria-expanded={mobileOpen} aria-controls="workspace-directory" onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X size={20}/> : <Menu size={20}/>}<span>目录</span></button></div>
    <nav id="workspace-directory" className={"tree-directory" + (mobileOpen ? " mobile-open" : "")} aria-label="工作空间目录">
      <div className="nav-label">工作空间</div>
      {homeLink("overview", "数据总览", LayoutDashboard)}
      {homeLink("explore", "数据探索", BarChart3)}
      {homeLink("reports", "报告库", FolderOpen)}
      <button className={"nav tree-branch" + (page === "rankings" ? " active" : "")} aria-expanded={branch === "rankings"} aria-controls="ranking-directory" onClick={() => toggleBranch("rankings")}><Trophy size={18}/><span>数据榜单</span>{branch === "rankings" ? <ChevronDown size={15}/> : <ChevronRight size={15}/>}</button>
      {branch === "rankings" && <div id="ranking-directory" className="tree-children">{rankingCategories.map(item => {
        const selected = page === "rankings" && category === item.id;
        return <a key={item.id} className={"tree-link" + (selected ? " selected" : "")} href={"/rankings?category=" + item.id} aria-current={selected ? "page" : undefined} onClick={e => {if (onCategory && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {e.preventDefault(); onCategory(item.id);setMobileOpen(false);}}}>{item.label}</a>;
      })}</div>}
      <button className={"nav tree-branch" + (page === "research" ? " active" : "")} aria-expanded={branch === "research"} aria-controls="market-directory" onClick={() => toggleBranch("research")}><BookOpen size={18}/><span>市场报告</span>{branch === "research" ? <ChevronDown size={15}/> : <ChevronRight size={15}/>}</button>
      {branch === "research" && <div id="market-directory" className="tree-children">
        {topicLink("all", "全部报告")}
        {topicLink("internal", "行研部门报告")}
        <button className={"tree-link tree-group" + (page === "research" && topic !== "all" && topic !== "internal" ? " selected-group" : "")} aria-expanded={external} aria-controls="external-directory" onClick={() => setExternal(!external)}><span>三方机构报告</span>{external ? <ChevronDown size={14}/> : <ChevronRight size={14}/>}</button>
        {external && <div id="external-directory" className="tree-children tree-subchildren">{topicLink("external", "全部三方报告")}{researchTopics.map(item => topicLink(item.id, item.label))}</div>}
      </div>}
    </nav>
    <div className="side-bottom"><div className="storage-icon"><CloudUpload size={18}/></div><b>云端工作区</b><p>市场报告与数据榜单统一存储。</p></div>
  </aside>;
}
