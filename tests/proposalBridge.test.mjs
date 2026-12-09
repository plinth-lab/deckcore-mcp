import assert from 'node:assert/strict'
import http from 'node:http'
import test from 'node:test'
import { createManifestStore } from '../src/manifestStore.mjs'
import { executeTool, MCP_TOOLS } from '../src/toolRegistry.mjs'

test('MCP_TOOLS exposes 11 tools including 4 controlled proposal tools and zero direct-approve tools', () => {
  const names = MCP_TOOLS.map((t) => t.name)
  assert.equal(names.length, 11)
  assert.ok(names.includes('list_extension_context'))
  assert.ok(names.includes('preview_extension_field'))
  assert.ok(names.includes('propose_extension_field'))
  assert.ok(names.includes('get_proposal_status'))
  assert.ok(!names.some((n) => n.includes('approve') || n.includes('save')))
})

test('controlled proposal MCP tools talk to live admin bridge with X-DeckCore-Mcp-Token and never write directly', async () => {
  const store = createManifestStore()
  const prevUrl = process.env.DECKCORE_ADMIN_URL
  const prevToken = process.env.DECKCORE_MCP_TOKEN
  const seen = []

  // 1. Without DECKCORE_ADMIN_URL -> clear error
  delete process.env.DECKCORE_ADMIN_URL
  const unconfigured = await executeTool(store, 'list_extension_context', {})
  assert.equal(unconfigured.isError, true)
  assert.match(unconfigured.data.error, /DECKCORE_ADMIN_URL/)

  // 2. Spin up mock DeckCore admin proposal server
  const server = http.createServer((req, res) => {
    let body = ''
    req.on('data', (chunk) => { body += chunk })
    req.on('end', () => {
      seen.push({ method: req.method, url: req.url, token: req.headers['x-deckcore-mcp-token'], body })
      res.writeHead(200, { 'Content-Type': 'application/json' })
      if (req.url.startsWith('/api/deckcore/proposals/context')) {
        res.end(JSON.stringify({ ret: 1, content: { resource_key: 'flowadmin.app', json_fields: ['hw_channel_config'] } }))
        return
      }
      if (req.url === '/api/deckcore/proposals/preview') {
        res.end(JSON.stringify({ ret: 1, content: { valid: true, action: 'create', diff: [{ field: 'field_label', before: null, after: '渠道分级' }], preview_token: 'tok_123' } }))
        return
      }
      if (req.url === '/api/deckcore/proposals/propose') {
        res.end(JSON.stringify({ ret: 1, content: { created: true, proposal: { id: 'prop_001', status: 'pending_approval', approval_url: 'https://admin.test/approvals/prop_001' } } }))
        return
      }
      if (req.url.startsWith('/api/deckcore/proposals/proposals')) {
        res.end(JSON.stringify({ ret: 1, content: { proposal: { id: 'prop_001', status: 'pending_approval' } } }))
        return
      }
      res.writeHead(404)
      res.end('{}')
    })
  })

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  process.env.DECKCORE_ADMIN_URL = `http://127.0.0.1:${port}`
  process.env.DECKCORE_MCP_TOKEN = 'mcp-readonly-propose-token'

  try {
    const ctxRes = await executeTool(store, 'list_extension_context', { resource: 'flowadmin.app' })
    assert.equal(ctxRes.isError, false)
    assert.deepEqual(ctxRes.data.json_fields, ['hw_channel_config'])

    const prevRes = await executeTool(store, 'preview_extension_field', {
      resource: 'flowadmin.app',
      draft: { field_code: 'channel_tier', field_label: '渠道分级', component: 'select' }
    })
    assert.equal(prevRes.isError, false)
    assert.equal(prevRes.data.preview_token, 'tok_123')

    const propRes = await executeTool(store, 'propose_extension_field', {
      resource: 'flowadmin.app',
      draft: { field_code: 'channel_tier', field_label: '渠道分级', component: 'select' },
      reason: '新增渠道分级字段'
    })
    assert.equal(propRes.isError, false)
    assert.equal(propRes.data.proposal.status, 'pending_approval')
    assert.equal(propRes.data.proposal.id, 'prop_001')

    const statusRes = await executeTool(store, 'get_proposal_status', { proposal_id: 'prop_001' })
    assert.equal(statusRes.isError, false)
    assert.equal(statusRes.data.proposal.status, 'pending_approval')

    assert.equal(seen.length, 4)
    assert.ok(seen.every((s) => s.token === 'mcp-readonly-propose-token'))
  } finally {
    server.close()
    if (prevUrl === undefined) delete process.env.DECKCORE_ADMIN_URL
    else process.env.DECKCORE_ADMIN_URL = prevUrl
    if (prevToken === undefined) delete process.env.DECKCORE_MCP_TOKEN
    else process.env.DECKCORE_MCP_TOKEN = prevToken
  }
})
