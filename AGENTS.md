# `@plinth-lab/deckcore-mcp` Agent Guide

## 1. Repository Role
- **Package**: `@plinth-lab/deckcore-mcp` (MIT License) — Zero-dependency stdio MCP Server & CLI for Plinth DeckCore.
- **Runtime**: Node.js >= 18, zero external npm dependencies.
- **Data Source**: `data/deckcore-manifest.json` (auto-extracted from upstream Plinth DeckCore source).

## 2. Verification Commands
```bash
node --test tests/mcpServer.test.mjs
node bin/deckcore-mcp.mjs --check
node bin/deckcore-mcp.mjs --list-tools
```
