# DataInsight

数据可视化与云端报告管理平台。

## 功能
- CSV / TSV 数据上传、解析、指标统计、趋势图与数据预览
- CSV 数据导出、HTML 分析报告生成
- 市场报告：行研部门报告与三方机构报告的云端存储、浏览、检索、下载和管理
- 数据榜单：动力、储能和 Tier1，支持 PDF 文件、来源链接、搜索和在线预览
- 市场报告与数据榜单共用密码登录（HttpOnly 会话 Cookie）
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
   - `REPORTS_ACCESS_PASSWORD`：你自行设置的普通用户访问密码。
   - `SESSION_SECRET`：至少 32 个字符的随机字符串。可用 `openssl rand -base64 48` 生成。
3. 重新部署 DataInsight。首次访问市场报告时，服务端会自动创建 `datainsight_reports` 表。
4. 访问 `/research` 或 `/rankings`，使用 `REPORTS_ACCESS_PASSWORD` 登录。

## 数据说明
报告文件内容与元数据保存在 PostgreSQL 的 `datainsight_reports` 表中；退出登录不会删除报告。报告 API 要求有效登录会话。文件上限为 12 MB，列表最多返回最近 300 份报告。

现有首页的旧版“报告库”仍使用浏览器 localStorage。需要迁移的旧报告，可先在原报告库下载 HTML，再进入市场报告上传；旧数据不会自动迁移。

## 技术栈
Next.js 15、React 18、TypeScript、PostgreSQL（pg）、Recharts、PapaParse、Lucide。

## 市场报告（/research）

左侧导航和主题页支持 BNEF、Infolink、SNE Research、Mobility Global。既有市场报告按发布机构名称自动匹配；无法匹配的报告保留在「全部」，可手动调整主题。卡片可展示自定义 JPG/PNG/WebP 封面（2 MB 内），PDF 未指定封面时在浏览器通过 PDF.js 提取首页。对于旧 PDF，在访问卡片时尝试渲染首页；受密码保护或无法解析的文件可手动补充封面。报告文件仍限制为 12 MB。
现有数据库会在首次使用时自动增加两个可空封面字段，不需要添加新的环境变量。所有报告与封面接口继续使用原报告登录会话。

### 权限和报告列表升级

在 Railway 的 DataInsight 应用服务 Variables 中增加 `REPORTS_ADMIN_PASSWORD`，设置一个仅管理员知晓、与 `REPORTS_ACCESS_PASSWORD` 不同的高强度密码（建议使用密码管理器随机生成）。不要将密码提交到 GitHub。保留原 `REPORTS_ACCESS_PASSWORD` 作为普通用户访问密码，保留 `SESSION_SECRET` 和 `DATABASE_URL`。

同一个登录入口根据正确的密码签发带服务器签名的角色会话。普通用户只能浏览、检索、下载及 PDF 在线预览；管理员还可上传、删除、修改研究机构、作者、报告类型及封面。未配置独立管理员密码时所有普通登录都是只读；旧会话自动降为普通用户，管理员需要退出后使用新密码重新登录。两个密码不得相同（相同则只有普通用户权限）。

所有云端报告写入接口均在服务器端验证管理员权限，未登录返回 401，普通用户返回 403。此权限适用于 /research 和 /rankings，不影响首页本地数据分析及浏览器本地报告。数据库首次访问自动添加作者与报告类型字段，原报告和封面保留。已存报告可由管理员补录作者和报告类型。非 PDF 格式支持详情与封面浏览、原文件下载，不做在线全文解析。

市场报告分为行研部门报告（发布机构为行研部门）和三方机构报告（其他发布机构，含 BNEF、Infolink、SNE Research、Mobility Global）。保留原 /research 路径及报告数据。


## 数据榜单（/rankings）

- 左侧树形目录展开数据榜单，可进入动力、储能、Tier1；展开市场报告及三方机构报告可选择机构。旧 `/reports` 入口重定向至市场报告。旧报告中心文件仍保存在原数据库中，未删除。
- 复用既有登录与管理员权限：普通用户可浏览、搜索、预览和下载资料，管理员可上传 PDF（单文件最大 12 MB）、添加来源链接及内容摘要、删除资料。
- 每个分类支持多份资料，存储在 PostgreSQL 表 `datainsight_ranking_sources`，无需新增环境变量。
- 已移除数据榜单页面的 CSV 导入、自动排名与导出界面；旧榜单记录及原接口保留，不删除历史数据。首页的数据探索 CSV 功能不受影响。

### 数据探索：SNE 全球新能源汽车销量与装机量

- 首次使用：打开首页「数据探索」，以已配置的管理员密码登录，选择 SNE 标准 26 字段 XLSX 工作簿（Sheet1）。
- 工作簿由浏览器流式解析，每批最多 4,000 行通过已认证接口写入现有 PostgreSQL，支持最大 250 MB 的标准 XLSX。保持页面打开，直至导入并生成看板完成。
- 数据入库后自动计算按月份、市场、地区、厂商集团、电池供应商、化学体系、动力类型、电池类型、车辆类型及国家/市场/动力类型的汇总；看板提供筛选、趋势、同比和导出。
- 管理员可以上传完整的新版本；完整性检查及汇总成功后才切换，普通用户只读。原始明细与汇总均存储在已有 PostgreSQL 中，不进入 Git 仓库。数据库表按需创建，无须新增环境变量；使用现有 DATABASE_URL 和登录配置。
- 历史版本和未完成导入目前保留于数据库。根据业务保留策略定期清理，以控制存储用量。
