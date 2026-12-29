# elc-partnership-builder

## What this is
The **ELC Package Builder** (public name since 2026-12-28; repo, Worker, registry id and endpoint keep `elc-partnership-builder`) for the **elc** stream: an authless MCP server at
`https://www.engineeringleaders.io/mcp/partnership` plus the chat backend for the
`/partner/chat/` widget on elc-web. Thirteen tools: `diagnose_problem` (2026-12-28, the first call: a problem in, its cause, steps and one composed package out; `src/core/diagnose.ts`), `get_track_record` (proof, guarantees, limits; `src/core/proof.ts`), `get_started` (routes a greeting/test/unclear
message to the right tool below), `get_partnership_options`, `match_package`,
`customize_package`, `book_intro_call`, `fit_to_budget`, `build_business_case`,
`design_journey`, `request_offer` — price a partnership from the published catalog, no AI-channel
discount since 2026-10-05 — plus `get_reach_options` and `quote_reach_combo` (2026-09-03), the one-off
menu behind engineeringleaders.io/reach: single items bought once, combo discount by item count,
no AI-channel percentage. Registered on the MCP Registry and LobeHub (Smithery shut down 2026-10-31).

## Stack
- Cloudflare Worker + Durable Object `ElcPartnershipBuilder` (`MCP_OBJECT`), `McpAgent` (`agents` ^0.17), streamable HTTP
- TypeScript 6, zod 4, vitest 3, `@posthog/mcp` + `posthog-node`; chat via Claude API (`CHAT_MODEL` = `claude-sonnet-5`)
- wrangler ^4.105, npm (pnpm lockfile also present)
- KV `UPTIME_STATE` (`d07fc3148192400f890345abe1f05cca`); rate limiters `OFFER_RATE_LIMITER` (2001), `CHAT_RATE_LIMITER` (2002)
- Cron `*/15 * * * *` uptime probe (`src/uptime.ts`), Slack on failure only; reads the control-room pause flag first and reports each daily summary and failure as a v2 run (`src/run-report.ts`, vendored `src/vendor/automation-kit`)

## Run / build / deploy / test
```bash
# dev:    npm run dev
# build:  npm run type-check
# test:   npm test                                  # vitest run (test/*.test.ts)
# tools:  npx tsx scripts/tool.mjs list             # local harness, request_offer stubbed
# deploy: set -a && source ~/.env && set +a && npm run deploy   # runs secret-sync first
```

## Sources of truth
| Data | Lives in | Id / path |
|---|---|---|
| Offer catalog (prices, presets) | `business/elc/partnerships/offers/catalog.yaml` → `npm run offers:sync` in `web/elc-web` | generates `src/data/offer-catalog.json` (not in repo) |
| Problems and first steps | elc-web home wizard `src/components/sections/ProblemPicker.astro` and `src/core/diagnose.ts` | change both together |
| Track record figures | ELC Data Points registry | `test/proof.test.ts` compares them with elc-web's synced copy in the main checkout: when a figure moves, ship elc-web and fast-forward that checkout first |
| Public catalog | engineeringleaders.io | `/partner/offer-catalog.json` |
| Inquiries | Attio | Partners pipeline |
| Secrets (1Password → Worker) | `.op-secrets` | `ANTHROPIC_API_KEY`, `ATTIO_TOKEN`, `RESEND_API_KEY`, `SLACK_BOT_TOKEN_ELC`, `SLACK_WEBHOOK_URL` |
| Secrets (CF Secrets Store `e5f76638…`) | `wrangler.jsonc` | `PARTNER_CHAT_TURNSTILE_SECRET`, `RECLAIM_WEBHOOK_SECRET` |
| Unmanaged Worker secrets | Cloudflare only | `CHAT_SESSION_SECRET`, `SLACK_PARTNERS_CHANNEL`, `MCP_USAGE_SLACK_CHANNEL` |

## Definition of done
- [ ] `npm test` and `npm run type-check` exit 0
- [ ] `wrangler deploy` exits 0
- [ ] `tools/list` POST to `https://www.engineeringleaders.io/mcp/partnership` returns **14** — the 13 tools above plus `get_more_tools`, which `instrumentMcpUsage` injects; GET returns 200 HTML
- [ ] `wrangler tail --format json` for 60s: zero `console.error`, zero exceptions
- [ ] `server.json` changed (title, description, websiteUrl): bump its `version` and republish with `mcp-publisher` (recipe: LAUNCH-STATUS.md), then read the entry back from the registry API. A deploy does not update the listing: it advertised the 16% AI discount for 12 weeks after the discount ended (found 2026-12-28)
- [ ] Any offer change also walked through the stream checklist in `business/elc/CLAUDE.md` (pages, elc-web, llms, schemas)

## Gotchas
- Do not re-push Secrets Store secrets via `.op-secrets` — a same-name plain secret collides with the binding (2026-08-25).
- `CHAT_ENABLED=false` is the kill switch for the widget; `CHAT_TURNSTILE_SECRET` is the "ELC Partner Chat" widget, not elc-web's "Partner Offer" one.
- Run reports (automation-visibility R-W, 2026-10-26): the cron posts to control-room through the `CONTROL_ROOM` service binding (secret `CONTROL_ROOM_TOKEN`, `.op-secrets`): a failure when it pages (2 bad ticks in a row), plus one success a day (first tick after 00:00 UTC). Test: `wrangler deploy --var REPORT_JOB_ID:zz-<name>` reports every tick; redeploy without it.
