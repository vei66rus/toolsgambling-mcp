# Security Policy

## Scope

`toolsgambling-mcp` is a read-only stdio-to-HTTP Model Context Protocol bridge forwarding requests to `https://toolsgambling.com/mcp`. It executes no shell commands, reads no local files, and stores no credentials on disk. The optional `TOOLSGAMBLING_API_KEY` environment variable is forwarded strictly via request headers to `TOOLSGAMBLING_MCP_URL`.

## Reporting a Vulnerability

Report security concerns to `hello@toolsgambling.com`. Please include reproduction steps and affected versions.
