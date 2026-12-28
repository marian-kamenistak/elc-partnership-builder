# ELC Package Builder

[![License: MIT](https://img.shields.io/badge/License-MIT-teal.svg)](LICENSE)
[![MCP Registry](https://img.shields.io/badge/MCP_Registry-io.engineeringleaders%2Felc--partnership--builder-blue)](https://registry.modelcontextprotocol.io/v0/servers?search=elc-partnership-builder)
[![mcptry](https://mcptry.com/badge/io.engineeringleaders/elc-partnership-builder)](https://mcptry.com/servers/io.engineeringleaders/elc-partnership-builder)

"We cannot find senior engineers. What should we do about it?"

This MCP server starts from the problem. Say what hurts, for your company or for yourself, and it returns the questions that find the cause, the steps that solve it from free to full, and one package across up to three problems with nothing bought twice. It says when ELC is the wrong tool. [Engineering Leaders Community](https://www.engineeringleaders.io/partner/?ref=github) has 4,000+ members across Prague, Brno, Bratislava and Kraków.

Prices are list prices. The track record has a public page to check each fact.

## Connect

**Endpoint:** `https://www.engineeringleaders.io/mcp/partnership` (streamable HTTP, no auth, no signup)

Claude Code:

```bash
claude mcp add -t http elc-partnership https://www.engineeringleaders.io/mcp/partnership
```

Claude.ai / Claude Desktop: Settings → Connectors → Add custom connector → paste the endpoint.

Cursor (`.cursor/mcp.json`):

```json
{ "mcpServers": { "elc-partnership": { "url": "https://www.engineeringleaders.io/mcp/partnership" } } }
```

ChatGPT (developer mode): Settings → Connectors → Add → the endpoint as the MCP server URL.

No MCP-capable tool? The same builder runs as a chat at [engineeringleaders.io/partner/chat](https://www.engineeringleaders.io/partner/chat/?ref=github), and the connect guide lives at [engineeringleaders.io/partner/package-builder](https://www.engineeringleaders.io/partner/package-builder/?ref=github).

## Tools

| Tool | Answers |
|---|---|
| `diagnose_problem` | This is what hurts. What should we do about it? |
| `get_track_record` | Why should we trust ELC with this? |
| `get_partnership_options` | Should my company partner with ELC, and how does membership work? |
| `get_reach_options` | We want one thing once (a newsletter send, a meetup in our office, a dinner). What does it cost? |
| `quote_reach_combo` | What do these one-offs cost together? |
| `match_package` | Which package fits our goal and budget? |
| `customize_package` | What exactly is inside, and what does our version cost? |
| `design_journey` | What happens across the 12 months if we sign? |
| `request_offer` | How do we get this in writing? (The only tool that takes contact details.) |

Every price comes from ELC's published offer catalog — the same generated file the website's own configurator renders, so this server cannot quote a number [engineeringleaders.io/partner/membership](https://www.engineeringleaders.io/partner/membership/?ref=github) disagrees with. The machine-readable catalog is public at [/partner/offer-catalog.json](https://www.engineeringleaders.io/partner/offer-catalog.json).

## Architecture

One tool core, two doors: `POST /mcp/partnership` speaks MCP, `POST /mcp/partnership/chat` serves the site's chat widget through the same in-process tool functions. The 12-month journey engine is deterministic — a journey can only ever contain items in the basket, because a generated month is a delivery commitment, not prose.

`src/data/offer-catalog.json` is generated from a private source-of-truth catalog and is not in this repo; the runtime redacts internal fields before anything is returned. Cloudflare Workers, McpAgent, streamable HTTP.

## License

MIT. Built and maintained by [Engineering Leaders Community](https://www.engineeringleaders.io/?ref=github). Questions: weare@engineeringleaders.io
