# DataInsight

数据可视化与云端报告管理平台。

## 功能
- CSV / TSV 数据上传、解析、指标统计、趋势图与数据预览
- CSV 数据导出、HTML 分析报告生成
- 独立报告中心：云端文件存储、浏览、关键词查询、类型筛选、下载和删除
- 报告中心密码登录（HttpOnly 会话 Cookie）
- 支持 PDF、Word、Excel、PowerPoint、CSV、HTML 及其他文件类型，单文件最大 12 MB

## 本地运行
```bash
npm install
npm run dev
```
访问 http://localhost:3000

## Railway 部署配置

1. 在同一个 Railway Project 中新增 PostgreSQL 服务。
2. 在 DataInsight 应用服务的 Variables 中添加：
   - `DATABASE_URL`：引用 PostgreSQL 服务提供的连接字符串（Railway 通常可使用变量引用，例如 `${{Postgres.DATABASE_URL}}`，具体服务名以你的项目为准）。
   - `REPORTS_ACCESS_PASSWORD`：你自行设置的报告中心登录密码。
   - `SESSION_SECRET`：至少 32 个字符的随机字符串。可用 `openssl rand -base64 48` 生成。
3. 重新部署 DataInsight。首次访问报告中心时，服务端会自动创建 `datainsight_reports` 表。
4. 访问 `/reports`，使用 `REPORTS_ACCESS_PASSWORD` 登录。

## 数据说明
报告文件内容与元数据保存在 PostgreSQL 的 `datainsight_reports` 表中；退出登录不会删除报告。报告中心 API 要求有效登录会话。文件上限为 12 MB，列表最多返回最近 300 份报告。

现有首页的旧版“报告库”仍使用浏览器 localStorage。需要迁移的旧报告，可先在原报告库下载 HTML，再进入新报告中心上传；旧数据不会自动迁移。

## 技术栈
Next.js 15、React 18、TypeScript、PostgreSQL（pg）、Recharts、PapaParse、Lucide。
