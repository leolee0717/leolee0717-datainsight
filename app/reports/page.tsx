import ReportsClient from "./reports-client";
import { Activity, LayoutDashboard, BarChart3, FolderOpen, FileText, BookOpen } from "lucide-react";
import { researchTopics } from "@/lib/research-topics";
export const metadata = { title: "报告中心 | DataInsight", description: "云端报告存储、浏览、查询与下载" };
export default function ReportsPage() {
  return <div className="shell reports-shell">
    <aside className="sidebar workspace-sidebar">
      <a className="brand workspace-brand" href="/"><div className="brand-icon"><Activity size={21}/></div><div><b>DataInsight</b><small>DATA WORKSPACE</small></div></a>
      <div className="nav-label">工作空间</div>
      <a className="nav" href="/" title="数据总览"><LayoutDashboard size={18}/> 数据总览</a>
      <a className="nav" href="/?view=explore" title="数据探索"><BarChart3 size={18}/> 数据探索</a>
      <a className="nav" href="/?view=reports" title="报告库"><FolderOpen size={18}/> 报告库</a>
      <a className="nav active" href="/reports" aria-current="page" title="报告中心"><FileText size={18}/> 报告中心</a>
      <a className="nav" href="/research" title="市场报告"><BookOpen size={18}/> 市场报告</a>
      <nav className="research-topic-nav" aria-label="市场报告主题"><a href="/research?topic=internal">行研部门报告</a><a href="/research?topic=external">三方机构报告</a><div className="research-nested-nav">{researchTopics.map(topic => <a key={topic.id} href={"/research?topic=" + topic.id}>{topic.label}</a>)}</div></nav>
    </aside>
    <section className="main"><ReportsClient /></section>
  </div>;
}
