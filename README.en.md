# `@plinth-lab/deckcore-mcp`

[简体中文](./README.md) | **English**

> **Official zero-dependency local MCP Server & CLI for Plinth DeckCore.**
>
> Gives Claude Code, Cursor, Codex, Antigravity, and other AI coding clients deterministic access to DeckCore Vue 3 components, Grid APIs, themes, Page Schema contracts, the `taskd` API, guide documentation, and controlled extension-field proposals.

- **Runtime**: Node.js >= 18
- **Dependencies**: none
- **Docs**: https://plinth-lab.com/guide/ai-agent-ready

---

## Configure in AI coding clients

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

---

## Exposed MCP tools (11) and resources (2)

| Tool | Parameters | Description |
| --- | --- | --- |
| `list_components` | `package?: "all" \| "deckcore-ui" \| "deckcore-grid"`, `query?: string` | List components with package ownership and contract summaries |
| `get_component` | `name: string` | Full props, emits, slots, exported types, install command, and Vue 3 example |
| `list_theme_presets` | `mode?: "all" \| "light" \| "dark"`, `includeTokens?: boolean` | 14 built-in light/dark presets and optional `--fd-*` tokens |
| `list_grid_apis` | `query?: string` | Grid components, TypedArray sorting, and SheetJS loader APIs |
| `get_schema_reference` | `section?: "all" \| "filters" \| "columns" \| "form" \| "actions" \| "report" \| "options" \| "page"` | Page Schema TypeScript interfaces and field contracts |
| `get_taskd_api` | `topic?: "all" \| "jobs" \| "pipeline" \| "auth" \| "drivers"` | `taskd` HTTP API, pipeline, authentication, and storage drivers |
| `search_docs` | `query: string`, `limit?: number` | Ranked full-text search across indexed guide documentation |
| `list_extension_context` | `resource?: string` | Read-only live context for JSON containers, form groups, components, and extension fields |
| `preview_extension_field` | `resource?: string`, `draft: object` | Read-only dry run with a before/after diff and `preview_token`; no writes |
| `propose_extension_field` | `resource?: string`, `draft: object`, `reason?: string`, `proposer?: string` | Create a pending human-review proposal; never writes production config directly |
| `get_proposal_status` | `proposal_id?: string`, `status?: string` | Check a proposal result or list pending proposals |

Resources: `deckcore://llms.txt`, `deckcore://manifest.json`.

The four live-admin tools require `DECKCORE_ADMIN_URL` and the controlled `DECKCORE_MCP_TOKEN`. Approval remains an administrator action outside the MCP token boundary.

### Backend capability index

The structured manifest indexes the latest commercial backend capabilities. Use `search_docs` with a class or capability name to retrieve the exact namespace, constructor, and core method signatures:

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
node packages/mcp-server/bin/deckcore-mcp.mjs --query search_docs \
  '{"query":"AiGatewayService","limit":5}'
```

---

## Direct CLI usage

```bash
node packages/mcp-server/bin/deckcore-mcp.mjs --check
node packages/mcp-server/bin/deckcore-mcp.mjs --list-tools
node packages/mcp-server/bin/deckcore-mcp.mjs --query get_component '{"name":"ExcelPreviewGrid"}'
node packages/mcp-server/bin/deckcore-mcp.mjs --query search_docs '{"query":"RBAC","limit":3}'
```

When published, the same commands are available through `npx -y @plinth-lab/deckcore-mcp`.

## License

MIT © 2026 Plinth Lab
