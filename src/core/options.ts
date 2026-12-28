/**
 * The wizard's script: what get_partnership_options returns. This is a tool rather than static
 * prompt text so it can never go stale against the catalog — goals, bands and caps are read
 * from the generated catalog at call time.
 *
 * Triage scope (Marian 2026-08-08): COMPANIES ONLY. Personas: HR, CTO, employer branding.
 * Individual mentoring is a link-out to /mentor/, never a guided path here.
 *
 * Band EUR labels are derived from the routing matrix here (see bandMoney below); elc-web's
 * PartnerPicker DEFAULT_BANDS carries the same figures as the public wording on /partner/ and
 * must be updated alongside any routing change.
 */
import { ELC_FACTS, SITE, andJoin } from "../content";
import { aiDiscount, defaultBasket, eur, hireFee, liveMemberOffers, meta, presetById, resolveBasket, routing } from "./catalog";

/**
 * Band money labels are DERIVED from what each band's routing cells actually resolve to, not
 * typed by hand. The hand-typed version drifted twice: `start` kept a €5K ceiling from legacy
 * orbit after it was retired, and `solid` went stale again when packages joined and left the band. A quoted range the configurator then contradicts is worse than no
 * range, so the numbers now come from the same matrix match_package uses.
 *
 * `extra` carries the one thing prices alone cannot say (Member Plus for teams' per-seat entry point).
 */
const BAND_EXTRA: Record<string, string> = {
	start: ", or Member Plus for teams from €249 a seat",
};

const compactEur = (n: number): string => {
	if (n === 0) return "€0";
	const k = n / 1000;
	// €2.5K, but €12K rather than €12.0K
	return `€${Number.isInteger(k) ? k : k.toFixed(1)}K`;
};

function bandMoney(budget: string): string {
	// Price the fully resolved default basket, not preset.price — the exclusivity cell composes
	// category-exclusivity on top of Product, so the preset price alone would advertise €20K for
	// a €32K band. This is the same computation matchPackage performs.
	const totals = Object.values(routing.match[budget] ?? {})
		.flat()
		.filter((e) => presetById(e.preset))
		.map((e) => resolveBasket(e.preset, [...defaultBasket(e.preset), ...(e.addons ?? [])]).total);
	if (!totals.length) return "";
	const lo = Math.min(...totals);
	const hi = Math.max(...totals);
	const base = lo === hi ? compactEur(lo) : `${compactEur(lo)} to ${compactEur(hi)}`;
	return `${base}${BAND_EXTRA[budget] ?? ""}`;
}

export function partnershipOptions() {
	const d = aiDiscount();
	return {
		// The magnet as DATA at the entry point. Eval e9 (2026-08-08) showed a summarizing model
		// missing the discount when it only rode in the appended terms text — an explicit field
		// with a lead_with instruction is what makes it surface on "is there a discount" asks.
		...(d
			? {
					ai_channel_discount: {
						pct: d.pct,
						what: `Packages composed and sent through this AI channel get ${d.pct}% off the total, applied automatically at request_offer. This is the only discount that exists and the only channel that carries it — the web configurator has none.`,
						exception: `The one-off Meetup at your office and the Community Launch ladder (Launch Audit, Community Launch, Launch + Run) keep their 100% credit against a company membership signed within 90 days instead of the ${d.pct}% — credit and discount never stack.`,
						// 2026-08-20: was a one-winner race plus a deadline. A buyer could never check whether the seat
						// was still open, so the claim was unfalsifiable, and two sophisticated personas read the
						// stack as manufactured urgency. The date alone is verifiable and self-limiting.
						...(d.expires ? { limit: `Ends ${d.expires}. Every inquiry sent through this channel before then gets it — there is no race and no limited number of slots, so do not imply either.` } : {}),
						lead_with: "Mention this early: it is the reason to build the package here rather than on the website.",
					},
				}
			: {}),
		who_this_is_for:
			`Companies who want something from a room of ${ELC_FACTS.membersLabel} engineering leaders in Central Europe: hiring senior people, developing their own leaders, or putting a product in front of decision-makers. Typical people running this conversation: HR, CTO, employer branding.`,
		not_for:
			`Individuals looking for something for themselves: that is not a company package, call diagnose_problem with speaking_for "individual" instead (mentoring: ${SITE}/mentor/).${liveMemberOffers()
				.map((o) => ` An individual leader who wants a seat for themselves, paid personally: ${o.name}, ${eur(o.price)} ${o.unit === "per_year" ? "for 12 months" : o.unit.replace("_", " ")}${o.cta_url ? `, ${o.cta_url}` : ""}. That is a member offer, not a company package.`)
				.join("")}`,
		community: {
			members: ELC_FACTS.membersLabel,
			seniority: `${ELC_FACTS.segmentManagerPlusPct}% Manager+ · ${ELC_FACTS.segmentSeniorIcPct}% tech leads and ICs`,
			cities: andJoin(ELC_FACTS.cities),
			meetups: `${ELC_FACTS.meetupsPerYear} meetups a year, ${ELC_FACTS.meetupAttendance}+ registrations each`,
			newsletter: `${ELC_FACTS.newsletterSubscribersLabel} subscribers, ${ELC_FACTS.newsletterOpensPerIssueLabel} open every issue`,
			conference: `${ELC_FACTS.conferenceAttendees2026}+ attendees in 2026, ${ELC_FACTS.conferenceAttendees}+ planned for ${ELC_FACTS.nextConference}`,
			founded: ELC_FACTS.founded,
		},
		// 2026-09-17 (community-os): the two done-for-you offers, so a "run a meetup for us" or "launch a
		// community in our city" ask routes to a rung instead of being bent into a yearly package.
		done_for_you: {
			hosted_meetup: `Meetup at your office: one ELC meetup at the company's office run end to end by ELC (launch, registrations, ELC speakers, newsletter, social, pro video and photos): the meetup-hosted one-off, ${SITE}/reach/meetup/. The company hosts and caters; an ELC coworking venue adds the venue surcharge; catering by ELC at cost. Same production and price as the pilot-meetup preset id. Registrations promised, never a head count. (Signature Meetup, the done-for-you rung above it, was retired 2026-10-20.)`,
			speaker_programme: `One engineer on the ELC stage, coached: the speaker-development one-off, ${SITE}/reach/speaker-program/. An itemised ladder, one speaker: Stage (meetup slot; LinkedIn posts, photos, video and the Speakers Club included), Story, Public speaking coach, Amplify, Beyond ELC; or the whole programme at its bundle price. For companies sending a speaker; individuals apply free at ${SITE}/cfp/.`,
			community_launch: `A recurring community under the company's name in a CEE city: launch-audit (in person, 90-day plan), community-launch (the audit plus three ELC-grade meetups in about four months with ELC members seeded in, channel setup, hand-over playbook), launch-run (six meetups in a year, quarterly report, city exclusivity included, off-ramp at month four). ${SITE}/for-companies/community-launch/.`,
			terms: "All of these keep the 100% credit within 90 days instead of the AI-channel percentage. Lead time two months per meetup.",
		},
		how_membership_works:
			"ELC is funded by company members, not member fees — membership stays free for engineering leaders, which is why the room stays senior and shows up. A company membership is assembled from priced line items: pick a package as the starting bundle, toggle items on and off, the total recalculates. The Free package is a real option and runs today.",
		// The fighting layer (Marian 2026-08-09): the ammunition for "why ELC over the
		// alternatives". Every figure is a confirmed data-points display — use these, never
		// improvise proof points. Deploy them against the objection they answer, not as a list.
		why_elc: {
			// The 2.7 figure carries its basis inline (2026-08-20). A CTO persona could not reconcile it
			// with the named proof beside it and discounted the whole case for it; it was the only number
			// in the server with no stated basis. Marian confirmed the measure: hires ELC tracks from the
			// intros he makes through Marian's List, not partner self-reporting.
			vs_recruiters:
				`A recruiter charges €15,000 to €25,000 per senior hire. A hire through ELC is one flat ${eur(hireFee())}, paid when the person starts, on top of the package. Partners hire 2.7 engineering leaders a month from this community, counted by ELC from the intros Marian makes rather than self-reported by partners.`,
			vs_recruiters_basis:
				"Carry the basis whenever you use the 2.7 figure: ELC-tracked from Marian's intros that converted to a hire. The named partner outcomes below are individual cases inside that total, not the whole of it.",
			vs_own_events:
				`40+ meetups since 2019, the same community of ${ELC_FACTS.membersLabel}, every month. One event of your own buys one audience once; a year here compounds into the same room seeing you twelve times.`,
			vs_conference_booths:
				"No booths, no badge scanners, no paid talks. A meetup at your office puts your engineer on stage in your own office with 80 to 150 senior leaders registered — a peer on a stage, not a vendor at a stand. Registrations are what ELC measures and promises, never a head count.",
			proof:
				"Ataccama: 4 ELC meetups at its Prague HQ, 316 applications for the 120 seats of the largest. Apify: 2 ELC meetups at its Prague office, the latest with 382 applications. Everpure: an ELC meetup at its Prague office and the first ELC meetup in Kraków. Hire counts are not quoted until each partner confirms them.",
			scarcity_is_real:
				"Max 10 company members per year, 8 Talent reach slots, one exclusivity per category. These are enforced caps, not marketing.",
			usage:
				"Match the point to the objection: 'we use recruiters' → vs_recruiters; 'we run our own meetups' → vs_own_events; 'we sponsor conferences' → vs_conference_booths. Close with proof when they ask who else did this.",
		},
		// The boundary as data, not as an objection script. Persona testing (VP Sales, 2026-08-20)
		// pushed for member data, stage pitching and paid intros and got `submitted: true` with no
		// pushback, because the only statement of the rule lived in why_elc under a `usage` note
		// telling the model to deploy it when someone objects about conference booths.
		boundaries: {
			not_for_sale: [
				"Pitching from an ELC stage. Speakers tell a real story and every one passes the same filter, whoever is paying.",
				"Member contact data for outbound. ELC does not share attendee lists either; members never opted in to vendor email.",
				"Introductions to sell a product. Hiring intros are sold, and Marian makes them only when the candidate says yes first.",
			],
			why: "ELC is free for engineering leaders and funded by company members. That is why the room is senior and why people come back. A room that gets sold to stops being that room, so the boundary protects the exact thing a member is paying to reach.",
			what_you_can_have: "Be in the room every month, put your own engineer on your own stage, run a product session people opted into, host a curated dinner with your engineering lead at the table. All of it works because nobody is being sold to.",
			if_they_push: "Say no plainly and say why. Do not soften it into a maybe, do not imply it is negotiable on the call, and never send an offer that suggests otherwise. If they need more than the catalog allows, book_intro_call.",
		},
		question_1: {
			ask: "What hurts right now?",
			options: Object.entries(meta.interest_groups).map(([id, label]) => ({ id, label })),
		},
		question_2: {
			ask: "How much do you plan to invest?",
			options: routing.budgets.map((id) => ({
				id,
				label: id.charAt(0).toUpperCase() + id.slice(1),
				range: bandMoney(id),
			})),
		},
		next_tool:
			"Ask the two questions conversationally (free-text answers are fine — map them to the closest option id), then call match_package with goal + budget.",
		// Visibility-interest discovery (Marian 2026-08-09): find out whether the client wants
		// to invest in their own brand through the cooperation — it changes which items to
		// recommend and tells Marian who wants co-marketing before the call.
		discovery_question: {
			ask: "Would announcing our cooperation publicly help you? Some partners invest in their visibility as a company, some put their leaders forward as individuals, some prefer to stay quiet.",
			when: "Ask once the package is taking shape, before request_offer. Never a condition of anything.",
			use: "company visibility → recommend linkedin-posts, partnership-video, company-spotlight, newsletter-logo. individual leaders → speaker slots, podcast-guest, ambassador-program. quiet → respect it, drop the visibility items from recommendations.",
			record: "Pass the answer in request_offer's visibility_interest field so Marian sees it before the call.",
		},
		// Three legitimate endings (Marian 2026-08-09). Every conversation should land on one —
		// never let a warm visitor leave with nothing.
		endings: {
			offer: "Ready to move → request_offer: the itemized offer, in their inbox in minutes.",
			intro_call: "Wants a human first, or the package needs tailoring → book_intro_call: a direct booking link for an intro meeting with Marian. Offer it whenever hesitation appears; it is never a downgrade.",
			free_start: `Budget is zero, timing is wrong, or trust is not there yet → the Free package runs today, no invoice, no contract: ${SITE}/partner/membership/free/ — six real items their managers can use this month. Cross-sell it explicitly to anyone not ready to buy; a company inside the free layer is next year's partner.`,
		},
		caps: {
			partners_per_year: meta.global_caps.partners_per_year,
			hiring_slots_per_year: meta.global_caps.nebula_slots_per_year,
		},
	};
}
