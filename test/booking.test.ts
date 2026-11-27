/**
 * Cal.com booking hook. Fixtures are real captures (webhook version 2021-10-20) copied from
 * projects/briefs/reclaim-to-calcom/fixtures; the partner case sets metadata.src=partner on a copy.
 */
import { readFileSync } from "node:fs";
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleBookingHook, isPartnerBooking, type BookingEnv } from "../src/booking";

const fx = (n: string) => JSON.parse(readFileSync(new URL(`./fixtures/fixture-${n}-2021.json`, import.meta.url), "utf8"));
const SECRET = "test-secret";
const env: BookingEnv = {
	CALCOM_WEBHOOK_SECRET: SECRET,
	ATTIO_TOKEN: "attio",
	SLACK_BOT_TOKEN_ELC: "slack",
	SLACK_PARTNERS_CHANNEL: "CPARTNERS",
	SLACK_INTRO_CHANNEL: "CINTRO",
} as unknown as BookingEnv;

const partner = (d: any) => {
	const c = structuredClone(d);
	c.payload.metadata.src = "partner";
	return c;
};
const sign = (raw: string) => createHmac("sha256", SECRET).update(raw).digest("hex");
const req = (body: unknown, sig?: string) => {
	const raw = typeof body === "string" ? body : JSON.stringify(body);
	return new Request("https://x/mcp/partnership/booking-hook", {
		method: "POST",
		headers: { "x-cal-signature-256": sig ?? sign(raw) },
		body: raw,
	});
};

let calls: { url: string; init?: RequestInit }[];
let notes: string;
beforeEach(() => {
	calls = [];
	notes = "";
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string, init?: RequestInit) => {
			calls.push({ url, init });
			const j = (b: unknown) => new Response(JSON.stringify(b), { status: 200 });
			if (url.includes("/people/records/query")) return j({ data: [{ id: { record_id: "p1" }, values: { company: [{ target_record_id: "c1" }] } }] });
			if (url.includes("/companies/records/c1/entries")) return j({ data: [{ list_api_slug: "elc_partners_queue", entry_id: "e1" }] });
			if (url.includes("/lists/elc_partners_queue/entries/e1")) {
				if (init?.method === "PATCH") {
					notes = JSON.parse(String(init.body)).data.entry_values.queue_notes;
					return j({});
				}
				return j({ data: { entry_values: { queue_notes: [{ value: notes }] } } });
			}
			return j({ ok: true });
		}),
	);
});
afterEach(() => vi.unstubAllGlobals());

const attio = () => calls.filter((c) => c.url.includes("api.attio.com"));
const slack = () => calls.filter((c) => c.url.includes("slack.com")).map((c) => JSON.parse(String(c.init!.body)));

describe("signature", () => {
	it("403s on a bad signature and touches nothing", async () => {
		const res = await handleBookingHook(req(partner(fx("created")), "deadbeef"), env);
		expect(res.status).toBe(403);
		expect(calls).toHaveLength(0);
	});
	it("403s on a missing header and on a body altered after signing", async () => {
		const raw = JSON.stringify(partner(fx("created")));
		const sig = sign(raw);
		expect((await handleBookingHook(req(raw + " ", sig), env)).status).toBe(403);
		expect((await handleBookingHook(req(raw, ""), env)).status).toBe(403);
	});
	it("runs log-only (200, no side effects) when no secret is configured", async () => {
		const res = await handleBookingHook(req(partner(fx("created")), "x"), { ...env, CALCOM_WEBHOOK_SECRET: undefined });
		expect(res.status).toBe(200);
		expect(calls).toHaveLength(0);
	});
});

describe("partner detection", () => {
	it("metadata.src=partner or type=partner-call; fixture alone is a plain intro", () => {
		expect(isPartnerBooking(fx("created").payload)).toBe(false);
		expect(isPartnerBooking(partner(fx("created")).payload)).toBe(true);
		expect(isPartnerBooking({ type: "partner-call", metadata: {} })).toBe(true);
	});
});

describe("created", () => {
	it("partner: marks queue_notes with the uid and pings the partners channel", async () => {
		const res = await handleBookingHook(req(partner(fx("created"))), env);
		expect(res.status).toBe(200);
		expect(notes).toBe("Call booked (Cal.com booking jXJ6A1J6iENhKL2UZ8PQZU) — marian+calcomtest@kamenistak.com");
		const q = JSON.parse(String(attio()[0].init!.body));
		expect(q.filter.email_addresses).toBe("marian+calcomtest@kamenistak.com");
		expect(slack()[0].channel).toBe("CPARTNERS");
		expect(slack()[0].text).toContain("Call booked");
	});
	it("partner: a repeat delivery is idempotent", async () => {
		await handleBookingHook(req(partner(fx("created"))), env);
		const before = notes;
		await handleBookingHook(req(partner(fx("created"))), env);
		expect(notes).toBe(before);
		expect(attio().filter((c) => c.init?.method === "PATCH")).toHaveLength(1);
	});
	it("plain intro: Slack to the intro channel, Attio untouched", async () => {
		const res = await handleBookingHook(req(fx("created")), env);
		expect(res.status).toBe(200);
		expect(attio()).toHaveLength(0);
		expect(slack()[0].channel).toBe("CINTRO");
		expect(slack()[0].text).toContain("Intro call booked");
	});
	it("browser (Teams) capture without src is a plain intro", async () => {
		await handleBookingHook(req(fx("created-browser-teams")), env);
		expect(attio()).toHaveLength(0);
	});
});

describe("rescheduled", () => {
	it("partner: rewrites the old line in place, no second 'booked'", async () => {
		await handleBookingHook(req(partner(fx("created"))), env);
		await handleBookingHook(req(partner(fx("rescheduled"))), env);
		expect(notes).toBe("Call booked (Cal.com booking b1AYeuaH6eeuxDHhZmx97N) — marian+calcomtest@kamenistak.com");
		expect(notes.match(/Call booked/g)).toHaveLength(1);
		expect(slack().at(-1)!.text).toContain("rescheduled");
		expect(slack().at(-1)!.text).toContain("jXJ6A1J6iENhKL2UZ8PQZU");
	});
	it("partner: appends when the old line is not there", async () => {
		await handleBookingHook(req(partner(fx("rescheduled"))), env);
		expect(notes).toContain("Call booked (Cal.com booking b1AYeuaH6eeuxDHhZmx97N)");
	});
	it("plain intro: Slack note only", async () => {
		await handleBookingHook(req(fx("rescheduled")), env);
		expect(attio()).toHaveLength(0);
		expect(slack()[0].text).toContain("rescheduled");
	});
});

describe("cancelled", () => {
	it("partner: Slack to partners channel only, Attio untouched", async () => {
		await handleBookingHook(req(partner(fx("cancelled"))), env);
		expect(attio()).toHaveLength(0);
		expect(slack()[0].channel).toBe("CPARTNERS");
		expect(slack()[0].text).toContain("cancelled");
	});
	it("plain intro: intro channel", async () => {
		await handleBookingHook(req(fx("cancelled")), env);
		expect(slack()[0].channel).toBe("CINTRO");
	});
});
