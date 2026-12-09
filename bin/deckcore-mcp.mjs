#!/usr/bin/env node
/**
 * Executable entry point for `@plinth-lab/deckcore-mcp`.
 *
 * Modes:
 *   - (no args)                   Start MCP JSON-RPC 2.0 stdio server
 *   - --check                     Validate manifest readability and print summary stats
 *   - --list-tools                List all available MCP tool names & descriptions
 *   - --query <toolName> [json]   Execute a tool directly from CLI and print compact JSON
 *   - --help / -h                 Print CLI usage help
 */
import { createManifestStore } from '../src/manifestStore.mjs'
import { MCP_TOOLS, executeTool } from '../src/toolRegistry.mjs'
import { startStdioServer } from '../src/stdioServer.mjs'

function printHelp() {
  const lines = [
    'Usage: deckcore-mcp [options]',
    '',
    'Options:',
    '  (no args)                     Start MCP JSON-RPC 2.0 stdio server',
    '  --check                       Verify deckcore-manifest.json and print stats',
    '  --list-tools                  Print available MCP tools',
    '  --query <toolName> [jsonArgs] Run a tool directly and output JSON',
    '  --help, -h                    Show this help message',
    '',
    'Examples:',
    '  deckcore-mcp --check',
    '  deckcore-mcp --query get_component \'{"name":"FdVirtualSelect"}\'',
    '  deckcore-mcp --query list_theme_presets \'{"mode":"dark"}\''
  ]
  process.stdout.write(`${lines.join('\n')}\n`)
}

async function main() {
  const args = process.argv.slice(2)

  if (args.includes('--help') || args.includes('-h')) {
    printHelp()
    return
  }

  let store
  try {
    store = createManifestStore()
  } catch (err) {
    process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`)
    process.exitCode = 1
    return
  }

  if (args.includes('--check')) {
    const summary = store.getSummary()
    process.stdout.write(`${JSON.stringify({ ok: true, ...summary }, null, 2)}\n`)
    return
  }

  if (args.includes('--list-tools')) {
    const list = MCP_TOOLS.map((tool) => ({
      name: tool.name,
      description: tool.description,
      parameters: Object.keys(tool.inputSchema.properties || {})
    }))
    process.stdout.write(`${JSON.stringify(list, null, 2)}\n`)
    return
  }

  const queryIdx = args.indexOf('--query')
  if (queryIdx >= 0) {
    const toolName = args[queryIdx + 1]
    const rawJson = args[queryIdx + 2]
    if (!toolName) {
      process.stderr.write('Error: --query requires a <toolName>.\n')
      process.exitCode = 1
      return
    }
    let parsedArgs = {}
    if (rawJson) {
      try {
        parsedArgs = JSON.parse(rawJson)
      } catch (err) {
        process.stderr.write(`Error: invalid JSON arguments: ${err instanceof Error ? err.message : String(err)}\n`)
        process.exitCode = 1
        return
      }
    }
    const result = await executeTool(store, toolName, parsedArgs)
    process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`)
    if (result.isError) {
      process.exitCode = 1
    }
    return
  }

  // Default: run MCP stdio server
  startStdioServer(store)
}

main()
