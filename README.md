# HOPELESS · 三符契

写下愿望，点燃烧符——愿望必现，却以你最怕的方式兑现。此后七天，每天凌晨三点，一封没有署名的信写着你之后的日子。而信纸深处，藏着一场只有起疑的人才能走进去的册中谜。

> 早期原型叫《一愿柳》。本仓库为重构后的「三符契」版本：表层恐游 + 里层 ARG 谜题 + 真实邮件后端，三层一体。

## 两种玩法

**线上完整版（部署后）**
1. **登记** —— 在登记页留下邮箱（`POST /api/register`）
2. **入口信** —— 次日凌晨三点收到一封没有署名的信，点「拆开黄纸」确认收信
3. **燃烧页** —— 黄纸三道，朱砂未干；写愿、点燃零至三张符，立契收执（名姓代号一生一张）
4. **七日命运滴灌** —— 每天凌晨三点一封，共七封，正文＝你的专属命运卡当日原文逐字
5. **（隐藏层）** —— 信里处处是暗记：附言末字、缺笔字、残页序数、代号本身……五道门后是那本记你的册子

**离线体验版（双击即玩，无后端）**

| 文件 | 说明 |
| --- | --- |
| `index.html` | 三符契主交互（邮箱→信封→燃烧仪式→结局），GSAP 动画 |
| `reader.html` | 轻度层阅读页：真实 208 卡引擎驱动的七夜故事 |
| `v3/plethose-v3.html`、`plethose-arg-demo-v2.html` | 完整 ARG 演示（五道门真谜、十七字谜、当铺暗记、互亮配对） |
| `truth-pool-demo.html` | 贪嗔痴真相池演示 |
| `真相卡后台.html`、`identity-cards-preview.html` | 卡库后台与人物卡预览台 |

## 后端（Cloudflare Worker + D1）

- 四 API：`/api/register`、`/api/confirm`、`/api/wish`、`/api/verify`（另配 `/api/truth/checkin·pair·peer` 跨玩家交换通道）
- Cron `0 19 * * *`（上海 03:00）：入口信（登记满 24 小时）→ 命运信 d1–d7（确认后逐日）
- D1 存储 users / truth_progress / outbox；KV 登记限频；SMTP 多号轮询，无凭据时自动 DRY_RUN 落 outbox 不外发
- 正文铁律：命运邮件正文 = 人物卡当日原文逐字（前后端同一引擎 `story-engine.mjs`，R9 零分叉）；仅 Day1 尾附按域变体的 TRUTH_HINT（单源 `truth-hint.mjs`）
- 内置契约规则：一生一次、必现但扭曲、禁操控时间类愿望（禁词池拒绝）

## 目录

```
├─ index.html / reader.html      离线体验页
├─ v3/ plethose-v3.html          完整 ARG 演示 v3
├─ pages/index.html              线上登记页（Pages）
├─ pages/burn.html               线上燃烧页（Pages）
├─ worker/
│   ├─ worker.js                 Worker 入口（API + Cron）
│   ├─ smtp-pool.js              SMTP 池（多号轮询 / DRY_RUN）
│   ├─ email-template.js         邮件模板（墨黑底/朱砂按钮/退订带 token）
│   ├─ schema.sql                D1 建表
│   ├─ wrangler.toml             部署配置（database_id/KV id 待填）
│   ├─ .dev.vars.example         密钥模板（复制为 .dev.vars，不入库）
│   └─ test-pipeline.mjs         全链验收脚本
├─ story-engine.mjs              208 卡故事引擎（自 index.html 抽取，勿手改）
├─ cards-engine.mjs              愿望匹配 / 当铺码 / 收执代号
├─ truth-cards.mjs               五道门真谜 / 十七字谜 / 命册碎片
├─ truth-hint.mjs                Day1 暗线变体池单源（12 执念域）
├─ engine-bundle.js              引擎浏览器包（reader 用）
└─ docs/ 主控文档 / 产出清单 / PRD 等
```

## 本地测试

```bash
node worker/test-pipeline.mjs    # 18 项验收全绿即通过（DRY_RUN，不外发、不需任何凭据）
```

## 部署（约十分钟）

前置：163 邮箱开通 SMTP 授权码；Cloudflare 账号；GitHub 已连接本仓库。

```bash
npm install -g wrangler && wrangler login
cd worker
wrangler d1 create pleshose-db              # 把 database_id 填入 wrangler.toml
wrangler kv namespace create PLESHOSE_KV    # 把 id 填入 wrangler.toml
wrangler secret put SMTP_USER               # 163 邮箱账号
wrangler secret put SMTP_PASS               # SMTP 授权码（非登录密码）
#   多号轮询：再 put SMTP_USER_1 / SMTP_PASS_1 …（最多十号）
wrangler d1 execute pleshose-db --file=schema.sql
wrangler deploy                             # 记下输出的 workers.dev 路由
```

前端（Cloudflare Pages 连接 GitHub 仓库，纯静态，输出目录 `/`）：
1. 部署后把 `pages/index.html` 与 `pages/burn.html` 顶部的 `API_BASE` 改成上一步的 Worker 路由
2. `wrangler.toml` 的 `[vars] PAGES_URL / ALLOW_ORIGIN` 改成 Pages 域名（默认 `https://pleshose.pages.dev`）

上线自检：登记一个自己的邮箱 → 次日 03:00 前后收到入口信 → 点「拆开黄纸」→ 燃烧页许愿 → 收执出现名姓代号 → 此后六天每天一封 → 第七封主题是你的愿文。

## 运维与风险监控

- **退订优先**：每封信底部退订链接携带个人 token（`/u?u=<token>`），一键停发，无需回信
- **发送失败**：先发后标（outbox 成功才写 sent_stages），失败下一轮自动重试；连续失败查 Worker 日志（`wrangler tail`）
- **DRY_RUN 判定**：未配置任何 SMTP 凭据时自动只写库不外发——若线上「用户收不到信但后台有记录」，先查 secrets 是否已 put
- **限频**：同 IP 六十秒内重复登记被 KV 拦下；同邮箱一生一次（重复登记返回友好提示）
- **禁词**：操控时间的愿望直接拒绝并出「天地所禁」文案，不会入库绑定卡
- **内容伦理**：全站虚构声明 + 免责（收执背面小字、邮件标识行）；恐怖表达止于文字氛围，无血腥图示；未成年人不宜提示见主控文档 §9

## 文档索引

- 《PLESHOSE-主控文档-整合版.md》—— 总纲：架构 / API / 邮件规范 / 部署 / 路线图
- 《ARG-整合改造-产出清单.md》—— 各层交付物状态总表
- 《PRD-v1.1》及 docs/ 下各专项设计 —— 分层策划、表层沉浸规范、卡库文案标准

## 技术

原生 HTML/CSS/JS（离线页零依赖）；GSAP 动画；Cloudflare Workers + D1 + KV + Cron；nodemailer 风格直连 SMTP（cloudflare:sockets）。
