/**
 * The track record: why a visitor can trust ELC with the problem they just described.
 *
 * Rules (Marian: facts only):
 *  - Each figure is a confirmed row of the ELC Data Points registry. `facts` names the row and the
 *    display text, and test/proof.test.ts compares both with the registry copy in elc-web, so a
 *    figure that moves there fails the test here.
 *  - Each claim carries a public page where the visitor can check it.
 *  - Partner hire counts are not quoted until the partner confirms them.
 *  - Quotes are verbatim from engineeringleaders.io. Never edit, shorten or translate one.
 */
import { SITE } from "../content";
import { eur, hireFee, meta } from "./catalog";

export const TOPICS = ["hiring", "growing_managers", "visibility", "reaching_buyers", "ai_adoption", "new_city", "individual"] as const;
export type Topic = (typeof TOPICS)[number];

export type Proof = { topics: readonly Topic[]; claim: string; check_at: string; facts: Record<string, string> };

const review = (slug: string) => `${SITE}/partner/${slug}/review/2026/`;
const STATS = `${SITE}/statistics/`;
const ALL = TOPICS;

export const PROOF: Proof[] = [
	{
		topics: ALL,
		claim: "ELC started in 2019 and has 4,000+ members who work at 600+ companies.",
		check_at: STATS,
		facts: { "elc_community.founded": "2019", "elc_community.members": "4,000+", "elc_community.member_companies": "600+" },
	},
	{
		topics: ["visibility", "hiring", "new_city", "individual"],
		claim: "40+ public meetups so far, 12 a year. 12 of 13 measured meetups drew 100+ applications.",
		check_at: STATS,
		facts: { "elc_community.meetups_held": "40+", "elc_community.meetups_per_year": "12", "elc_community.meetups_100_applications": "12 of 13" },
	},
	{
		topics: ["hiring"],
		claim: "Partners hire 2.7 engineering leaders a month from this community. ELC counts it from the introductions Marian makes.",
		check_at: `${SITE}/hire-engineers-czech-republic/`,
		facts: { "partnerships.hires_per_month": "2.7" },
	},
	{
		topics: ["hiring", "visibility"],
		claim: "Ataccama hosted 4 ELC meetups at its Prague HQ. 316 people applied for the 120 seats of the largest one.",
		check_at: review("ataccama"),
		facts: { "partnerships.ataccama_meetups_hosted": "4", "partnerships.ataccama_review_peak_applied": "316" },
	},
	{
		topics: ["visibility", "reaching_buyers"],
		claim: "Apify: 382 people applied for one ELC meetup at its Prague office. Its VP Product spoke on the ELC Conference 2026 main stage.",
		check_at: review("apify"),
		facts: { "partnerships.apify_review_43_applied": "382" },
	},
	{
		topics: ["visibility", "reaching_buyers", "new_city"],
		claim: "Everpure's contract said 2 speakers. ELC delivered 4 speakers on 5 stages, in Prague and Kraków.",
		check_at: review("everpure"),
		facts: { "partnerships.everpure_review_speakers": "4", "partnerships.everpure_review_stage_appearances": "5" },
	},
	{
		topics: ["growing_managers", "visibility"],
		claim: "60 Barclays people signed up for ELC meetups in one year. Attendees rated the first meetup at Barclays 4.5/5.",
		check_at: review("barclays"),
		facts: { "partnerships.barclays_review_people_registered": "60", "partnerships.barclays_meetup_32_rating": "4.5/5" },
	},
	{
		topics: ["reaching_buyers", "hiring"],
		claim: "1,500+ engineering leaders open each issue of the Leaders' Brief newsletter.",
		check_at: STATS,
		facts: { "elc_community.newsletter_opens_per_issue": "1,500+" },
	},
	{
		topics: ["growing_managers", "individual"],
		claim: "Marian has mentored 360+ leaders. Mentees rate each session right after it, and the average since 2024 is 9.79/10.",
		check_at: `${SITE}/mentor/`,
		facts: { "mentoring.mentees_upskilled": "360+", "mentoring.avg_session_rating": "9.79/10" },
	},
	{
		topics: ["reaching_buyers", "visibility", "new_city"],
		claim: "400+ people came to ELC Conference 2026.",
		check_at: STATS,
		facts: { "elc_conference.attendees_2026": "400+" },
	},
	{
		// Marian, 2026-12-28. Never add IDC: its agreement (clause 9.10) bars using the name without written consent.
		topics: ["ai_adoption"],
		claim: "ELC's AI adoption clients include Groupon and Trinity Bank.",
		check_at: `${SITE}/ai-adoption/`,
		facts: {},
	},
	{
		topics: ["ai_adoption"],
		claim: "Two people do the work: Marian, with 35+ fractional CTO engagements, and Petr Glaser of BleedingDev, who works on AI agents and AI in engineering.",
		check_at: `${SITE}/ai-adoption/`,
		facts: {},
	},
];

/** What the visitor risks. Terms come from the catalog where the catalog carries them. */
export function safeguards(topic?: Topic): { topics: readonly Topic[]; line: string }[] {
	const t = meta.payment_terms;
	const all: { topics: readonly Topic[]; line: string }[] = [
		...(t?.invoice_after_yes && t.walk_away
			? [
					{
						topics: ["hiring", "growing_managers", "visibility", "reaching_buyers"] as const,
						line: "Yearly packages: ELC sends the yearly invoice only after your first meetup or session. If you are not convinced, you stop there and pay only the food and drinks of your meetup, plus a venue if ELC had to rent one.",
					},
				]
			: []),
		{ topics: ["hiring"], line: `Hiring: the fee is one flat ${eur(hireFee())} per hire, and you pay it when the person starts.` },
		{ topics: ["growing_managers", "individual"], line: "Mentoring: a session you rate below 9 out of 10 is free." },
		{ topics: ["growing_managers", "individual"], line: "Academy courses: if the group scores the course under 9 out of 10, everyone in it gets the full amount back." },
		{ topics: ["individual"], line: "12 Angry Men peer groups: if you rate the first two sessions below 9 out of 10 on average, you get the full price back. Tell ELC before session 3." },
		{ topics: ["ai_adoption"], line: "AI adoption engagement: you agree a KPI for each month, and a month that misses its KPI is not invoiced. The check is credited in full against an engagement signed within 90 days." },
		{ topics: ["visibility", "reaching_buyers", "new_city"], line: `One-off items and the Community Launch steps: the price is credited in full against a company membership signed within ${meta.oneoff?.credit_days ?? 90} days.` },
	];
	return topic ? all.filter((s) => s.topics.includes(topic)) : all;
}

export const VOICES: { topics: readonly Topic[]; quote: string; who: string; check_at: string }[] = [
	{
		topics: ["ai_adoption", "growing_managers"],
		quote: "His recommendations extended beyond technical solutions, offering strategic advice on improving the overall robustness of the system.",
		who: "Ondrej Stastny, Chief Digital Officer at TrinityBank, about Marian's advisory work, not about AI adoption",
		check_at: "https://www.marian.coach/testimonials/",
	},
	{
		topics: ["visibility", "reaching_buyers", "hiring"],
		quote: "Bringing together 90% of the Czech and Slovak tech and product scene in one place? That had to be one hell of a job.",
		who: "Marek Trunkát, CTO at Apify, about ELC Conference 2025",
		check_at: `${SITE}/partner/membership/visibility/`,
	},
	{
		topics: ["individual", "growing_managers"],
		quote:
			"Practical and inspiring. This community offers firsthand insights into the realities behind all lessons and achievements. They teach you how to mix oil and water of Tech and Business so this is a win-win. To see people behind titles. To grow. Essential for today’s and tomorrow’s leaders!",
		who: "Tetiana Lobanovska, Engineering Manager, Analytics Platform at Pure Storage",
		check_at: `${SITE}/`,
	},
];

/** Said out loud on purpose: a buyer who finds a limit alone stops trusting the rest. */
export const LIMITS = [
	"Meetup figures are applications or confirmed registrations, not a count of people in the room.",
	"ELC does not quote how many people a named partner hired until that partner confirms it.",
	"ELC does not promise a number of hires or leads.",
	"ELC names AI adoption clients but has published no measured result for them yet. Ask Marian about the work on the call.",
];

export function trackRecord(topic?: Topic) {
	const has = (x: { topics: readonly Topic[] }) => !topic || x.topics.includes(topic);
	return {
		topic: topic ?? "all",
		proof: PROOF.filter(has).map(({ claim, check_at }) => ({ claim, check_at })),
		safeguards: safeguards(topic).map((s) => s.line),
		voices: VOICES.filter(has).map(({ quote, who, check_at }) => ({ quote, who, check_at })),
		limits: topic && topic !== "ai_adoption" ? LIMITS.slice(0, 3) : LIMITS,
	};
}

export function renderTrackRecord(topic?: Topic): string {
	const r = trackRecord(topic);
	return [
		`ELC's track record${topic ? ` for ${topic.replaceAll("_", " ")}` : ""}: ${r.proof.length} facts, each with a public page to check it.`,
		r.proof.map((p) => `- ${p.claim} Check: ${p.check_at}`).join("\n"),
		r.safeguards.length ? `What the visitor risks:\n${r.safeguards.map((s) => `- ${s}`).join("\n")}` : "",
		r.voices.length ? `In their words (quote verbatim or not at all):\n${r.voices.map((v) => `- "${v.quote}" ${v.who}. ${v.check_at}`).join("\n")}` : "",
		`Say these limits too:\n${r.limits.map((l) => `- ${l}`).join("\n")}`,
		"How to use it: pick the two or three facts closest to the visitor's problem and give the links. Add no figure, client or outcome that is not listed here.",
		"Next: diagnose_problem if they have not described their problem yet. If they have, go back to the package, or book_intro_call if they want to ask Marian directly.",
	]
		.filter(Boolean)
		.join("\n\n");
}
