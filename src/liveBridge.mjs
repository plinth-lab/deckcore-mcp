/**
 * Controlled live admin HTTP bridge for `@plinth-lab/deckcore-mcp`.
 *
 * Security invariant: this bridge ONLY invokes read-only metadata/preview/status
 * endpoints and the controlled `/propose` endpoint (which creates a
 * `pending_approval` record). It NEVER calls `/approve` or `/save`.
 */

function resolveConfig(env = process.env) {
  const adminUrl = String(env.DECKCORE_ADMIN_URL || '').trim().replace(/\/+$/, '')
  const token = String(env.DECKCORE_MCP_TOKEN || '').trim()
  const prefix = String(env.DECKCORE_PROPOSAL_PREFIX || '/api/deckcore/proposals').trim().replace(/\/+$/, '')
  return { adminUrl, token, prefix }
}

function assertConfigured(cfg) {
  if (!cfg.adminUrl) {
    return {
      ok: false,
      error: 'DECKCORE_ADMIN_URL is not configured. Set DECKCORE_ADMIN_URL (and optional DECKCORE_MCP_TOKEN) in your MCP server env to enable live extension field proposals.'
    }
  }
  return { ok: true }
}

async function callAdminJson(cfg, method, endpointPath, body = null) {
  const url = `${cfg.adminUrl}${cfg.prefix}${endpointPath}`
  const headers = {
    Accept: 'application/json'
  }
  if (body !== null) {
    headers['Content-Type'] = 'application/json'
  }
  if (cfg.token) {
    headers['X-DeckCore-Mcp-Token'] = cfg.token
  }
  const resp = await fetch(url, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined
  })
  const text = await resp.text()
  let parsed = null
  try {
    parsed = text ? JSON.parse(text) : {}
  } catch {
    parsed = { raw: text.slice(0, 300) }
  }
  if (!resp.ok) {
    return {
      isError: true,
      data: {
        error: `Admin API HTTP ${resp.status} (${method} ${endpointPath})`,
        detail: parsed
      }
    }
  }
  return {
    isError: false,
    data: parsed?.content !== undefined ? parsed.content : parsed
  }
}

/** Read-only: fetch available JSON containers, groups, and existing extension fields. */
export async function listExtensionContext(args = {}, env = process.env) {
  const cfg = resolveConfig(env)
  const check = assertConfigured(cfg)
  if (!check.ok) return { isError: true, data: { error: check.error } }
  const resource = typeof args.resource === 'string' ? args.resource.trim() : ''
  const query = resource ? `?resource=${encodeURIComponent(resource)}` : ''
  return callAdminJson(cfg, 'GET', `/context${query}`)
}

/** Read-only dry-run: validate a field draft and return exact Before -> After diff. */
export async function previewExtensionField(args = {}, env = process.env) {
  const cfg = resolveConfig(env)
  const check = assertConfigured(cfg)
  if (!check.ok) return { isError: true, data: { error: check.error } }
  if (!args.draft || typeof args.draft !== 'object' || Array.isArray(args.draft)) {
    return { isError: true, data: { error: 'Parameter "draft" must be an object containing field_code and field_label.' } }
  }
  return callAdminJson(cfg, 'POST', '/preview', {
    resource: typeof args.resource === 'string' ? args.resource.trim() : '',
    draft: args.draft
  })
}

/** Controlled proposal: create a pending_approval change request (never writes live config). */
export async function proposeExtensionField(args = {}, env = process.env) {
  const cfg = resolveConfig(env)
  const check = assertConfigured(cfg)
  if (!check.ok) return { isError: true, data: { error: check.error } }
  if (!args.draft || typeof args.draft !== 'object' || Array.isArray(args.draft)) {
    return { isError: true, data: { error: 'Parameter "draft" must be an object containing field_code and field_label.' } }
  }
  return callAdminJson(cfg, 'POST', '/propose', {
    resource: typeof args.resource === 'string' ? args.resource.trim() : '',
    draft: args.draft,
    proposer: typeof args.proposer === 'string' && args.proposer.trim() ? args.proposer.trim() : 'ai_mcp',
    source: 'mcp',
    reason: typeof args.reason === 'string' ? args.reason.trim() : ''
  })
}

/** Read-only: check human approval status for a submitted proposal ID (or list pending). */
export async function getProposalStatus(args = {}, env = process.env) {
  const cfg = resolveConfig(env)
  const check = assertConfigured(cfg)
  if (!check.ok) return { isError: true, data: { error: check.error } }
  const id = typeof args.proposal_id === 'string' ? args.proposal_id.trim() : ''
  const status = typeof args.status === 'string' ? args.status.trim() : ''
  const params = new URLSearchParams()
  if (id) params.set('id', id)
  if (status) params.set('status', status)
  const qs = params.toString() ? `?${params.toString()}` : ''
  return callAdminJson(cfg, 'GET', `/proposals${qs}`)
}
