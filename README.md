# `@plinth-lab/deckcore-mcp`

**简体中文** | [English](#english)

> **磐台 Plinth DeckCore 官方零依赖本地 MCP Server & CLI**
>
> 为 Claude Code、Cursor、Codex、Antigravity 等 AI 编程助手提供实时、确定性的 API 查询能力：覆盖 Vue 3 UI 组件（`@plinth-lab/deckcore-ui`）、十万行类 Excel 网格与排序引擎（`@plinth-lab/deckcore-grid`）、14 套亮/暗主题与 `--fd-*` 设计变量、Page Schema 协议、`taskd` 异步任务 API 与官方文档检索。

- **运行要求**：Node.js >= 18（零第三方 npm 依赖）
- **官网文档**：https://plinth-lab.com/guide/ai-agent-ready

---

## 快速接入 AI 编程客户端

### Claude Code

```bash
claude mcp add plinth-deckcore -- npx -y @plinth-lab/deckcore-mcp
```

### Cursor（`.cursor/mcp.json`） / Antigravity（`mcp_config.json`）

```json
{
  "mcpServers": {
    "plinth-deckcore": {
      "command": "npx",
      "args": ["-y", "@plinth-lab/deckcore-mcp"]
    }
  }
}
```

### Codex（`~/.codex/config.toml`）

```toml
[mcp_servers.plinth-deckcore]
command = "npx"
args = ["-y", "@plinth-lab/deckcore-mcp"]
```

---

## 内置 MCP 工具（11 个）与资源（2 个）

| 工具名 | 参数 | 说明 |
| --- | --- | --- |
| `list_components` | `package?: "all" \| "deckcore-ui" \| "deckcore-grid"`, `query?: string` | 列出组件及所属包（36 个组件） |
| `get_component` | `name: string` | 查询单个组件的完整 Props、Emits、Slots、类型与 Vue 3 示例 |
| `list_theme_presets` | `mode?: "all" \| "light" \| "dark"`, `includeTokens?: boolean` | 列出 14 套亮/暗主题预设与 `--fd-*` 语义 CSS 变量 |
| `list_grid_apis` | `query?: string` | 查询类 Excel 网格、TypedArray 多列排序与 SheetJS 按需加载 API |
| `get_schema_reference` | `section?: "all" \| "filters" \| "columns" \| "form" \| "actions" \| "report" \| "options"` | 查询 Page Schema TypeScript 接口与字段定义 |
| `get_taskd_api` | `topic?: "all" \| "jobs" \| "pipeline" \| "auth" \| "drivers"` | 查询 `taskd` HTTP API、二维 Pipeline、认证与存储驱动 |
| `search_docs` | `query: string`, `limit?: number` | 全文检索官方指南文档并返回精准片段 |
| `list_extension_context` | `resource?: string` | 只读读取在线 DeckCore 后台的 JSON 容器、表单分组、组件与已有扩展字段 |
| `preview_extension_field` | `resource?: string`, `draft: object` | 只读干跑扩展字段草稿，返回差异与 `preview_token`，不写配置 |
| `propose_extension_field` | `resource?: string`, `draft: object`, `reason?: string`, `proposer?: string` | 创建待人工审批提案，永不直接写生产配置 |
| `get_proposal_status` | `proposal_id?: string`, `status?: string` | 查询提案审批结果或列出待审提案 |

内置 MCP Resources：`deckcore://llms.txt`、`deckcore://manifest.json`。

### 后端最新能力索引

结构化清单 `data/deckcore-manifest.json` 已收录商业后端的核心能力。可直接用 `search_docs` 按类名或能力名检索：

| 能力 | 核心入口 | 索引内容 |
| --- | --- | --- |
| 纵表指标编译 | `ReportDefinition::metricCompiler()`、`ReportConfigBuilder::metricCompiler()` | 自定义指标 SQL、跳过主表 SELECT 与默认聚合回退 |
| 附加事实表 | `ReportConfigBuilder::secondaryFact()`、`secondaryFacts()` | 多事实表同维度合并、字段映射与冲突策略 |
| 报表结果缓存 | `ReportQueryCache` | PSR-16 形态存储、数据域隔离、TTL、刷新与绕过缓存 |
| 定时报表与预警 | `ScheduledReportService` | 订阅归一化、taskd CronSpec、阈值/环比通知与渠道报文 |
| 企业 OAuth | `EnterpriseOAuthAdapter` | 飞书、企业微信、钉钉登录与组织目录差异同步 |
| 多级审批 | `ApprovalWorkflowService` | 串行阶段、any/all 会签、卡片回调、提交与回滚 |
| 数据脱敏治理 | `DataMaskingGovernance` | 角色列策略、导出配额、隐形水印与自定义脱敏器 |
| 配置快照发布 | `ConfigSnapshotService` | Dev/Staging/Prod 快照、差异、签名校验与回滚 |
| 统一 AI 网关 | `AiGatewayService` | 内置/BYOK 策略、角色降权、出站脱敏与 SSRF 防护 |

```bash
node packages/mcp-server/bin/deckcore-mcp.mjs --query search_docs   '{"query":"AiGatewayService","limit":5}'
```

## 命令行直查模式（无需 MCP 客户端）

```bash
npx -y @plinth-lab/deckcore-mcp --check
npx -y @plinth-lab/deckcore-mcp --list-tools
npx -y @plinth-lab/deckcore-mcp --query get_component '{"name":"ExcelPreviewGrid"}'
npx -y @plinth-lab/deckcore-mcp --query list_theme_presets '{"mode":"dark","includeTokens":true}'
```

---

<a id="english"></a>

# `@plinth-lab/deckcore-mcp` (English)

Zero-dependency local MCP Server & CLI for **Plinth DeckCore**. Provides instant, deterministic access to Vue 3 UI primitives (`@plinth-lab/deckcore-ui`), 100k-row Excel virtual grid & sorting APIs (`@plinth-lab/deckcore-grid`), 14 built-in light/dark theme presets & `--fd-*` design tokens, Page Schema contracts, `taskd` HTTP API, and guide documentation.

- **Requirement**: Node.js >= 18 (zero external npm dependencies)
- **Docs**: https://plinth-lab.com/guide/ai-agent-ready

## Configure in AI Coding Clients

### Claude Code

```bash
claude mcp add plinth-deckcore -- npx -y @plinth-lab/deckcore-mcp
```

### Cursor (`.cursor/mcp.json`) / Antigravity (`mcp_config.json`)

```json
{
  "mcpServers": {
    "plinth-deckcore": {
      "command": "npx",
      "args": ["-y", "@plinth-lab/deckcore-mcp"]
    }
  }
}
```

### Codex (`~/.codex/config.toml`)

```toml
[mcp_servers.plinth-deckcore]
command = "npx"
args = ["-y", "@plinth-lab/deckcore-mcp"]
```

## Exposed MCP Tools (11) & Resources (2)

| Tool | Parameters | Description |
| --- | --- | --- |
| `list_components` | `package?: "all" \| "deckcore-ui" \| "deckcore-grid"`, `query?: string` | List components with package ownership |
| `get_component` | `name: string` | Full props, emits, slots, types, install & Vue 3 example |
| `list_theme_presets` | `mode?: "all" \| "light" \| "dark"`, `includeTokens?: boolean` | 14 built-in presets + optional `--fd-*` CSS tokens |
| `list_grid_apis` | `query?: string` | Grid components, TypedArray sorting & SheetJS loader APIs |
| `get_schema_reference` | `section?: "all" \| "filters" \| "columns" \| "form" \| "actions" \| "report" \| "options"` | Page Schema TypeScript interfaces |
| `get_taskd_api` | `topic?: "all" \| "jobs" \| "pipeline" \| "auth" \| "drivers"` | `taskd` HTTP API, pipeline, auth & drivers |
| `search_docs` | `query: string`, `limit?: number` | Ranked full-text search across guide docs |
| `list_extension_context` | `resource?: string` | Read-only live context for JSON containers, form groups, components, and extension fields |
| `preview_extension_field` | `resource?: string`, `draft: object` | Read-only field proposal dry run with diff and `preview_token` |
| `propose_extension_field` | `resource?: string`, `draft: object`, `reason?: string`, `proposer?: string` | Create a pending human-review proposal without writing production config |
| `get_proposal_status` | `proposal_id?: string`, `status?: string` | Check proposal approval state or list pending proposals |

Resources: `deckcore://llms.txt`, `deckcore://manifest.json`.

### Backend capability index

The structured manifest indexes the latest commercial backend capabilities. Use `search_docs` with the class name or capability name:

| Capability | Core entry point | What is indexed |
| --- | --- | --- |
| Pivoted metric compilation | `ReportDefinition::metricCompiler()`, `ReportConfigBuilder::metricCompiler()` | Custom SQL metrics, skipped main SELECT, and default aggregation fallback |
| Secondary fact tables | `ReportConfigBuilder::secondaryFact()`, `secondaryFacts()` | Multi-fact dimension merges, field mapping, and conflict policy |
| Report result cache | `ReportQueryCache` | PSR-16-style storage, data-scope isolation, TTL, refresh, and bypass |
| Scheduled reports | `ScheduledReportService` | Subscription normalization, taskd CronSpec, alert rules, and channel payloads |
| Enterprise OAuth | `EnterpriseOAuthAdapter` | Feishu, WeCom, DingTalk login and organization directory sync |
| Approval workflow | `ApprovalWorkflowService` | Serial stages, any/all quorum, card callbacks, commit, and rollback |
| Data masking | `DataMaskingGovernance` | Role-column policy, export quotas, watermark payloads, and custom maskers |
| Config snapshots | `ConfigSnapshotService` | Dev/Staging/Prod snapshots, diffs, signature checks, and rollback |
| AI gateway | `AiGatewayService` | Built-in/BYOK policy, role downgrade, outbound redaction, and SSRF protection |

```bash
node packages/mcp-server/bin/deckcore-mcp.mjs --query search_docs   '{"query":"AiGatewayService","limit":5}'
```

## Direct CLI Usage (No MCP Client Required)

```bash
npx -y @plinth-lab/deckcore-mcp --check
npx -y @plinth-lab/deckcore-mcp --list-tools
npx -y @plinth-lab/deckcore-mcp --query get_component '{"name":"FdVirtualSelect"}'
npx -y @plinth-lab/deckcore-mcp --query search_docs '{"query":"RBAC","limit":3}'
```

## License

MIT © 2026 Plinth Lab
