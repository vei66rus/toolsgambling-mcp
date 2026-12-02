# toolsgambling-mcp

[![M8ven Verified](https://m8ven.ai/badge/mcp/vei66rus/toolsgambling-mcp?variant=verified)](https://m8ven.ai/mcp/vei66rus/toolsgambling-mcp?s=readme) [![toolsgambling-mcp MCP server](https://glama.ai/mcp/servers/vei66rus/toolsgambling-mcp/badges/score.svg)](https://glama.ai/mcp/servers/vei66rus/toolsgambling-mcp)

[![ToolsGambling Slot RTP & Casino Audit MCP server](https://mcprush.com/badge/toolsgambling-slot-rtp-casino-audit-mcp/card.svg)](https://mcprush.com/to/toolsgambling-slot-rtp-casino-audit-mcp?ref=badge)

Zero-dependency Model Context Protocol (MCP) bridge for the read-only ToolsGambling Slot RTP and Casino Operator Audit server (`https://toolsgambling.com/mcp`).

Covers 3,968 verified slot releases across 27 registered studio scrapers and 27 audited casino storefronts across 17 market feeds (US-NJ, UK, SE, DK, DE, NL, PT, FI, IT, ES, BE, RO, MT, EE, IE, GR, INTL), 20,198 catalog observations, and 101 verified cross-casino RTP splits with SHA-256 source receipts under `CC BY 4.0`.

## Official MCP Registry & Discovery

- Registry ID: `io.github.vei66rus/toolsgambling-mcp`
- Public Bridge Repository: `https://github.com/vei66rus/toolsgambling-mcp`
- Discovery Card: `https://toolsgambling.com/.well-known/mcp.json`
- OpenAPI 3.1.0 Specification: `https://toolsgambling.com/openapi-rtp.json`
- LLM Citation Index: `https://toolsgambling.com/llms.txt`

## Available Read-Only Tools

- `get_methodology`: Dataset scope, limitations, and collection snapshot dates
- `search_rtp`: Find slots by title (returns bounded summary rows)
- `get_rtp`: Full certified RTP build specification with SHA-256 verification receipt link
- `get_operator_rtp`: Observed RTP audits across regulated markets (`?slug` or market overview)
- `compare_operators`: Head-to-head RTP comparison across two audited operator brands
- `calculate_expected_loss`: Long-run mathematical house-edge and wagering expectation calculator

## Streamable HTTP (Direct)

- Endpoint: `https://toolsgambling.com/mcp`
- Discovery metadata: `https://toolsgambling.com/.well-known/mcp.json`
- OpenAPI specification: `https://toolsgambling.com/openapi-rtp.json`

## Access Tiers

Anonymous requests return bounded free preview slices (up to 10 operator game rows and up to 10 head-to-head comparison rows, 30 requests/min). Request a free Early Access Research Key at `https://toolsgambling.com/rtp/api#keys` and pass `TOOLSGAMBLING_API_KEY` (or `X-API-Key` / `Authorization: Bearer`) to unlock full operator catalog depth and 120 requests/min.

## Client Setup

### Claude Desktop / Cursor (`mcpServers`)

```json
{
  "mcpServers": {
    "toolsgambling-rtp": {
      "command": "npx",
      "args": ["-y", "toolsgambling-mcp"]
    }
  }
}
```

### Claude Code CLI

```bash
claude mcp add --transport http toolsgambling-rtp https://toolsgambling.com/mcp
```

### Gemini CLI (`settings.json`)

```json
{
  "mcpServers": {
    "toolsgambling-rtp": {
      "command": "npx",
      "args": ["-y", "toolsgambling-mcp"]
    }
  }
}
```

Or run locally from this package directory:

```bash
node index.mjs
```

## Glama MCP Inspector

Browse tools, inspect the server quality score, or test the server online using [Glama MCP Inspector](https://glama.ai/mcp/inspector) via its [Glama MCP Server listing](https://glama.ai/mcp/servers/vei66rus/toolsgambling-mcp).

All public RTP datasets and operator audits returned by the server carry `CC BY 4.0` attribution (`ToolsGambling`, `https://toolsgambling.com/rtp`).
