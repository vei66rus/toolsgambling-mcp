#!/usr/bin/env node
import { pathToFileURL } from 'node:url'

export const DEFAULT_MCP_URL = 'https://toolsgambling.com/mcp'

export async function forwardMcpRequest(
  payload,
  endpoint = process.env.TOOLSGAMBLING_MCP_URL || DEFAULT_MCP_URL,
  fetchImpl = fetch,
  apiKey = process.env.TOOLSGAMBLING_API_KEY || ''
) {
  try {
    const headers = {
      'content-type': 'application/json',
      accept: 'application/json',
      'user-agent': 'toolsgambling-mcp/1.0.0',
    }
    if (typeof apiKey === 'string' && apiKey.trim()) {
      headers['x-api-key'] = apiKey.trim()
    }
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    })
    if (res.status === 202) return null
    if (!res.ok) {
      if (payload?.id === undefined) return null
      return {
        jsonrpc: '2.0',
        id: payload.id ?? null,
        error: { code: -32000, message: `Upstream HTTP ${res.status}` },
      }
    }
    const text = await res.text()
    if (!text.trim()) return null
    return JSON.parse(text)
  } catch (err) {
    if (payload?.id === undefined) return null
    return {
      jsonrpc: '2.0',
      id: payload.id ?? null,
      error: {
        code: -32000,
        message: err instanceof Error ? err.message : 'Upstream MCP request failed',
      },
    }
  }
}

export function runStdioBridge(options = {}) {
  const input = options.stdin ?? process.stdin
  const output = options.stdout ?? process.stdout
  const endpoint = options.endpoint ?? (process.env.TOOLSGAMBLING_MCP_URL || DEFAULT_MCP_URL)
  const fetchImpl = options.fetchImpl ?? fetch
  const apiKey = options.apiKey ?? (process.env.TOOLSGAMBLING_API_KEY || '')

  let buffer = Buffer.alloc(0)
  let pending = Promise.resolve()

  function writeFrame(message, useContentLength) {
    const json = JSON.stringify(message)
    if (useContentLength) {
      const byteLength = Buffer.byteLength(json, 'utf8')
      output.write(`Content-Length: ${byteLength}\r\n\r\n${json}`)
    } else {
      output.write(`${json}\n`)
    }
  }

  function enqueue(rawJson, useContentLength) {
    pending = pending.then(async () => {
      let payload
      try {
        payload = JSON.parse(rawJson)
      } catch {
        writeFrame(
          { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } },
          useContentLength
        )
        return
      }
      const response = await forwardMcpRequest(payload, endpoint, fetchImpl, apiKey)
      if (response !== null && response !== undefined) {
        writeFrame(response, useContentLength)
      }
    })
  }

  function drainBuffer() {
    while (buffer.length > 0) {
      const textStart = buffer.slice(0, Math.min(buffer.length, 64)).toString('utf8')
      const clMatch = /^Content-Length:\s*(\d+)/i.exec(textStart)
      if (clMatch) {
        const headerEndCrlf = buffer.indexOf('\r\n\r\n')
        const headerEndLf = buffer.indexOf('\n\n')
        let headerEnd = -1
        let sepLen = 0
        if (headerEndCrlf !== -1 && (headerEndLf === -1 || headerEndCrlf < headerEndLf)) {
          headerEnd = headerEndCrlf
          sepLen = 4
        } else if (headerEndLf !== -1) {
          headerEnd = headerEndLf
          sepLen = 2
        }
        if (headerEnd === -1) return
        const length = Number(clMatch[1])
        const total = headerEnd + sepLen + length
        if (buffer.length < total) return
        const body = buffer.slice(headerEnd + sepLen, total).toString('utf8')
        buffer = buffer.slice(total)
        enqueue(body, true)
        continue
      }

      const nlIndex = buffer.indexOf('\n')
      if (nlIndex === -1) return
      const line = buffer.slice(0, nlIndex).toString('utf8').trim()
      buffer = buffer.slice(nlIndex + 1)
      if (line) enqueue(line, false)
    }
  }

  input.on('data', (chunk) => {
    const part = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8')
    buffer = Buffer.concat([buffer, part])
    drainBuffer()
  })

  input.on('end', () => {
    const rest = buffer.toString('utf8').trim()
    buffer = Buffer.alloc(0)
    if (rest && !/^Content-Length:/i.test(rest)) enqueue(rest, false)
    void pending
  })

  return {
    done: () => pending,
  }
}

const isEntrypoint =
  typeof process !== 'undefined' &&
  process.argv?.[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href

if (isEntrypoint) {
  runStdioBridge()
}
