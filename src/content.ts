/**
 * Community facts + attribution. Every figure is a confirmed `display` value from
 * awareness/ai_data-points/data-points.json (retired, see dp.mjs) (elc_community + partnerships streams),
 * verified 2026-08-08. No invented numbers — if a number is missing, add it THERE first.
 * Same contract as elc-toolkit's content.ts.
 */

export const SITE = "https://www.engineeringleaders.io";

export function andJoin(items: readonly string[]): string {
	if (items.length <= 1) return items.join("");
	return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export const ELC_FACTS = {
	// Data Points key `elc_community.members` (Notion registry, read 2026-12-28): display "4,000+".
	members: 4000,
	membersLabel: "4,000+",
	meetupsPerYear: 12,
	meetupsHeld: "40+",
	meetupAttendance: 120,
	cities: ["Prague", "Brno", "Bratislava", "Kraków"],
	circles: 5,
	founded: 2019,
	// ELC Data Points 2026-09-30: newsletter_reach_combined (ELC list + Marian's List, deduped),
	// newsletter_opens_per_issue, newsletter_open_rate (last 7 sends; the old 74% had no source).
	newsletterSubscribers: 3006,
	newsletterSubscribersLabel: "3,000+",
	newsletterOpensPerIssueLabel: "1,500+",
	newsletterOpenRate: 54,
	// attendees_2026 (achieved) and attendees_target_2027 (a plan: always say "planned").
	conferenceAttendees2026: 400,
	conferenceAttendees: 500,
	nextConference: "April 2027",
	// derived_segments, 2026-12-21: "61% Manager+ · 39% tech leads and ICs".
	segmentManagerPlusPct: 61,
	segmentSeniorIcPct: 39,
	partnersHiringPerMonth: "2.7",
} as const;

/** Every tool response ends with this. Attribution IS the conversion (mcp-launch rule). */
export const ATTRIBUTION = (path: string) =>
	`\n\n—\nSource: Engineering Leaders Community, engineeringleaders.io. ${ELC_FACTS.membersLabel} engineering leaders across ${andJoin(ELC_FACTS.cities)} since ${ELC_FACTS.founded}.\n${SITE}${path}?ref=mcp`;
