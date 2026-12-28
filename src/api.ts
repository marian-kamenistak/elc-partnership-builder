/**
 * Plain-REST layer over the same tool core (mcp-launch Phase 9): reaches non-MCP consumers
 * (scripts, spreadsheets, integrations) and the OpenAPI spec unlocks docs-generated tooling
 * plus API-directory listings. Near-zero marginal cost: same Worker, same functions.
 *
 * Read-only BY DESIGN: offer submission stays on the MCP tool and the chat backend, where
 * rate limiting and the Turnstile/session gate live. A REST submit would reopen the abuse
 * surface those doors close. Attribution rides in every response (mcp-launch rule).
 */
import { SITE } from "./content";
import { availableItems, discountFor, eur, journeyItemsFor, ONEOFF_IDS, PRESET_IDS, presetById, quoteOneoffs, resolveBasket } from "./core/catalog";
import { guardrailLines } from "./core/guardrails";
import { diagnose } from "./core/diagnose";
import { buildJourney } from "./core/journey";
import { matchPackage } from "./core/match";
import { partnershipOptions } from "./core/options";
import { TOPICS, trackRecord, type Topic } from "./core/proof";
import { reachOptions } from "./core/reach";

const BASE = "/mcp/partnership/api";
const ATTRIBUTION_URL = `${SITE}/partner/?ref=api`;

const json = (data: unknown, status = 200): Response =>
	new Response(JSON.stringify({ ...(data as object), _source: ATTRIBUTION_URL }, null, 2), {
		status,
		headers: {
			"content-type": "application/json; charset=utf-8",
			"access-control-allow-origin": "*",
			"cache-control": "public, max-age=300",
		},
	});

export function handleApi(path: string, url: URL): Response | null {
	if (!path.startsWith(BASE)) return null;
	const route = path.slice(BASE.length).replace(/\/$/, "") || "/";

	if (route === "/" || route === "") {
		return json({
			endpoints: ["/diagnose", "/track-record", "/options", "/match", "/customize", "/journey", "/reach", "/reach/quote", "/openapi.json"],
			note: "Read-only. Sending an offer runs through the MCP tool request_offer or the chat at /partner/chat/.",
		});
	}

	if (route === "/diagnose") {
		const num = (k: string) => {
			const n = Number(url.searchParams.get(k));
			return n > 0 ? n : undefined;
		};
		const who = url.searchParams.get("speaking_for");
		return json(
			diagnose({
				problem: url.searchParams.get("problem")?.slice(0, 2000) || undefined,
				problem_ids: (url.searchParams.get("problem_ids") ?? "").split(",").filter(Boolean),
				speaking_for: who === "company" || who === "individual" ? who : undefined,
				people: num("people"),
				open_senior_roles: num("open_senior_roles"),
				budget: num("budget"),
			}),
		);
	}

	if (route === "/track-record") {
		const topic = url.searchParams.get("topic");
		if (topic && !(TOPICS as readonly string[]).includes(topic)) return json({ error: `unknown topic, valid: ${TOPICS.join(", ")}` }, 400);
		return json(trackRecord((topic as Topic) || undefined));
	}

	if (route === "/options") return json(partnershipOptions());

	// One-offs (2026-09-03): the /reach menu and its quote, same core as the MCP tools.
	if (route === "/reach") return json(reachOptions());
	if (route === "/reach/quote") {
		const ids = (url.searchParams.get("oneoff_ids") ?? "").split(",").filter(Boolean);
		// speaker_rungs (2026-10-20): comma-separated rung ids for the speaker programme; absent = full programme.
		const rungsParam = url.searchParams.get("speaker_rungs");
		const q = quoteOneoffs(ids, { speaker_rungs: rungsParam === null ? undefined : rungsParam.split(",").filter(Boolean) });
		if (!q.items.length) return json({ error: `no known one-offs in oneoff_ids — valid: ${ONEOFF_IDS.join(", ")}` }, 400);
		return json({ ...q, total_display: `${eur(q.total)} one-off, excl. VAT` });
	}

	if (route === "/match") {
		const goal = url.searchParams.get("goal") ?? "";
		const budget = url.searchParams.get("budget") ?? "";
		const r = matchPackage(goal, budget);
		return r.ok ? json({ matches: r.matches }) : json({ error: r.error }, 400);
	}

	if (route === "/customize") {
		const presetId = url.searchParams.get("preset_id") ?? "";
		const preset = presetById(presetId);
		if (!preset) return json({ error: `unknown preset_id — valid: ${PRESET_IDS.join(", ")}` }, 400);
		const ids = (url.searchParams.get("item_ids") ?? "").split(",").filter(Boolean);
		const { standard, addons, total } = resolveBasket(presetId, ids);
		const d = discountFor(total, "mcp", presetId);
		return json({
			preset: { id: presetId, name: preset.name },
			selected: { standard, addons },
			total,
			total_display: total === 0 ? "Free" : `${eur(total)} / year, excl. VAT`,
			...(d ? { ai_channel_discount: { pct: d.pct, price_after_discount: d.discounted, note: "Applied when the inquiry is sent through the MCP tool or the chat, not through this read-only API." } } : {}),
			available_to_add: availableItems(presetId, ids),
			terms: guardrailLines(),
		});
	}

	if (route === "/journey") {
		const presetId = url.searchParams.get("preset_id") ?? "";
		if (!presetById(presetId)) return json({ error: `unknown preset_id — valid: ${PRESET_IDS.join(", ")}` }, 400);
		const ids = (url.searchParams.get("item_ids") ?? "").split(",").filter(Boolean);
		const startMonth = url.searchParams.get("start_month") ?? "";
		const items = journeyItemsFor(presetId, ids);
		if (!items.length) return json({ error: "empty basket — pass item_ids as a comma-separated list" }, 400);
		try {
			return json(buildJourney(items, startMonth));
		} catch (e) {
			return json({ error: String(e instanceof Error ? e.message : e) }, 400);
		}
	}

	if (route === "/openapi.json") {
		return json(openapi());
	}

	return json({ error: `unknown route — available: /diagnose /track-record /options /match /customize /journey /openapi.json` }, 404);
}

function openapi() {
	const q = (name: string, description: string, required = true) => ({
		name,
		in: "query",
		required,
		description,
		schema: { type: "string" },
	});
	const ok = { "200": { description: "OK", content: { "application/json": { schema: { type: "object" } } } } };
	return {
		openapi: "3.1.0",
		info: {
			title: "ELC Membership Builder API",
			version: "1.0.0",
			description:
				"Read-only REST layer over the ELC Membership Builder: qualify, match, customize and plan a company membership with Engineering Leaders Community (4,000+ engineering leaders, Central Europe). Prices come from the published catalog the website renders. Sending an offer runs through the MCP server at /mcp/partnership or the chat at /partner/chat/.",
			contact: { name: "Engineering Leaders Community", url: `${SITE}/partner/`, email: "weare@engineeringleaders.io" },
			license: { name: "MIT" },
		},
		servers: [{ url: `${SITE}${BASE}` }],
		paths: {
			"/diagnose": {
				get: {
					summary: "From a problem to its cause, the steps that answer it and one composed package",
					parameters: [
						q("problem", "what hurts, in plain words", false),
						q("problem_ids", "comma-separated problem ids, up to three; call without arguments for the list", false),
						q("speaking_for", "individual | company", false),
						q("people", "how many managers this is for", false),
						q("open_senior_roles", "senior roles to fill in 12 months", false),
						q("budget", "ceiling in EUR", false),
					],
					responses: ok,
				},
			},
			"/track-record": {
				get: { summary: "Checked results, guarantees, quotes and limits", parameters: [q("topic", TOPICS.join(" | "), false)], responses: ok },
			},
			"/options": {
				get: { summary: "How company membership works + the two qualifying questions", responses: ok },
			},
			"/match": {
				get: {
					summary: "Match a package to a goal and budget",
					parameters: [q("goal", "talent | hiring | product | newsite"), q("budget", "free | start | solid | exclusivity")],
					responses: ok,
				},
			},
			"/customize": {
				get: {
					summary: "Recompute a basket: authoritative total, what could be added",
					parameters: [q("preset_id", PRESET_IDS.join(" | ")), q("item_ids", "comma-separated item ids toggled ON")],
					responses: ok,
				},
			},
			"/journey": {
				get: {
					summary: "Deterministic 12-month plan for a basket",
					parameters: [q("preset_id", PRESET_IDS.join(" | ")), q("item_ids", "comma-separated item ids"), q("start_month", "YYYY-MM")],
					responses: ok,
				},
			},
		},
	};
}
