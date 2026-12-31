import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "DataInsight — 数据分析与市场报告",
  description: "上传数据、探索趋势、生成并管理可下载的数据分析报告。"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}