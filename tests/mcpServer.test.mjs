/**
 * Behavioral contract tests for `@plinth-lab/deckcore-mcp`.
 *
 * Spawns the real `bin/deckcore-mcp.mjs` executable as a child process and verifies:
 *  - MCP stdio JSON-RPC 2.0 (both newline-delimited JSON and Content-Length framing)
 *  - initialize, notifications/initialized, ping, tools/list, tools/call, resources/list, resources/read
 *  - All 7 MCP tools with real extracted manifest data
 *  - CLI --check, --list-tools, and --query modes
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync, spawn } from 'node:child_process'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const BIN_PATH = path.resolve(__dirname, '../bin/deckcore-mcp.mjs')

/**
 * Helper to interact with a spawned MCP stdio server using newline-delimited JSON.
 */
function createNdjsonClient() {
  const child = spawn(process.execPath, [BIN_PATH], {
    stdio: ['pipe', 'pipe', 'pipe']
  })

  let stdoutBuffer = ''
  const pending = new Map()

  child.stdout.on('data', (chunk) => {
    stdoutBuffer += chunk.toString('utf8')
    let nlIdx = stdoutBuffer.indexOf('\n')
    while (nlIdx >= 0) {
      const line = stdoutBuffer.slice(0, nlIdx).trim()
      stdoutBuffer = stdoutBuffer.slice(nlIdx + 1)
      if (line) {
        const msg = JSON.parse(line)
        const resolver = pending.get(msg.id)
        if (resolver) {
          pending.delete(msg.id)
          resolver(msg)
        }
      }
      nlIdx = stdoutBuffer.indexOf('\n')
    }
  })

  const request = (id, method, params = {}) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id)
      reject(new Error(`Timeout waiting for MCP response to ${method} (id=${id})`))
    }, 5000)

    pending.set(id, (msg) => {
      clearTimeout(timer)
      resolve(msg)
    })

    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
  })

  const notify = (method, params = {}) => {
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`)
  }

  const close = () => new Promise((resolve) => {
    child.once('exit', () => resolve())
    child.stdin.end()
  })

  return { request, notify, close }
}

/**
 * Helper to interact with a spawned MCP stdio server using LSP Content-Length framing.
 */
function createContentLengthClient() {
  const child = spawn(process.execPath, [BIN_PATH], {
    stdio: ['pipe', 'pipe', 'pipe']
  })

  let buffer = Buffer.alloc(0)
  const pending = new Map()

  child.stdout.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk])
    while (true) {
      const sepIdx = buffer.indexOf('\r\n\r\n')
      if (sepIdx < 0) break
      const header = buffer.subarray(0, sepIdx).toString('ascii')
      const match = /Content-Length:\s*(\d+)/i.exec(header)
      if (!match) break
      const length = Number.parseInt(match[1], 10)
      const bodyStart = sepIdx + 4
      if (buffer.length < bodyStart + length) break
      const body = buffer.subarray(bodyStart, bodyStart + length).toString('utf8')
      buffer = buffer.subarray(bodyStart + length)
      const msg = JSON.parse(body)
      const resolver = pending.get(msg.id)
      if (resolver) {
        pending.delete(msg.id)
        resolver(msg)
      }
    }
  })

  const request = (id, method, params = {}) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id)
      reject(new Error(`Timeout waiting for Content-Length response to ${method} (id=${id})`))
    }, 5000)

    pending.set(id, (msg) => {
      clearTimeout(timer)
      resolve(msg)
    })

    const json = JSON.stringify({ jsonrpc: '2.0', id, method, params })
    const frame = `Content-Length: ${Buffer.byteLength(json, 'utf8')}\r\n\r\n${json}`
    child.stdin.write(frame)
  })

  const close = () => new Promise((resolve) => {
    child.once('exit', () => resolve())
    child.stdin.end()
  })

  return { request, close }
}

test('MCP stdio (NDJSON): initialize, tools/list, tools/call, and resources', async () => {
  const client = createNdjsonClient()
  try {
    // 1. initialize + initialized notification + ping
    const initRes = await client.request(1, 'initialize', {
      protocolVersion: '2025-03-26',
      clientInfo: { name: 'test-client', version: '1.0.0' }
    })
    assert.equal(initRes.result.serverInfo.name, '@plinth-lab/deckcore-mcp')
    assert.equal(initRes.result.protocolVersion, '2025-03-26')

    client.notify('notifications/initialized')

    const pingRes = await client.request(2, 'ping')
    assert.deepEqual(pingRes.result, {})

    // 2. tools/list
    const toolsRes = await client.request(3, 'tools/list')
    const toolNames = toolsRes.result.tools.map((t) => t.name)
    assert.deepEqual(toolNames, [
      'list_components',
      'get_component',
      'list_theme_presets',
      'list_grid_apis',
      'get_schema_reference',
      'get_taskd_api',
      'search_docs',
      'list_extension_context',
      'preview_extension_field',
      'propose_extension_field',
      'get_proposal_status'
    ])

    // 3. list_components
    const listCompRes = await client.request(4, 'tools/call', {
      name: 'list_components',
      arguments: { package: 'deckcore-grid' }
    })
    const listCompData = JSON.parse(listCompRes.result.content[0].text)
    assert.equal(listCompData.components.length, 4)
    assert.ok(listCompData.components.some((c) => c.name === 'ExcelPreviewGrid'))

    // 4. get_component("FdVirtualSelect")
    const vsRes = await client.request(5, 'tools/call', {
      name: 'get_component',
      arguments: { name: 'FdVirtualSelect' }
    })
    const vsData = JSON.parse(vsRes.result.content[0].text)
    assert.equal(vsData.name, 'FdVirtualSelect')
    assert.ok(vsData.props.some((p) => p.name === 'options'))
    assert.ok(vsData.emits.some((e) => e.name === 'update:modelValue'))
    assert.ok(vsData.example.includes('FdVirtualSelect'))

    // 5. get_component("ExcelPreviewGrid")
    const gridCompRes = await client.request(6, 'tools/call', {
      name: 'get_component',
      arguments: { name: 'ExcelPreviewGrid' }
    })
    const gridCompData = JSON.parse(gridCompRes.result.content[0].text)
    assert.equal(gridCompData.name, 'ExcelPreviewGrid')
    assert.deepEqual(gridCompData.packages, ['@plinth-lab/deckcore-grid'])
    assert.ok(gridCompData.props.some((p) => p.name === 'columns' && p.required === true))
    assert.ok(gridCompData.props.some((p) => p.name === 'rows' && p.required === true))

    // 6. list_theme_presets
    const themeRes = await client.request(7, 'tools/call', {
      name: 'list_theme_presets',
      arguments: { mode: 'all', includeTokens: true }
    })
    const themeData = JSON.parse(themeRes.result.content[0].text)
    assert.equal(themeData.count, 14)
    assert.ok(themeData.presets.some((p) => p.value === 'robin-feather' && p.mode === 'light'))
    assert.ok(themeData.presets.some((p) => p.value === 'robin-night' && p.mode === 'dark'))
    assert.ok(Array.isArray(themeData.tokens.bg) && themeData.tokens.bg.length > 0)

    // 7. list_grid_apis
    const gridApiRes = await client.request(8, 'tools/call', {
      name: 'list_grid_apis',
      arguments: { query: 'sort' }
    })
    const gridApiData = JSON.parse(gridApiRes.result.content[0].text)
    const sortExports = gridApiData.sorting.flatMap((g) => g.exports)
    assert.ok(sortExports.includes('sortExcelIndices'))
    assert.ok(sortExports.includes('sortReportRowsMulti'))

    // 8. get_schema_reference
    const schemaRes = await client.request(9, 'tools/call', {
      name: 'get_schema_reference',
      arguments: { section: 'filters' }
    })
    const schemaData = JSON.parse(schemaRes.result.content[0].text)
    assert.ok(schemaData.interfaces.some((i) => i.name === 'FlowDeskFilter'))

    // 9. get_taskd_api
    const taskdRes = await client.request(10, 'tools/call', {
      name: 'get_taskd_api',
      arguments: { topic: 'pipeline' }
    })
    const taskdData = JSON.parse(taskdRes.result.content[0].text)
    assert.equal(taskdData.pipeline.executor, 'pipeline')
    assert.ok(taskdData.executors.some((e) => e.name === 'php-cli'))

    // 10. search_docs
    const docsRes = await client.request(11, 'tools/call', {
      name: 'search_docs',
      arguments: { query: 'RBAC', limit: 3 }
    })
    const docsData = JSON.parse(docsRes.result.content[0].text)
    assert.ok(docsData.results.length > 0)
    assert.ok(docsData.results.some((d) => d.slug === 'auth-rbac-audit'))

    // 11. resources/list & resources/read
    const resList = await client.request(12, 'resources/list')
    const uris = resList.result.resources.map((r) => r.uri)
    assert.deepEqual(uris, ['deckcore://llms.txt', 'deckcore://manifest.json'])

    const llmsRead = await client.request(13, 'resources/read', { uri: 'deckcore://llms.txt' })
    assert.ok(llmsRead.result.contents[0].text.includes('Plinth DeckCore'))

    const manifestRead = await client.request(14, 'resources/read', { uri: 'deckcore://manifest.json' })
    const parsedManifest = JSON.parse(manifestRead.result.contents[0].text)
    assert.equal(parsedManifest.stats.componentCount, 36)
  } finally {
    await client.close()
  }
})

test('MCP stdio (Content-Length LSP framing): initialize and tools/call', async () => {
  const client = createContentLengthClient()
  try {
    const initRes = await client.request(101, 'initialize', {
      protocolVersion: '2024-11-05'
    })
    assert.equal(initRes.result.serverInfo.name, '@plinth-lab/deckcore-mcp')

    const callRes = await client.request(102, 'tools/call', {
      name: 'list_theme_presets',
      arguments: { mode: 'dark' }
    })
    const payload = JSON.parse(callRes.result.content[0].text)
    assert.equal(payload.count, 7)
    assert.ok(payload.presets.every((p) => p.mode === 'dark'))
  } finally {
    await client.close()
  }
})

test('CLI modes: --check, --list-tools, and --query', () => {
  const checkOut = execFileSync(process.execPath, [BIN_PATH, '--check'], { encoding: 'utf8' })
  const checkJson = JSON.parse(checkOut)
  assert.equal(checkJson.ok, true)
  assert.equal(checkJson.componentCount, 36)
  assert.equal(checkJson.themePresetCount, 14)

  const listOut = execFileSync(process.execPath, [BIN_PATH, '--list-tools'], { encoding: 'utf8' })
  const listJson = JSON.parse(listOut)
  assert.equal(listJson.length, 11)

  const queryOut = execFileSync(
    process.execPath,
    [BIN_PATH, '--query', 'get_component', '{"name":"FdButton"}'],
    { encoding: 'utf8' }
  )
  const queryJson = JSON.parse(queryOut)
  assert.equal(queryJson.name, 'FdButton')
  assert.ok(queryJson.props.some((p) => p.name === 'variant' && p.default === "'default'"))
})
