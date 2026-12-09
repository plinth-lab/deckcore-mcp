/**
 * Standard MCP JSON-RPC 2.0 Stdio Server (zero external dependencies).
 *
 * Dual-framing transport:
 *  - Newline-delimited JSON (MCP 2025 specification)
 *  - LSP-style `Content-Length: N\r\n\r\n` framing (legacy MCP clients)
 *
 * Automatically mirrors the framing format used by incoming client messages.
 */
import { MCP_RESOURCES, MCP_TOOLS, executeTool } from './toolRegistry.mjs'

const SERVER_INFO = {
  name: '@plinth-lab/deckcore-mcp',
  version: '0.1.0'
}

const DEFAULT_PROTOCOL_VERSION = '2025-03-26'

/**
 * Format a JSON-RPC payload according to the detected transport framing mode.
 *
 * @param {object} message
 * @param {'ndjson' | 'content-length'} mode
 */
function encodeFrame(message, mode) {
  const json = JSON.stringify(message)
  if (mode === 'content-length') {
    const byteLength = Buffer.byteLength(json, 'utf8')
    return `Content-Length: ${byteLength}\r\n\r\n${json}`
  }
  return `${json}\n`
}

/**
 * Build a JSON-RPC 2.0 success response object.
 *
 * @param {string | number | null} id
 * @param {unknown} result
 */
function makeResult(id, result) {
  return {
    jsonrpc: '2.0',
    id,
    result
  }
}

/**
 * Build a JSON-RPC 2.0 error response object.
 *
 * @param {string | number | null} id
 * @param {number} code
 * @param {string} message
 */
function makeError(id, code, message) {
  return {
    jsonrpc: '2.0',
    id,
    error: { code, message }
  }
}

/**
 * Handle a single parsed JSON-RPC 2.0 request or notification.
 *
 * @param {ReturnType<import('./manifestStore.mjs').createManifestStore>} store
 * @param {Record<string, any>} message
 * @returns {object | null} Response payload, or null for notifications.
 */
export async function handleJsonRpcMessage(store, message) {
  if (!message || typeof message !== 'object' || message.jsonrpc !== '2.0') {
    return makeError(message?.id ?? null, -32600, 'Invalid JSON-RPC 2.0 Request')
  }

  const { id, method, params } = message
  const isNotification = id === undefined

  // JSON-RPC 2.0 notifications omit `id` and must never receive a response.
  if (isNotification || method === 'notifications/initialized' || method === 'notifications/cancelled') {
    return null
  }

  if (method === 'initialize') {
    const requestedVersion = typeof params?.protocolVersion === 'string'
      ? params.protocolVersion
      : DEFAULT_PROTOCOL_VERSION
    return makeResult(id, {
      protocolVersion: requestedVersion,
      capabilities: {
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false }
      },
      serverInfo: SERVER_INFO
    })
  }

  if (method === 'ping') {
    return makeResult(id, {})
  }

  if (method === 'tools/list') {
    return makeResult(id, {
      tools: MCP_TOOLS
    })
  }

  if (method === 'tools/call') {
    const toolName = params?.name
    const toolArgs = params?.arguments || {}
    if (typeof toolName !== 'string' || !toolName) {
      return makeError(id, -32602, 'Invalid params: "name" must be a non-empty string')
    }
    const { mcpResult } = await executeTool(store, toolName, toolArgs)
    return makeResult(id, mcpResult)
  }

  if (method === 'resources/list') {
    return makeResult(id, {
      resources: MCP_RESOURCES
    })
  }

  if (method === 'resources/read') {
    const uri = params?.uri
    if (typeof uri !== 'string' || !uri) {
      return makeError(id, -32602, 'Invalid params: "uri" must be a non-empty string')
    }
    const resource = store.readResource(uri)
    if (!resource) {
      return makeError(id, -32002, `Resource not found: ${uri}`)
    }
    return makeResult(id, {
      contents: [resource]
    })
  }

  if (isNotification) {
    return null
  }

  return makeError(id, -32601, `Method not found: ${String(method)}`)
}

/**
 * Start the stdio MCP server loop on `input` / `output` streams.
 *
 * @param {ReturnType<import('./manifestStore.mjs').createManifestStore>} store
 * @param {{ input?: NodeJS.ReadableStream, output?: NodeJS.WritableStream }} [streams]
 */
export function startStdioServer(store, streams = {}) {
  const input = streams.input || process.stdin
  const output = streams.output || process.stdout

  let buffer = Buffer.alloc(0)

  const send = (payload, mode) => {
    output.write(encodeFrame(payload, mode))
  }

  const dispatchRawJson = (rawText, mode) => {
    const trimmed = rawText.trim()
    if (!trimmed) return
    let parsed
    try {
      parsed = JSON.parse(trimmed)
    } catch {
      send(makeError(null, -32700, 'Parse error: invalid JSON payload'), mode)
      return
    }
    Promise.resolve(handleJsonRpcMessage(store, parsed))
      .then((response) => {
        if (response) {
          send(response, mode)
        }
      })
      .catch((err) => {
        const errId = parsed && typeof parsed === 'object' && Object.prototype.hasOwnProperty.call(parsed, 'id')
          ? parsed.id
          : null
        if (errId !== null && errId !== undefined) {
          send(makeError(errId, -32603, err instanceof Error ? err.message : String(err)), mode)
        }
      })
  }

  const drainBuffer = () => {
    while (buffer.length > 0) {
      // Skip leading blank CR/LF between messages
      let leading = 0
      while (leading < buffer.length && (buffer[leading] === 0x0d || buffer[leading] === 0x0a)) {
        leading += 1
      }
      if (leading > 0) {
        buffer = buffer.subarray(leading)
      }
      if (buffer.length === 0) break

      // Detect LSP-style Content-Length framing (case-insensitive header prefix)
      const headPreview = buffer.subarray(0, Math.min(buffer.length, 32)).toString('ascii')
      if (/^content-length\s*:/i.test(headPreview)) {
        const sepCrlf = buffer.indexOf('\r\n\r\n')
        const sepLf = buffer.indexOf('\n\n')
        let headerEnd = -1
        let sepLen = 0
        if (sepCrlf >= 0 && (sepLf < 0 || sepCrlf < sepLf)) {
          headerEnd = sepCrlf
          sepLen = 4
        } else if (sepLf >= 0) {
          headerEnd = sepLf
          sepLen = 2
        }

        if (headerEnd < 0) {
          // Wait for complete header block
          return
        }

        const headerText = buffer.subarray(0, headerEnd).toString('ascii')
        const lengthMatch = /content-length\s*:\s*(\d+)/i.exec(headerText)
        if (!lengthMatch) {
          buffer = buffer.subarray(headerEnd + sepLen)
          send(makeError(null, -32700, 'Parse error: invalid Content-Length header'), 'content-length')
          continue
        }

        const bodyLength = Number.parseInt(lengthMatch[1], 10)
        const bodyStart = headerEnd + sepLen
        if (buffer.length < bodyStart + bodyLength) {
          // Wait for full body bytes
          return
        }

        const bodyText = buffer.subarray(bodyStart, bodyStart + bodyLength).toString('utf8')
        buffer = buffer.subarray(bodyStart + bodyLength)
        dispatchRawJson(bodyText, 'content-length')
        continue
      }

      // Otherwise parse newline-delimited JSON
      const nlIndex = buffer.indexOf(0x0a)
      if (nlIndex < 0) {
        // Wait for newline terminator
        return
      }

      const lineText = buffer.subarray(0, nlIndex).toString('utf8')
      buffer = buffer.subarray(nlIndex + 1)
      dispatchRawJson(lineText, 'ndjson')
    }
  }

  input.on('data', (chunk) => {
    const bufChunk = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'utf8')
    buffer = Buffer.concat([buffer, bufChunk])
    drainBuffer()
  })

  input.on('end', () => {
    if (buffer.length > 0) {
      const tail = buffer.toString('utf8').trim()
      buffer = Buffer.alloc(0)
      if (tail && tail.startsWith('{')) {
        dispatchRawJson(tail, 'ndjson')
      }
    }
  })

  input.resume()
}
