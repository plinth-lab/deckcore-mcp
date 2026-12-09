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

## 内置 MCP 工具（7 个）与资源（2 个）

| 工具名 | 参数 | 说明 |
| --- | --- | --- |
| `list_components` | `package?: "all" \| "deckcore-ui" \| "deckcore-grid"`, `query?: string` | 列出组件及所属包（36 个组件） |
| `get_component` | `name: string` | 查询单个组件的完整 Props、Emits、Slots、类型与 Vue 3 示例 |
| `list_theme_presets` | `mode?: "all" \| "light" \| "dark"`, `includeTokens?: boolean` | 列出 14 套亮/暗主题预设与 `--fd-*` 语义 CSS 变量 |
| `list_grid_apis` | `query?: string` | 查询类 Excel 网格、TypedArray 多列排序与 SheetJS 按需加载 API |
| `get_schema_reference` | `section?: "all" \| "filters" \| "columns" \| "form" \| "actions" \| "report" \| "options"` | 查询 Page Schema TypeScript 接口与字段定义 |
| `get_taskd_api` | `topic?: "all" \| "jobs" \| "pipeline" \| "auth" \| "drivers"` | 查询 `taskd` HTTP API、二维 Pipeline、认证与存储驱动 |
| `search_docs` | `query: string`, `limit?: number` | 全文检索官方指南文档并返回精准片段 |

内置 MCP Resources：`deckcore://llms.txt`、`deckcore://manifest.json`。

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

## Exposed MCP Tools (7) & Resources (2)

| Tool | Parameters | Description |
| --- | --- | --- |
| `list_components` | `package?: "all" \| "deckcore-ui" \| "deckcore-grid"`, `query?: string` | List components with package ownership |
| `get_component` | `name: string` | Full props, emits, slots, types, install & Vue 3 example |
| `list_theme_presets` | `mode?: "all" \| "light" \| "dark"`, `includeTokens?: boolean` | 14 built-in presets + optional `--fd-*` CSS tokens |
| `list_grid_apis` | `query?: string` | Grid components, TypedArray sorting & SheetJS loader APIs |
| `get_schema_reference` | `section?: "all" \| "filters" \| "columns" \| "form" \| "actions" \| "report" \| "options"` | Page Schema TypeScript interfaces |
| `get_taskd_api` | `topic?: "all" \| "jobs" \| "pipeline" \| "auth" \| "drivers"` | `taskd` HTTP API, pipeline, auth & drivers |
| `search_docs` | `query: string`, `limit?: number` | Ranked full-text search across guide docs |

Resources: `deckcore://llms.txt`, `deckcore://manifest.json`.

## Direct CLI Usage (No MCP Client Required)

```bash
npx -y @plinth-lab/deckcore-mcp --check
npx -y @plinth-lab/deckcore-mcp --list-tools
npx -y @plinth-lab/deckcore-mcp --query get_component '{"name":"FdVirtualSelect"}'
npx -y @plinth-lab/deckcore-mcp --query search_docs '{"query":"RBAC","limit":3}'
```

## License

MIT © 2026 Plinth Lab
