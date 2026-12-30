# DataInsight

数据可视化与报告存储平台（MVP）。

## 当前功能
- CSV / TSV 文件上传与解析
- 自动识别字段、数据行数和数值列
- 指标趋势图、合计、平均值、首末期变化
- 数据表格预览与 CSV 导出
- 生成 HTML 分析报告并下载
- 报告库：本地保存、搜索、下载和删除

## 本地运行
```bash
npm install
npm run dev
```
访问 http://localhost:3000

## 技术栈
Next.js 14、React 18、TypeScript、Recharts、PapaParse、Lucide。

## 数据与存储说明
当前版本为纯前端 MVP。上传的数据仅在当前页面内存中处理；报告元数据和 HTML 内容保存在浏览器 localStorage 中。它不是云端多用户存储，也没有服务端数据库或账号系统。生产部署前建议接入 PostgreSQL、对象存储（S3 / MinIO）、身份认证和服务端文件校验。
