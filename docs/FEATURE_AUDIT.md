# Yank Note 完整源码审计报告（Feature Audit）

- **审计基线**：上游 `purocean/yn` v3.93.1（`main` 分支）
- **目标版本**：Yank Note Community Edition（社区版，`feature/community-edition` 分支）
- **开源许可证**：GNU Affero General Public License v3.0（AGPL-3.0，保留原作者 `purocean` 版权声明）
- **审计方法**：直接逐文件阅读 Electron 主进程、Koa 后端、Vue 渲染进程、Monaco 编辑器、Markdown-it 插件、扩展系统、网络请求与构建配置，不基于文件名猜测。

---

## 1. 架构与关键文件审计摘要

| 层级 | 核心文件 | 审计结论 |
| --- | --- | --- |
| 依赖与构建 | `package.json`、`bun.lock`、`vite.config.mts`、`electron-builder.json`、`scripts/copy-assets.js` | Electron 41 + Vue 3 + TypeScript + Monaco 0.49 + Markdown-it 14 + Koa 3 + Socket.IO + node-pty + Vitest 4；Windows 打包原仅配置 `nsis` |
| Electron 主进程 | `src/main/app.ts`、`constant.ts`、`config.ts`、`storage.ts`、`menus.ts`、`updater.ts`、`shell.ts`、`extension.ts`、`jsonrpc.ts` | 单窗口全局变量 `let win`；默认数据目录 `~/yank-note`；`updater.ts` 会请求 GitHub 与 `yank-note.com` 检查更新 |
| 本地后端服务 | `src/main/server/index.ts`、`file.ts`、`repository.ts`、`search.ts`、`convert.ts`、`plantuml.ts`、`premium.ts`、`mcp.ts`、`watch-worker.ts` | Koa HTTP + Socket.IO 终端 PTY；文档历史使用 ZIP 归档（`adm-zip`）；`premium.ts` 使用公钥离线校验官方 `LicenseToken` |
| 渲染进程核心 | `src/renderer/startup.ts`、`plugins.ts`、`types.ts`、`others/premium.ts`、`others/setting-schema.ts`、`others/extension.ts` | 插件通过 `plugins.ts` 集中注册；右侧面板由 `ContentRightSide.vue` 动态注册；预览渲染位于独立 iframe（`DefaultPreviewer.vue` + `DefaultPreviewerRender.ce.vue`） |
| 主题与编辑器 | `src/renderer/services/theme.ts`、`services/editor.ts`、`components/MonacoEditor.vue`、`plugins/status-bar-theme.ts` | 原生仅 3 个主题值（`light`、`dark`、`system`），且 `dark`/`system` 经 `getPurchased()` 门控；预览 iframe 与编辑器共享同一主题 |
| 扩展与第三方 | `src/main/extension.ts`、`src/renderer/others/extension.ts`、`components/ExtensionManager.vue` | 扩展从 npm registry 拉取 `yank-note-registry` 索引并下载 tarball；包含 `requirements.premium` 标记的闭源/第三方扩展 |
| 网络请求审计 | `src/main/updater.ts`、`src/renderer/support/ga.ts`、`src/main/server/premium.ts`、`src/renderer/others/extension.ts` | 上游联网点：① 自动更新（`yank-note.com`/GitHub）；② 扩展市场（npm registry）；③ PlantUML 可选远端 API；④ 用户主动触发的链接/图床 |

---

## 2. 官方高级功能门控（`getPurchased()`）精确盘点

通过全文检索 `getPurchased` 与 `showPremium`，确认上游开源代码中存在以下精确门控点：

1. **暗色 / 跟随系统主题**：`src/renderer/services/theme.ts:46`、`src/renderer/startup.ts:125,167`、`src/renderer/plugins/status-bar-theme.ts:22`
2. **文档历史版本标记/注释**：`src/renderer/components/DocHistory.vue:184`
3. **Markdown 内嵌 JS 宏执行 `[= ... =]`**：`src/renderer/plugins/markdown-macro.ts:139,155,316`
4. **AI Copilot 入口引导**：`src/renderer/plugins/ai-copilot.ts`（引导安装外部扩展 `@yank-note/extension-ai-copilot`）
5. **标记 `requirements.premium` 的外部扩展安装/启用**：`src/renderer/components/ExtensionManager.vue:443`
6. **官方高级版购买/激活弹窗与状态栏入口**：`src/renderer/components/Premium.vue`、`src/renderer/plugins/status-bar-premium.ts`、`src/renderer/plugins/get-started/GetStarted.vue`

> **合规边界声明**：社区版引入独立的 `CommunityCapability` 模块实现自有本地能力，**严禁**伪造官方 `LicenseToken` 或篡改 `getPurchased()` 返回值；对需要第三方商业授权的闭源扩展继续保留原始校验，不进行绕过。

---

## 3. 完整功能审计矩阵

| 功能名称 | 对应源码文件 | 实现位置 | 是否完整开源 | 是否依赖外部扩展 | 是否依赖远程服务 | 是否需要第三方授权 | 社区版实现方案 | 修改风险 | 测试方法 | 当前实现状态 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 应用与编辑器主题系统（Dark / System / 多主题） | `src/renderer/services/theme.ts`, `src/renderer/services/editor.ts`, `src/renderer/startup.ts`, `src/renderer/plugins/status-bar-theme.ts`, `src/renderer/others/themes.ts` | Renderer | 是（AGPL-3.0） | 否 | 否（完全离线） | 否 | 通过社区能力注册表解锁，并新增 11+ 离线主题（含精确 VSCode Dark+、One Dark、GitHub Light/Dark、Dracula、Monokai、Solarized Light/Dark）、自定义 Monaco JSON 主题、自定义 CSS、行号/Minimap/折叠/换行/行高/行内代码装饰/Sticky Scroll | 低（需确保 Monaco defineTheme 与 CSS 变量同步） | 单元测试校验主题定义与色值；验证重启持久化 | 待实现 -> 阶段 3 |
| 独立 Markdown 预览主题系统 | `src/renderer/plugins/preview-theme.ts`, `src/renderer/components/DefaultPreviewer.vue`, `src/main/server/index.ts` | Renderer + Main | 是（社区版新增） | 否 | 否（完全离线） | 否 | 利用现有预览 iframe 隔离特性，仅在预览 `iframe.contentDocument` 注入独立明暗模式、预设预览样式、自定义 CSS 文件与自定义主题目录，实现编辑深色/预览浅色等组合 | 低（iframe 天然隔离，不影响主工作台） | 单元测试校验 CSS 生成与模式解析；检查编辑区样式无污染 | 待实现 -> 阶段 3 |
| 文档历史版本管理与标记 | `src/main/server/file.ts`, `src/main/server/index.ts`, `src/renderer/components/DocHistory.vue`, `src/renderer/support/api.ts` | Main + Renderer | 是（AGPL-3.0） | 否 | 否（本地 ZIP） | 否 | 解锁本地版本标记/星标，新增自定义历史目录、保留天数/容量清理（保护星标版本）、手动快照、关键词检索历史、导出单版本或历史 ZIP 包 | 中（涉及文件读写与清理，须严格校验路径并保留星标） | Vitest 测试快照/搜索/保留策略/路径校验 | 待实现 -> 阶段 5 |
| 未保存草稿崩溃恢复 | `src/renderer/plugins/draft-recovery.ts`, `src/main/server/index.ts` | Renderer + Main | 是（社区版新增） | 否 | 否（本地目录） | 否 | 在独立 `drafts/` 目录定时持久化脏文档草稿，正常保存后自动清理，异常退出重启时提示恢复 | 低（不影响原文件写入） | 单元测试草稿写入/恢复/清理流程 | 待实现 -> 阶段 5 |
| Markdown 内嵌 JS 宏 `[= ... =]` | `src/renderer/plugins/markdown-macro.ts` | Renderer | 是（AGPL-3.0） | 否 | 否 | 否 | 通过社区能力注册表解锁本地宏；保留 `env.safeMode` 对库外文件的拦截，并新增安全确认选项防止未授权文档自动执行脚本 | 中（安全敏感，必须默认保留库外禁用及安全提示） | 单元测试安全门控逻辑与宏求值 | 待实现 -> 阶段 4 |
| KaTeX / LaTeX 数学公式 | `src/renderer/plugins/markdown-katex.ts` | Renderer | 是（MIT/AGPL） | 否 | 否（本地打包） | 否 | 完整保留上游内置 KaTeX + mhchem 离线渲染能力 | 极低 | 验证行内与块级公式渲染 | 已内置（保留） |
| 思维导图（MindMap） | `src/renderer/plugins/markdown-mind-map.ts`, `src/renderer/public/kity/*` | Renderer | 是（BSD/AGPL） | 否 | 否（本地打包） | 否 | 完整保留上游内置 KityMinder 离线渲染与导出能力 | 极低 | 验证 `.mindmap` 列表渲染 | 已内置（保留） |
| PlantUML 图表 | `src/renderer/plugins/markdown-plantuml.ts`, `src/main/server/plantuml.ts` | Renderer + Main | 是（AGPL-3.0） | 否（依赖本地 JRE） | 否（可本地运行，亦支持自定义 API） | 否 | 完整保留本地 `plantuml.jar` 渲染；离线无 JRE 时给出清晰本地提示 | 低 | 保留上游既有 PlantUML 测试 | 已内置（保留） |
| Graphviz DOT 图表 | `src/renderer/plugins/markdown-graphviz.ts`, `src/main/server/index.ts` | Renderer + Main | 是（社区版新增） | 否（可选本地 `dot` CLI） | 否（完全离线） | 否 | 新增 `graphviz`/`dot` 代码块插件，后端通过 `execFile` 安全调用本地 `dot -Tsvg` 渲染 SVG，未安装时展示友好安装指引与源码回退 | 低（禁用 shell 拼接，防命令注入） | 单元测试 Graphviz 校验与调用逻辑 | 待实现 -> 阶段 4 |
| Mermaid / ECharts / Draw.io / Luckysheet | `markdown-mermaid.ts`, `markdown-echarts.ts`, `markdown-drawio.ts`, `markdown-luckysheet.ts` | Renderer（存根） | 仅存根开源；扩展为独立包 | 是（`@yank-note/extension-*`） | 首次安装依赖 npm 或本地包 | 视扩展自身许可证 | 保留与官方扩展 API 的完全兼容，并在扩展管理器新增本地离线包（目录/`.tgz`/`.zip`）安装能力；明确标注外部扩展依赖，不虚构未打包引擎 | 低 | 测试本地扩展安装与存根提示 | 待增强 -> 阶段 6 |
| HTML 嵌入式 Applet 与代码运行 | `markdown-applet.ts`, `markdown-html.ts`, `markdown-code-run.ts`, `src/main/server/run.ts` | Renderer + Main | 是（AGPL-3.0） | 否 | 否 | 否 | 完整保留，且保持 `safeMode` 与 HTML 标签/属性净化机制（拦截 `<script>`、`on*`、`srcdoc`） | 低 | 保留上游安全测试 | 已内置（保留） |
| TOC / 脚注 / 任务列表 / 表格 / 标题编号 / 代码高亮与复制 / 图片缩放 | `markdown-toc.ts`, `markdown-footnote.ts`, `markdown-task-list.ts`, `markdown-table.ts`, `markdown-heading-number.ts`, `markdown-code-highlight.ts`, `markdown-code-copy.ts`, `image-viewer.tsx` | Renderer | 是（AGPL-3.0） | 否 | 否 | 否 | 完整保留全部上游内置 Markdown 渲染增强插件 | 极低 | 运行上游渲染单元测试 | 已内置（保留） |
| 独立社区版 AI 助手（多模型/文档问答/改写/代码辅助） | `src/main/server/community-ai.ts`, `src/renderer/services/community-ai.ts`, `src/renderer/components/CommunityAiPanel.vue`, `src/renderer/plugins/community-ai.ts`, `src/renderer/plugins/ai-copilot.ts` | Main + Renderer | 是（社区版独立实现） | 否（不依赖付费扩展） | 仅当用户主动配置并触发时连接用户自选模型/本地 Ollama | 用户自行提供 API Key 或本地模型 | 独立实现 OpenAI 兼容 / Gemini / DeepSeek / Ollama / LM Studio 多 Provider 适配，本地加密保存密钥，提供右侧边栏面板 + 编辑器选中快捷菜单 + 独立 AI 设置页 + 流式输出与停止 + Token 统计 | 中（需防密钥泄漏、支持代理/超时/取消请求、默认不上传文档） | 单元测试 Provider 路由、SSE 解析、密钥脱敏、取消控制 | 待实现 -> 阶段 7 |
| 多会话 AI Agent CLI 终端 | `src/renderer/components/Terminal.vue`, `src/renderer/components/Xterm.vue`, `src/main/server/index.ts`, `src/main/shell.ts` | Renderer + Main | 是（AGPL-3.0 + 社区增强） | 否（调用用户本机 CLI） | 否（由用户本地 CLI 决定） | 否 | 升级终端为多标签多会话 PTY；预置 Codex / Claude Code / Gemini CLI / OpenCode / AGY / PowerShell / CMD / Git Bash / WSL Profile；支持发送当前文档路径/选中文本到终端及插回结果，执行命令前二次确认 | 中（需校验命令与参数数组，防止 shell 注入） | 单元测试 Profile 校验、安全参数构造与多会话状态 | 待实现 -> 阶段 7 |
| 多窗口与 AI Agent 文件并发修改同步 | `src/main/app.ts`, `src/main/menus.ts`, `src/renderer/plugins/watch-file-refresh.ts`, `src/renderer/plugins/file-tree-functions.ts` | Main + Renderer | 是（AGPL-3.0 + 社区增强） | 否 | 否 | 否 | 主进程升级为多窗口集合管理，共享本地 Koa 后端；支持外部打开默认当前窗口新标签并可切换新窗口；增强外部修改防抖刷新与脏文件非破坏性冲突对比弹窗 | 中（须避免多窗口关闭时误杀共享后端或覆盖未保存编辑） | 单元测试窗口路由策略与文件冲突决策逻辑 | 待实现 -> 阶段 5 |
| 插件与扩展管理（含离线安装与许可透明化） | `src/main/extension.ts`, `src/renderer/others/extension.ts`, `src/renderer/components/ExtensionManager.vue` | Main + Renderer | 是（AGPL-3.0） | 管理外部扩展 | 在线安装依赖 npm，本地安装离线 | 第三方闭源扩展保留原授权校验 | 新增从本地目录/`.tgz`/`.zip` 安装扩展接口与 UI；清晰展示扩展许可证与来源，**不绕过**任何第三方商业扩展的 `requirements.premium` 检查 | 低 | 单元测试本地扩展解包校验逻辑 | 待实现 -> 阶段 6 |
| 品牌隔离、独立数据目录、配置备份迁移与自动更新禁用 | `src/main/constant.ts`, `src/main/config.ts`, `src/main/updater.ts`, `src/main/server/config-migration.ts`, `src/renderer/plugins/status-bar-help.tsx` | Main + Renderer | 是（AGPL-3.0 + 社区增强） | 否 | 否（默认关闭自动更新） | 否 | `appId=com.yanknote.ce`、独立目录 `~/yank-note-ce`、默认关闭自动更新（绝不请求官方更新服）、启动配置自动备份 + 从旧 `~/yank-note` 显式迁移工具与回滚保障、完整社区版关于信息与版权致谢 | 中（须兼容 `--data-dir` 与既有测试环境） | 单元测试备份、迁移与 updater 默认关闭行为 | 待实现 -> 阶段 2 |
| 官方闭源 Premium 扩展与官方在线付费服务 | `src/renderer/others/premium.ts`, `src/main/server/premium.ts`, `src/renderer/components/Premium.vue` | 仅校验客户端开源 | 否（官方服务端/商业扩展闭源） | 是 | 是 | 是（官方授权） | 保留原始合法接口不伪造/不破解；社区版自有能力通过独立 `CommunityCapability` 提供，不依赖官方授权或激活服务器 | 低 | 单元测试确认社区能力不篡改 `getPurchased()` | 已明确边界 |

---

## 4. 风险与安全审计结论

1. **安全基线保留**：
   - 继续保留 `env.safeMode` 对库外文件自动禁用的保护（宏、Applet、代码执行、ECharts）。
   - 继续保留 `markdown-html.ts` 对 `<script>`、`on*` 事件属性及 `srcdoc` 的过滤。
   - 新增社区版 AI 密钥存储绝不硬编码、不写入前端 `localStorage` 明文、不输出到日志；优先调用 Electron `safeStorage` 加密存储。
   - 新增 Graphviz 与 Agent Terminal 后端命令调用一律采用 `execFile` / `pty.spawn(cmd, args)` 参数数组模式，禁止字符串拼接注入。
2. **上游同步友好性**：
   - 社区版新增能力集中在 `src/share/community.ts`、`src/main/server/community-ai.ts`、`src/main/server/config-migration.ts`、`src/renderer/others/community.ts`、`src/renderer/others/themes.ts`、`src/renderer/plugins/preview-theme.ts`、`src/renderer/plugins/community-ai.ts`、`src/renderer/plugins/markdown-graphviz.ts`、`src/renderer/plugins/draft-recovery.ts` 等独立模块，最小化修改上游核心文件，便于后续 `git merge`/`rebase` 同步上游更新。
