import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import http from 'node:http'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { DEFAULT_MCP_URL, forwardMcpRequest } from './index.mjs'

const DIR = dirname(fileURLToPath(import.meta.url))
const DECLARED_TOOLS = [
  'get_methodology',
  'search_rtp',
  'get_rtp',
  'get_operator_rtp',
  'compare_operators',
  'calculate_expected_loss',
]

test('manifests align on npm, Official MCP Registry, and Glama metadata', () => {
  const pkg = JSON.parse(readFileSync(join(DIR, 'package.json'), 'utf8'))
  const server = JSON.parse(readFileSync(join(DIR, 'server.json'), 'utf8'))
  const glama = JSON.parse(readFileSync(join(DIR, 'glama.json'), 'utf8'))

  assert.equal(pkg.name, 'toolsgambling-mcp')
  assert.equal(pkg.mcpName, 'io.github.vei66rus/toolsgambling-mcp')
  assert.equal(server.name, pkg.mcpName)
  assert.equal(pkg.scripts?.build, 'node --check index.mjs')
  assert.equal(server.remotes?.[0]?.url, DEFAULT_MCP_URL)
  assert.equal(server.packages?.[0]?.identifier, 'toolsgambling-mcp')
  assert.ok(glama.maintainers.includes('vei66rus'))
})

test('forwardMcpRequest handles 200, 202 notifications, upstream errors, and optional API key', async () => {
  const ok = await forwardMcpRequest(
    { jsonrpc: '2.0', id: 1, method: 'ping' },
    DEFAULT_MCP_URL,
    async () => new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: {} }), { status: 200 })
  )
  assert.deepEqual(ok, { jsonrpc: '2.0', id: 1, result: {} })

  const note = await forwardMcpRequest(
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    DEFAULT_MCP_URL,
    async () => new Response(null, { status: 202 })
  )
  assert.equal(note, null)

  const fail = await forwardMcpRequest(
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    DEFAULT_MCP_URL,
    async () => new Response('upstream down', { status: 502 })
  )
  assert.deepEqual(fail, {
    jsonrpc: '2.0',
    id: 2,
    error: { code: -32000, message: 'Upstream HTTP 502' },
  })

  const headersSeen = []
  await forwardMcpRequest(
    { jsonrpc: '2.0', id: 3, method: 'ping' },
    DEFAULT_MCP_URL,
    async (_url, init) => {
      headersSeen.push(init.headers)
      return new Response(JSON.stringify({ jsonrpc: '2.0', id: 3, result: {} }), { status: 200 })
    },
    'tg_test_key'
  )
  assert.equal(headersSeen[0]['x-api-key'], 'tg_test_key')
})

test('stdio bridge executes initialize, tools/list, and tools/call for all 6 declared tools', async () => {
  const server = http.createServer((req, res) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
    })
    req.on('end', () => {
      const msg = JSON.parse(raw)
      res.writeHead(200, { 'content-type': 'application/json' })
      if (msg.method === 'initialize') {
        res.end(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: { protocolVersion: '2025-11-25' } }))
        return
      }
      if (msg.method === 'tools/list') {
        res.end(
          JSON.stringify({
            jsonrpc: '2.0',
            id: msg.id,
            result: { tools: DECLARED_TOOLS.map((name) => ({ name })) },
          })
        )
        return
      }
      if (msg.method === 'tools/call') {
        res.end(
          JSON.stringify({
            jsonrpc: '2.0',
            id: msg.id,
            result: { content: [{ type: 'text', text: msg.params.name }] },
          })
        )
        return
      }
      res.end(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: {} }))
    })
  })

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const port = server.address().port

  const calls = [
    { name: 'get_methodology', arguments: {} },
    { name: 'search_rtp', arguments: { query: 'book', limit: 3 } },
    { name: 'get_rtp', arguments: { slug: 'book-of-dead' } },
    { name: 'get_operator_rtp', arguments: { slug: 'betway' } },
    { name: 'compare_operators', arguments: { operator_a: 'betway', operator_b: '32red', limit: 5 } },
    { name: 'calculate_expected_loss', arguments: { turnover: 1000, rtp: 96.21 } },
  ]

  try {
    const child = spawn(process.execPath, [join(DIR, 'index.mjs')], {
      env: { ...process.env, TOOLSGAMBLING_MCP_URL: `http://127.0.0.1:${port}/mcp` },
      stdio: ['pipe', 'pipe', 'pipe'],
    })

    const expectedCount = 2 + calls.length
    const responses = []
    let buf = ''

    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Stdio bridge timeout')), 10000)
      child.stdout.on('data', (chunk) => {
        buf += chunk.toString('utf8')
        const lines = buf.split('\n')
        buf = lines.pop() ?? ''
        for (const line of lines) {
          if (line.trim()) responses.push(JSON.parse(line))
        }
        if (responses.length === expectedCount) {
          clearTimeout(timer)
          child.stdin.end()
          resolve()
        }
      })
      child.on('error', reject)

      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' }) + '\n')
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }) + '\n')
      calls.forEach((params, idx) => {
        child.stdin.write(
          JSON.stringify({ jsonrpc: '2.0', id: 3 + idx, method: 'tools/call', params }) + '\n'
        )
      })
    })

    assert.deepEqual(
      responses[1].result.tools.map((t) => t.name),
      DECLARED_TOOLS
    )
    calls.forEach((call, idx) => {
      assert.equal(responses[2 + idx].result.content[0].text, call.name)
    })
  } finally {
    await new Promise((resolve) => server.close(() => resolve()))
  }
})
