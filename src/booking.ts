/**
 * Cal.com booking webhook receiver (2026-11-27), the successor of the Reclaim hook in reclaim.ts
 * (which stays mounted until the Reclaim cutover is done). Facts proven on the live account:
 * ~/ai/agentic-os/projects/briefs/reclaim-to-calcom/calcom-contract.md.
 *
 * - Header `x-cal-signature-256` = hex HMAC-SHA256(CALCOM_WEBHOOK_SECRET, raw body), checked in
 *   constant time BEFORE the body is parsed. Mismatch -> 403. No secret set -> LOG-ONLY (same
 *   posture as the Reclaim hook: an unauthenticated endpoint must not mutate the CRM).
 * - Envelope `{ triggerEvent, createdAt, payload }`, webhook version 2021-10-20.
 * - Partner booking iff `payload.metadata.src === "partner"` or `payload.type === "partner-call"`.
 *   Anything else is a plain intro: Slack only, Attio untouched (same asymmetry as Reclaim).
 * - Booker = attendees[0].email; idempotency key = payload.uid. A reschedule is a NEW uid;
 *   `payload.rescheduleUid` is the old one, so the old queue_notes line is rewritten in place.
 */
import { markPartnerQueue, postSlack, type ReclaimEnv } from "./reclaim";

export type BookingEnv = ReclaimEnv & { CALCOM_WEBHOOK_SECRET?: string };

export function isPartnerBooking(payload: unknown): boolean {
	const p = payload as any;
	const src = p?.metadata?.src;
	if (typeof src === "string" && src.trim().toLowerCase() === "partner") return true;
	return p?.type === "partner-call";
}

async function hmacHex(secret: string, body: string): Promise<string> {
	const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
	const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
	return [...sig].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time string compare (length leak only, which a fixed-length hex digest does not need to hide). */
function timingSafeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diff === 0;
}

const json = (status: number, body: Record<string, unknown>) =>
	new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export async function handleBookingHook(request: Request, env: BookingEnv): Promise<Response> {
	const ok = (msg: string) => json(200, { ok: true, note: msg });
	const raw = await request.text();

	const secret = env.CALCOM_WEBHOOK_SECRET;
	if (!secret) {
		console.log("[BOOKING_HOOK_LOG_ONLY]", raw.slice(0, 2000));
		return ok("log-only: CALCOM_WEBHOOK_SECRET not set");
	}
	const sigHeader = (request.headers.get("x-cal-signature-256") ?? "").replace(/^sha256=/, "").trim().toLowerCase();
	if (!timingSafeEqual(sigHeader, await hmacHex(secret, raw))) {
		console.error("[BOOKING_HOOK_BAD_SIG] header_len=" + sigHeader.length);
		return json(403, { ok: false, error: "bad_signature" });
	}

	let body: any;
	try {
		body = JSON.parse(raw);
	} catch {
		return ok("unparseable body, acknowledged");
	}
	const trigger = String(body?.triggerEvent ?? "");
	const p = body?.payload ?? {};
	const email = typeof p?.attendees?.[0]?.email === "string" ? p.attendees[0].email.trim().toLowerCase() : "";
	const uid = typeof p?.uid === "string" && p.uid ? p.uid : "unknown";
	if (!email) {
		console.log("[BOOKING_HOOK_NO_EMAIL]", raw.slice(0, 2000));
		return ok("no attendee email found, logged for calibration");
	}
	const isPartner = isPartnerBooking(p);
	const introChannel = env.SLACK_INTRO_CHANNEL;
	const kind = isPartner ? "partnership call" : "intro call";

	if (trigger === "BOOKING_CANCELLED") {
		await postSlack(env, `:calendar: Cal.com: *${email}* cancelled their ${kind} (booking ${uid}).`, isPartner ? undefined : introChannel);
		return ok("cancellation pinged");
	}

	const rescheduled = trigger === "BOOKING_RESCHEDULED";
	const oldUid = typeof p?.rescheduleUid === "string" && p.rescheduleUid ? p.rescheduleUid : "";
	const when = typeof p?.startTime === "string" ? ` for ${p.startTime}` : "";

	if (!isPartner) {
		await postSlack(
			env,
			rescheduled
				? `:calendar: *Intro call rescheduled* via Cal.com: ${email} (booking ${uid})${when}. Nothing written to Attio.`
				: `:wave: *Intro call booked* via Cal.com: ${email} (booking ${uid}). Not a partnership lead — nothing written to Attio.`,
			introChannel,
		);
		return ok(rescheduled ? "intro rescheduled, slack only" : "intro call, slack only");
	}

	const attioNote = await markPartnerQueue(
		env,
		email,
		`Call booked (Cal.com booking ${uid})`,
		rescheduled && oldUid ? `Call booked (Cal.com booking ${oldUid})` : undefined,
	);
	await postSlack(
		env,
		rescheduled
			? `:calendar: *Partnership call rescheduled* via Cal.com: ${email} (booking ${uid}, was ${oldUid || "unknown"})${when}. Attio: ${attioNote}.`
			: `:dart: *Call booked* via Cal.com: ${email} (booking ${uid}). Attio: ${attioNote}. If this is an AI-channel inquiry, the loop is closed — offer sent, call booked.`,
	);
	return ok(`processed: ${attioNote}`);
}
