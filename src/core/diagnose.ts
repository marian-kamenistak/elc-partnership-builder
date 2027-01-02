/**
 * Problem first: a visitor says what hurts, and this returns what to check, the steps that answer
 * it, and one composed package across all their problems (2026-12-28, Marian: "situate it the way
 * it finds the problems, and offers solutions, and builds the full package").
 *
 * The situations of catalog.yaml `offering`, which the offering map shows and the home-page wizard groups
 * into 7 goals (`offering.home`): change both together, test/diagnose.test.ts fails when they differ. Everything is deterministic; the connecting model only
 * talks. Text that matches no problem returns the list, never a guess.
 */
import { SITE } from "../content";
import { conferencePrice, CROWNS_RULE, defaultBasket, eur, hireFee, homeGoals, liveItems, liveMemberOffers, offerById, oneoffById, presetById, resolveBasket } from "./catalog";
import { PROOF, safeguards, TOPICS, type Topic } from "./proof";
import { isSeatPriced, priceSeats, seatSpecFor } from "./seats";

export type Audience = "individual" | "company";
export type Context = { people?: number; open_senior_roles?: number; budget?: number };

export type Step = {
	key: string;
	name: string;
	why: string;
	url: string;
	amount: (c: Context) => number;
	unit: string;
	/** The amount is the entry price. */
	from?: boolean;
	/** Set when the package tools can price and send it. */
	preset?: string;
	oneoff?: string;
	/** False when the visitor's numbers rule the step out. */
	fits?: (c: Context) => boolean;
	/** Other problems this step also answers, by the items inside the package. */
	covers?: string[];
	note?: (c: Context) => string | undefined;
};

type Problem = {
	id: string;
	audience: Audience;
	topic: Topic;
	says: string;
	match: RegExp[];
	/** Question to ask, and what the answer changes. */
	ask: { q: string; then: string }[];
	wrong_tool: string;
	steps: Step[];
	/** The steps add to each other instead of replacing each other, so the full package is all of them. */
	together?: boolean;
	/** Index of the step to start with; the first one unless the facts say otherwise. */
	start?: (c: Context) => number;
};

const presetStep = (id: string, why: string, unit = "for 12 months", extra: Partial<Step> = {}): Step => {
	const p = presetById(id);
	if (!p) throw new Error(`diagnose: unknown preset ${id}`);
	return {
		key: id,
		name: p.name,
		why,
		url: `${SITE}/partner/membership/${id}/`,
		amount: () => p.price,
		unit,
		preset: id,
		...extra,
	};
};
const seatStep = (id: string, why: string, unit: string): Step => {
	const spec = seatSpecFor(id);
	const min = spec?.minimum_seats ?? 1;
	const start = spec?.default_seats ?? min;
	const seats = (c: Context) => Math.max(min, Math.floor(c.people ?? start));
	return presetStep(id, why, unit, {
		amount: (c) => {
			const s = priceSeats(id, seats(c));
			return "error" in s ? presetById(id)!.price : s.total;
		},
		note: (c) => {
			if (c.people === undefined) return start > min ? `price for ${start} people, no minimum; ask how many people` : `price for the minimum of ${min} seats; ask how many people`;
			return c.people < min ? `sold from ${min} seats, so ${min} are priced` : `${seats(c)} seats`;
		},
	});
};
const oneoffStep = (id: string, name: string, why: string, url: string, note?: string, from?: boolean): Step => {
	const o = oneoffById(id);
	if (!o) throw new Error(`diagnose: unknown one-off ${id}`);
	return { key: id, name, why, url: `${SITE}${url}`, amount: () => o.price, unit: "once", oneoff: id, from, note: note ? () => note : undefined };
};
const linkStep = (key: string, name: string, why: string, url: string, amount: number, unit: string, note?: string): Step => ({
	key,
	name,
	why,
	url: url.startsWith("http") ? url : `${SITE}${url}`,
	amount: () => amount,
	unit,
	note: note ? () => note : undefined,
});
/** A step that is one offer of the website: name, price and page come from the same row the website reads. */
const offerStep = (id: string, why: string, extra: Partial<Step> = {}): Step => {
	const o = offerById(id);
	const undated = o.availability === "PreOrder";
	const charged = o.charge && o.charge.currency !== "EUR" ? `charged as ${o.charge.amount.toLocaleString("en-US")} ${o.charge.currency}` : "";
	const facts = [charged, undated ? "the next run has no date yet, so ask to be told first" : ""].filter(Boolean).join("; ");
	return {
		key: id,
		name: o.name,
		why,
		url: o.url,
		// The page rounds up to 10 euros, so the total uses the same figure.
		amount: () => Number(o.price.amount.replace(/[^\d.]/g, "")),
		unit: o.pays_eur === 0 ? "free" : o.price.unit.replace(/\s*\([^)]*\)/, ""),
		from: o.price.amount.startsWith("from "),
		// Nobody can book an undated run, so it is named as an option and stays out of the package.
		fits: undated ? () => false : undefined,
		note: facts ? () => facts : undefined,
		...extra,
	};
};
const memberPrice = (id: string): number => {
	const o = liveMemberOffers().find((m) => m.id === id);
	if (!o) throw new Error(`diagnose: unknown member offer ${id}`);
	return o.price;
};
// In the catalog as an Education add-on; also sold on its own on /for-companies/#engineers.
const INHOUSE_WORKSHOP = liveItems.find((i) => i.id === "edu-inhouse-workshop")!.tiers.education.price;
const coachYear = liveMemberOffers().find((m) => m.id === "ai-coach")!.price_12_months!;
// Sparring is sold inside the mentoring offer (merged 2026-12-31), so its price is in that offer's text.
const SPARRING_MONTH = /€[\d,]+(?= a month)/.exec(offerById("mentoring-quarter").text.leader)![0];
const mentoring = (why: string) => linkStep("mentoring", "1:1 mentoring", why, "/mentor/", offerById("mentoring-session").pays_eur, "a session", `${offerById("mentoring-quarter").price.amount} for 6 sessions in a quarter; a sparring partner on call is 2 sessions a month, ${SPARRING_MONTH} a month`);

export const PROBLEMS: Problem[] = [
	// ── a company ───────────────────────────────────────────────────────────────────────────────
	{
		id: "grow",
		audience: "company",
		topic: "growing_managers",
		says: "Our managers need to grow.",
		match: [/\b(our|my|new|first-time|junior|engineering) (engineering )?(managers?|team leads?|leads|leaders)\b/, /\b(leadership|management) (skills?|development|training|programme?)\b/, /\b(train|upskill|develop|coach|mentor)(ing)? (our|my|the|new|\d+) /, /\b\d+ (new )?(engineering )?(managers|team leads|leads)\b/, /\b(attrition|retention|turnover)\b|\bkeep leaving\b|\b(people|engineers|leaders) (are leaving|leave|quit)\b/, /\bpromoted\b.*\b(manager|lead)/, /\bl&d\b|learning budget/, /manaže(ř|r)i|rozvoj/],
		ask: [
			{ q: "Are people leaving, and what reason do they give?", then: "Their manager, or no way to grow: this is the right problem. Pay: ELC cannot fix that." },
			{ q: "How many managers, and how many of them are new in the role?", then: "New managers gain most from the accelerator, a peer group in the same role. For the whole bench, prepaid meetup seats cost least per person. Three leaders: a quarter of mentoring, or the Education partnership for the year." },
			{ q: "Can each of them give two hours a week for 12 weeks?", then: "If not, the accelerator will not work now. Start with the free membership or Priority Membership." },
			{ q: "Is the gap one skill, or having nobody to compare notes with?", then: `One skill: a Leadership Academy workshop, ${SITE}/academy/. Nobody to compare notes with: meetup seats or the accelerator. Small daily questions: Marian AI Coach, a separate service at ${eur(coachYear)} a person for 12 months.` },
		],
		wrong_tool: "The managers work far from Prague, Brno, Bratislava and Kraków and cannot travel: most of the value is in the room.",
		steps: [
			presetStep("free", "Your managers use the meetups, newsletter, Slack and talks this month, with no invoice.", "free"),
			seatStep("team-seats", "Each person you name has a prepaid seat at the monthly meetups in their city, where approval is hard to get. One payment for the yearly budget.", "for 12 months"),
			seatStep("starter", "Each manager works through real cases with up to 12 peers in the same role.", "for one run"),
			offerStep("mentoring-team", "Three leaders share six sessions with Marian, one goal for the quarter.", { fits: (c) => (c.people ?? 3) <= 3 }),
			presetStep("education", "Three leaders get a mentor, Academy seats and accelerator seats for a year.", "for 12 months", { fits: (c) => (c.people ?? 3) <= 3 }),
		],
		start: (c) => (c.people === undefined ? 0 : c.people >= 5 ? 1 : c.people >= 3 ? 2 : 0),
	},
	{
		id: "engineers",
		audience: "company",
		topic: "growing_managers",
		says: "Our engineers need to become product builders.",
		match: [/\b(product|ai) builders?\b/, /\b(engineers|developers)\b.{0,40}\b(ship|build|work)(ing)? .{0,12}\b(ai|agents?)\b/, /\b(train|upskill|grow|develop|teach|reskill)(ing)?\b.{0,30}\b(engineers|developers|programmers)\b/, /\b(engineers|developers)\b.{0,30}\b(need|have|want|should|must) to (grow|learn|become|own|think)\b/, /\b(workshops?|training|courses?)\b.{0,20}\bfor (our |my |the |\d+ )?(senior |staff )?(engineers|developers)\b/, /(rozvíjet|školení|vyškolit|workshop).{0,30}(inženýr|vývojář)/],
		ask: [
			{ q: "Do these engineers manage people?", then: "No: 12 Angry Builders is for them. Yes: that is the managers' problem, use the accelerator for managers." },
			{ q: "What should they do in six months that they do not do today?", then: "Ship real work with AI: the AI workshops. Own the product decision: the masterclass Ship Outcomes, Not Features at the Academy. Compare notes with builders outside your company: 12 Angry Builders." },
			{ q: "One or two people, or a whole team?", then: "One or two: seats. From about five: the in-house workshop costs less per person." },
			{ q: "Do they follow a discussion in Czech?", then: "12 Angry Builders and the AI workshops run in Czech. If not, start with an in-house workshop and agree the language on a call." },
		],
		wrong_tool: "Your engineers have the skills and the process stops them from using them: that is AI adoption or a management problem, a course does not fix it.",
		steps: [
			seatStep("starter", "Each engineer gets a place in 12 Angry Builders, the accelerator for product builders who ship with AI and do not manage a team.", "for one run"),
			offerStep("ai-workshops", "Six live workshops for senior and staff engineers on their own work."),
			{
				...linkStep("inhouse-workshop", "In-house workshop", "Two days at your office for up to 12 people, your team only.", "/for-companies/in-house-leadership-workshop/", INHOUSE_WORKSHOP, "for 2 days"),
				amount: (c) => INHOUSE_WORKSHOP * Math.ceil((c.people ?? 1) / 12),
				note: (c) => `${(c.people ?? 1) > 12 ? `${Math.ceil(c.people! / 12)} groups of up to 12; ` : ""}rated below 9 of 10, you do not pay`,
			},
		],
		start: (c) => ((c.people ?? 1) >= 5 ? 2 : 0),
	},
	{
		id: "hire",
		audience: "company",
		topic: "hiring",
		says: "We need to hire top talent.",
		match: [/\bhir(e|es|ing)\b/, /\b(open|senior|unfilled)\b.{0,30}\b(roles?|positions?|vacanc)/, /\bvacanc(y|ies)\b/, /\bcandidates?\b/, /\brecruit(ing|ment|er|ers)?\b/, /\btalent (acquisition|pipeline|pool)\b|\battract\b.{0,20}\btalent\b/, /\b(recruitment |hiring )?agenc(y|ies)\b/, /\b(find|attract|fill)\b.*\b(engineers?|developers?|roles?|cto|vp|manager)\b/, /nábor|najmout|kandidát|seniorní/],
		ask: [
			{ q: "How many senior roles in the next 12 months?", then: "One: Coffee Direct, where you pay only when someone starts. Two, or roles to fill this quarter: the hiring quarter with a meetup. Three or more: Full-year Talent reach, because people see you all year." },
			{ q: "Where do you lose people: they do not reply, or they drop out after the first talk?", then: "No reply means they do not know you, so solve visibility too. Drop-out after the first talk points to the process or the pay, and ELC cannot fix that." },
			{ q: "Are the roles in Central Europe, or open to people who live there?", then: "If not, ELC is the wrong tool. Say so." },
		],
		wrong_tool: "The roles are junior, or closed to people who live in Central Europe.",
		steps: [
			presetStep("intro-sprint", "Marian introduces people for one role, after each of them says yes.", "upfront", { url: `${SITE}/hire-engineers-czech-republic/` }),
			presetStep("hiring-meetup", "A meetup at your office and introductions to senior people for your open roles.", "a quarter", { url: offerById("hiring-quarter").url, covers: ["visible"] }),
			presetStep("hiring", "A meetup with your speaker, introductions through the year and a newsletter for your roles.", "for 12 months", { covers: ["visible"] }),
		],
		start: (c) => Math.min(c.open_senior_roles || 1, 3) - 1,
	},
	{
		id: "visible",
		audience: "company",
		topic: "visibility",
		says: "Engineers do not know us as an employer.",
		match: [/\bemployer brand(ing)?\b/, /\b(nobody|no one|few|engineers?|developers?|people) .{0,20}\b(know|knows|heard|hear)\b/, /\b(unknown|invisible|visibility|awareness)\b/, /\b(get|put|bring)\b.*\bon (a |the )?stage\b/, /\bspeakers?\b/, /\b(host|sponsor)(ing)?\b.{0,20}\b(meetups?|events?|community|conference)\b/, /neznají|zaměstnavatel/],
		ask: [
			{ q: "Do you have an engineer with a real story who would go on stage?", then: "Yes: start with the Speaker programme. No: host a meetup and let people see your office and team first." },
			{ q: "Does your office hold about 100 people?", then: "If not, ELC can rent a venue for a fee on top." },
			{ q: "Are you hiring at the same time?", then: "Then solve both: Full-year Talent reach includes a meetup with your speaker." },
		],
		wrong_tool: "You want to show a product demo or a sales pitch on stage. That is not for sale.",
		steps: [
			oneoffStep("speaker-development", "Speaker programme", "One of your engineers tells a real story on a meetup stage.", "/reach/speaker-program/", "coaching and extra reach are options on top", true),
			oneoffStep("meetup-hosted", "Meetup at your office", "Engineering leaders spend an evening in your office with your team.", "/reach/meetup/", "you host and pay the food and drinks"),
			presetStep("visibility", "Two meetups with your speakers and conference tickets, so people meet you more than once."),
		],
	},
	{
		id: "buyers",
		audience: "company",
		topic: "reaching_buyers",
		says: "Our product needs to reach decision-makers.",
		match: [/\b(our|my|the) (product|tool|platform|saas|startup|solution|devtool)\b/, /\bdecision[- ]?makers?\b/, /\b(buyers?|sales|(sales|new|more|qualified) leads|sales pipeline|customers?|sell(ing)?|prospects?)\b/, /\b(list|contacts?|emails?) of\b.{0,20}\b(ctos?|vps?|leaders|members)\b/, /\b(reach|meet|talk to|in front of)\b.*\b(ctos?|vps?|heads? of|engineering leaders)\b/, /\bpromot(e|ing) (our|an?|the)\b/, /produkt|zákazní/],
		ask: [
			{ q: "Who signs the purchase: a CTO, VP or Head of Engineering, or someone outside engineering?", then: "Outside engineering: this is the wrong room." },
			{ q: "Do you need people to know the name, or a real conversation with a few of them?", then: "The name: the newsletter. A conversation: the dinner." },
			{ q: "Is this one launch or a plan for the year?", then: "One launch: single items. A year: the Product package holds the dinner, a meetup and speaker slots." },
		],
		wrong_tool: "You want member contact data, a stage pitch or bought introductions. None of them is for sale.",
		steps: [
			oneoffStep("dinner", "Decision-maker dinner", "Ten decision-makers from a category you define, at one table.", "/reach/#dinner"),
			oneoffStep("newsletter-dedicated", "Dedicated newsletter", "One email to the whole list, only your message.", "/reach/#newsletter-dedicated"),
			presetStep("product", "A dinner, a meetup and speaker slots across one year.", "for 12 months", { covers: ["visible"] }),
		],
	},
	{
		id: "ai",
		audience: "company",
		topic: "ai_adoption",
		says: "AI adoption is stuck in our teams.",
		match: [/\bai (adoption|transformation|strategy|rollout|tools?|agents?|pilots?|enablement)\b/, /\b(copilot|cursor|claude code|chatgpt|agents?)\b/, /\badopt(ing|ion)?\b.*\bai\b/, /\b(use|using|prove|roi)\b.*\bai\b|\bai\b.*\b(roi|stuck|slow|value|prove)\b/, /zavádění ai|adopce ai/],
		ask: [
			{ q: "Can you show one AI workflow in production and the number it moved?", then: "Not sure: the free 5 Levels say where you are. No: the AI adoption check. Yes: the engagement can start from there." },
			{ q: "Who owns AI in engineering by name?", then: "Nobody: the first engagement step names an owner and sets a quarterly review." },
			{ q: "Do your managers use AI for their own work?", then: "No: AI Managers first, because teams copy what their manager does." },
			{ q: "What does the CFO ask about AI?", then: "That question becomes the KPI you agree at the start." },
		],
		wrong_tool: "Your teams already ship with AI and you can show the number it moved.",
		steps: [
			offerStep("ai-levels", "Read the five levels and find yours, with the next move for each."),
			offerStep("ai-check", "One day on site and a written readout of your level and the next move.", { note: () => "credited in full against an engagement signed within 90 days" }),
			offerStep("ai-managers", "Six hands-on sessions where executives and managers automate their own work."),
			offerStep("ai-adoption", "An engineer works on site with your teams, one level at a time, with a KPI for each month.", { note: () => "published price for Level 3 to 4; lower levels are priced on a call" }),
		],
	},
	{
		id: "new-city",
		audience: "company",
		topic: "new_city",
		says: "We are opening in a new city.",
		match: [/\b(new|open(ing)?|build(ing)?|launch(ing)?|set(ting)? up)\b.{0,25}\b(site|office|hub|city|location|branch|community)\b/, /\b(expand(ing)?|expansion|enter(ing)?)\b.{0,30}\b(cee|central europe|poland|slovakia|czechia|market|krak[oó]w|brno|bratislava)\b/, /pobočk/],
		ask: [
			{ q: "Which city, and when does the first person start?", then: "ELC plans each meetup two months ahead." },
			{ q: "Do you want your own community there, or people for a few roles?", then: "A few roles: that is a hiring problem, start with Coffee Direct." },
			{ q: "Who runs the community after ELC leaves?", then: "Nobody yet: Launch + Run gives you a year to find that person." },
		],
		wrong_tool: "The city is outside Central and Eastern Europe.",
		steps: [
			presetStep("launch-audit", "You learn if the city is ready and get a 90-day plan.", "once", { url: `${SITE}/for-companies/community-launch/` }),
			presetStep("community-launch", "The audit plus three meetups with ELC members in the room, then a hand-over.", "once", { url: `${SITE}/for-companies/community-launch/`, covers: ["visible"] }),
			presetStep("launch-run", "Six meetups in one year, a quarterly report and the city kept for you.", "for 12 months", { url: `${SITE}/for-companies/community-launch/`, covers: ["visible"] }),
		],
	},
	{
		id: "conference",
		audience: "company",
		topic: "visibility",
		says: "We want to be at ELC Conference.",
		match: [/\bconference\b/, /\b(pioneer|navigator|luminary)\b/, /konferenc/],
		ask: [
			{ q: "What should the day bring you: hires, buyers, or a day of learning for your team?", then: "Hires: Navigator. To be the company of the day: Luminary. Learning: team passes." },
			{ q: "Do you have a speaker with a real story?", then: "Apply through the call for speakers, it is free. The stage cannot be bought; preparation with a coach can." },
		],
		wrong_tool: "You want to buy a talk on the main stage. It is not for sale.",
		steps: [
			linkStep("conference-pass", "Conference pass", "One day for your team, 15% off from 4 passes in one order, 25% off from 10.", "https://www.elc-conference.io/passes", memberPrice("conference-pass"), "a pass"),
			linkStep("conf-pioneer", "Pioneer partner", "Tickets, a newsletter spotlight and your logo.", "https://www.elc-conference.io/partner/", conferencePrice("conf-pioneer"), "for one conference"),
			linkStep("conf-navigator", "Navigator partner", "The conference partnership for hiring.", "https://www.elc-conference.io/partner/", conferencePrice("conf-navigator"), "for one conference"),
			linkStep("conf-luminary", "Luminary partner", "The partner of the day.", "https://www.elc-conference.io/partner/", conferencePrice("conf-luminary"), "for one conference"),
		],
	},
	// ── one person ──────────────────────────────────────────────────────────────────────────────
	{
		id: "peers",
		audience: "individual",
		topic: "individual",
		says: "I want to learn from people who solved this before.",
		match: [/\b(peers?|network(ing)?|community|meet (other|people)|like-minded)\b/, /\b(learn|advice|hear) from\b/, /\b(alone|lonely|isolated|nobody to talk to)\b/, /komunit|poznat/],
		ask: [
			{ q: "Can you get to Prague, Brno, Bratislava or Kraków in the evening?", then: "Yes: the meetups are the core. No: the newsletter, Slack and recorded talks still work." },
			{ q: "Have you missed a meetup because it was full?", then: "Then a prepaid seat with Priority Membership is worth it. If not, stay free." },
		],
		wrong_tool: "You need an answer to one private case this week: that is mentoring.",
		steps: [
			linkStep("join-free", "Free membership", "Meetups, the Leaders' Brief, Slack and talks.", "/join/", 0, "free"),
			linkStep("member-plus", "Priority Membership", "Our meetups are free and full. With Priority Membership you have a priority seat and you hear about each meetup in the first wave, before registration opens to the public. Plus the knowledge base, newsletters, events and Slack and MS Teams channels per role.", "/members/#plus", memberPrice("member-plus"), "a month", "cancel any month; a company prepays 12 months"),
		],
	},
	{
		id: "new-role",
		audience: "individual",
		topic: "individual",
		says: "I am new in the role and need people at my level.",
		match: [/\b(new|first[- ]time|just (became|got promoted|promoted|started)|recently promoted)\b.*\b(role|manager|lead|director|vp|cto|head)\b/, /\bfirst 90 days\b/, /\bimposter\b/, /nov(ý|á) (v roli|manažer)/],
		ask: [
			{ q: "What is harder now: one concrete case, or the role as a whole?", then: "One case: a mentoring session. The role as a whole: the accelerator, a peer group in your role." },
			{ q: "Can you give two hours a week for 12 weeks?", then: "If not, choose mentoring." },
		],
		wrong_tool: "You want a certificate: neither option gives one.",
		together: true,
		steps: [
			linkStep("circle-seat", "ELC Accelerator", "Up to 12 people in your role, 12 weekly sessions of two hours.", "/peer-groups/", memberPrice("circle-seat"), "a run"),
			mentoring("A mentor who has done your job before, for the cases you cannot bring to a group."),
		],
	},
	{
		id: "skill",
		audience: "individual",
		topic: "individual",
		says: "I need one skill, soon.",
		match: [/\b(learn|improve|get better at|skill|course|training|workshop|masterclass)\b/, /\b(feedback|delegat\w+|(difficult|hard|tough) conversations?|public speaking|negotiat\w+)\b/, /dovednost|kurz/],
		ask: [
			{ q: "Which skill, and when do you need it?", then: "This week: the free AI Toolkit or one mentoring session. Next month: a Leadership Academy workshop." },
			{ q: "Who pays, you or your company?", then: "Your company: the course page has what your manager needs to approve it." },
		],
		wrong_tool: "The skill is a programming language or a cloud certificate: ELC teaches leadership and AI in engineering.",
		together: true,
		steps: [
			linkStep("toolkit", "AI Toolkit", "Free tools and benchmarks you can use today.", "/toolkit/", 0, "free"),
			offerStep("course", "One leadership skill in one or two days."),
		],
	},
	{
		id: "sparring",
		audience: "individual",
		topic: "individual",
		says: "I want one senior person on my side.",
		match: [/\b(mentor|mentoring|coach|coaching|sparring|sounding board|advisor)\b/, /\b(become|promotion|get promoted|career|next step)\b/, /\b(someone|one|an?) (senior|experienced) (person|leader|mentor|manager)\b|\bsomeone (senior|experienced)\b/, /mentor|kouč/],
		ask: [
			{ q: "Are your questions daily and small, or few and hard?", then: "Daily and small: the AI Coach. Few and hard: a mentor. Many people use both." },
			{ q: "Is there a decision in the next two weeks?", then: "Then book one mentoring session first." },
		],
		wrong_tool: "You need therapy or legal advice: go to a professional in that field.",
		together: true,
		steps: [
			linkStep("ai-coach", "Marian AI Coach", "A coach in Claude, ChatGPT or your browser for the questions between sessions.", "https://www.marian.coach/ai-coach/", memberPrice("ai-coach"), "a month", "a separate service, cancel any month; a company prepays 12 months"),
			mentoring("Sessions with Marian or a mentor from the community."),
		],
	},
	{
		id: "found",
		audience: "individual",
		topic: "individual",
		says: "Recruiters do not find me.",
		match: [/\b(find|looking for|need|want|get|change) (a |my )?(new |better |next )?(job|role|position)\b/, /\brecruiters?\b/, /\b(laid off|job search|job hunt|cv|resume|linkedin profile|my profile)\b/, /hledám práci|práci/],
		ask: [
			{ q: "Do recruiters not write, or do interviews not lead to an offer?", then: "They do not write: check the profile first. Interviews fail: the accelerator or a mentor helps more." },
			{ q: "When do you need the new role?", then: "Within weeks: start with the report today and the fixes this week." },
		],
		wrong_tool: "You want a guaranteed job: nobody here can give you that.",
		together: true,
		steps: [
			linkStep("profile-strength", "Profile Strength", "How recruiters and AI screening read your profile, with a fix list.", "/engineering-profile-strength/", offerById("profile-strength").pays_eur, "a report"),
			linkStep("candidates", "12 Angry Talents", "The accelerator for people who want a better role.", "/peer-groups/market-value/", memberPrice("circle-seat"), "a run"),
		],
	},
	{
		id: "conference-you",
		audience: "individual",
		topic: "individual",
		says: "I want to be at ELC Conference.",
		match: [/\bconference\b/, /konferenc/],
		ask: [{ q: "Do you want to listen or to speak?", then: "Listen: the pass. Speak or mentor: apply through https://www.elc-conference.io/cfp/, it is free." }],
		wrong_tool: "You want a developer conference on tools: this one is about leading engineering teams.",
		steps: [linkStep("conference-pass", "Conference pass", "One day in Prague. The ticket money comes back if you rate the day below 4 out of 5.", "https://www.elc-conference.io/passes", memberPrice("conference-pass"), "a pass")],
	},
];

export const PROBLEM_IDS = PROBLEMS.map((p) => p.id);
export const problemById = (id: string): Problem | undefined => PROBLEMS.find((p) => p.id === id);

// ── finding the problem ─────────────────────────────────────────────────────────────────────────

/** "We" and "our" speak for a company. "I" alone is one person. Undefined when the text says neither. */
export function audienceOf(text: string): Audience | undefined {
	const t = text.toLowerCase();
	if (/\b(we|we're|our|us|my (company|boss|team|teams|managers|engineers|leads)|\d+ (managers|team leads|leads|engineers))\b|\b(firma|firmu|naši|naše|náš|nás|máme)\b/.test(t)) return "company";
	if (/\b(i|i'm|me|my|myself)\b|\b(jsem|mě|můj|chci)\b/.test(t)) return "individual";
	return undefined;
}

/** Up to three problems, strongest first. Empty when nothing matches: the caller asks, it does not guess. */
export function findProblems(text: string, audience?: Audience): string[] {
	const t = text.toLowerCase();
	return PROBLEMS.filter((p) => !audience || p.audience === audience)
		.map((p) => ({ id: p.id, score: p.match.filter((m) => m.test(t)).length }))
		.filter((x) => x.score > 0)
		.sort((a, b) => b.score - a.score)
		.slice(0, 3)
		.map((x) => x.id);
}

// ── composing the package ───────────────────────────────────────────────────────────────────────

export type PlanLine = { step: Step; solves: string[]; amount: number };
export type Plan = { lines: PlanLine[]; total: number };

/** `picks[i]` is the step index for problem i, -1 when another pick covers it, or one past the
 *  last step for all the steps of a `together` problem. */
function compose(problems: Problem[], picks: number[], c: Context): Plan | null {
	const lines = new Map<string, PlanLine>();
	problems.forEach((p, i) => {
		if (picks[i] < 0) return;
		for (const step of picks[i] === p.steps.length ? p.steps : [p.steps[picks[i]]]) {
			const seen = lines.get(step.key);
			if (seen) seen.solves.push(p.id);
			else lines.set(step.key, { step, solves: [p.id], amount: step.amount(c) });
		}
	});
	for (let i = 0; i < problems.length; i++) {
		if (picks[i] >= 0) continue;
		const cover = [...lines.values()].find((l) => l.step.covers?.includes(problems[i].id));
		if (!cover) return null;
		cover.solves.push(problems[i].id);
	}
	const all = [...lines.values()];
	return { lines: all, total: all.reduce((s, l) => s + l.amount, 0) };
}

const depths = (p: Problem): number => p.steps.length + (p.together ? 1 : 0);

function allPicks(problems: Problem[]): number[][] {
	return problems.reduce<number[][]>((acc, p) => acc.flatMap((a) => [-1, ...Array(depths(p)).keys()].map((k) => [...a, k])), [[]]);
}

export function buildPlans(ids: string[], c: Context): { start: Plan; full: Plan; over_budget: boolean } {
	const problems = ids.map((id) => problemById(id)!);
	const first = problems.map((p) => p.steps[p.start?.(c) ?? 0]);
	// A first step that already answers another problem makes that problem's own first step a double buy.
	const start = compose(problems, problems.map((p, i) => (first.some((s, j) => j !== i && s.covers?.includes(p.id)) ? -1 : (p.start?.(c) ?? 0))), c)!;
	// Deepest answer to each problem that still fits the budget. A problem covered by another
	// problem's package counts as fully answered, so nothing is bought twice; cheaper wins a tie.
	let best: { plan: Plan; depth: number } | null = null;
	for (const picks of allPicks(problems)) {
		if (picks.some((k, i) => problems[i].steps[k]?.fits?.(c) === false)) continue;
		const plan = compose(problems, picks, c);
		if (!plan || (c.budget !== undefined && plan.total > c.budget)) continue;
		const depth = picks.reduce((s, k, i) => s + (k < 0 ? 1 : (k + 1) / depths(problems[i])), 0);
		if (!best || depth > best.depth + 1e-9 || (Math.abs(depth - best.depth) < 1e-9 && plan.total < best.plan.total)) best = { plan, depth };
	}
	if (best) return { start: c.budget !== undefined && start.total > c.budget ? best.plan : start, full: best.plan, over_budget: false };
	return { start, full: start, over_budget: true };
}

// ── the answer ──────────────────────────────────────────────────────────────────────────────────

export type DiagnoseInput = { problem?: string; problem_ids?: string[]; speaking_for?: Audience } & Context;

export function diagnose(input: DiagnoseInput) {
	const { people, open_senior_roles, budget } = input;
	const c: Context = { people, open_senior_roles, budget };
	const known = [...new Set(input.problem_ids ?? [])].filter((id) => problemById(id));
	const unknown = (input.problem_ids ?? []).filter((id) => !problemById(id));
	const audience = input.speaking_for ?? (known.length ? problemById(known[0])!.audience : input.problem ? audienceOf(input.problem) : undefined);
	const ids = known.length ? known.slice(0, 3) : input.problem ? findProblems(input.problem, audience) : [];
	if (!ids.length) {
		return {
			found: false as const,
			unknown_problem_ids: unknown,
			choose_from: PROBLEMS.filter((p) => !audience || p.audience === audience).map((p) => ({ id: p.id, speaking_for: p.audience, says: p.says })),
		};
	}
	const problems = ids.map((id) => problemById(id)!);
	const plans = buildPlans(ids, c);
	const topics = [...new Set(problems.map((p) => p.topic))];
	return {
		found: true as const,
		unknown_problem_ids: unknown,
		context: c,
		problems: problems.map((p) => ({ id: p.id, speaking_for: p.audience, says: p.says, ask: p.ask, wrong_tool: p.wrong_tool, steps: p.steps.map((s) => describe(s, c)) })),
		website_choice: websiteChoice(ids),
		start: planView(plans.start, c),
		full: planView(plans.full, c),
		over_budget: plans.over_budget,
		hire_fee: problems.some((p) => p.id === "hire") ? { per_hire: hireFee(), if_all_roles_fill: open_senior_roles ? hireFee() * open_senior_roles : undefined } : undefined,
		proof: topics.flatMap((t) => PROOF.filter((x) => x.topics.includes(t) && x.topics !== TOPICS).sort((a, b) => a.topics.length - b.topics.length).slice(0, 2)).filter((x, i, a) => a.indexOf(x) === i).map(({ claim, check_at }) => ({ claim, check_at })),
		safeguards: [...new Set(topics.flatMap((t) => safeguards(t).map((s) => s.line)))],
	};
}

function describe(s: Step, c: Context) {
	const amount = s.amount(c);
	const price = s.unit === "free" ? "€0" : `${s.from ? "from " : ""}${eur(amount)} ${s.unit}`;
	return { key: s.key, name: s.name, why: s.why, price, note: s.note?.(c), url: s.url, preset_id: s.preset, oneoff_id: s.oneoff };
}

/** The home page's own answer for these problems: free first, one recommended. Read from the catalog, so the
 *  advice here and the cards on the website cannot drift apart. */
function websiteChoice(ids: string[]) {
	const show = (id: string, title?: string) => {
		const o = offerById(id);
		return { id, title: title ?? o.title, name: o.name, price: `${o.price.amount} ${o.price.unit}`.trim(), url: o.url };
	};
	return homeGoals
		.filter((g) => g.situations.some((s) => ids.includes(s)))
		.map((g) => ({ goal: g.en, recommended: g.pick, cards: g.cards.map((c) => show(c.id, c.title)) }));
}

function planView(p: Plan, c: Context) {
	return {
		total: p.total,
		total_display: eur(p.total),
		lines: p.lines.map((l) => ({
			...describe(l.step, c),
			amount: l.amount,
			solves: l.solves,
			items: l.step.preset && l.amount > 0 ? resolveBasket(l.step.preset, defaultBasket(l.step.preset)).standard.map((i) => i.name) : [],
			item_ids: l.step.preset ? defaultBasket(l.step.preset) : [],
		})),
	};
}

// ── rendering ───────────────────────────────────────────────────────────────────────────────────

type Found = Extract<ReturnType<typeof diagnose>, { found: true }>;

const planLines = (p: Found["start"], names: Record<string, string>, shownBelow: string[] = []): string =>
	p.lines
		.map((l) => `- ${l.name}: ${l.price}${l.note ? ` (${l.note})` : ""}. Solves: ${l.solves.map((id) => names[id]).join(" + ")}${l.items.length && !shownBelow.includes(l.key) ? `\n  Inside: ${l.items.join("; ")}` : ""}`)
		.join("\n");

export function renderDiagnosis(d: ReturnType<typeof diagnose>): string {
	const bad = d.unknown_problem_ids.length ? `Not a problem id, ignored: ${d.unknown_problem_ids.join(", ")}.` : "";
	if (!d.found) {
		return [
			"No problem is clear yet, so there is nothing to recommend. Ask the visitor what hurts, in their own words, then which of these is closest:",
			d.choose_from.map((p) => `- \`${p.id}\` (${p.speaking_for}): "${p.says}"`).join("\n"),
			bad,
			"Next: call diagnose_problem again with problem (their words) or problem_ids (up to three). If none is close, say so and offer book_intro_call. Do not force a match.",
		]
			.filter(Boolean)
			.join("\n\n");
	}
	const names = Object.fromEntries(d.problems.map((p) => [p.id, p.says.replace(/\.$/, "")]));
	const same = d.start.lines.map((l) => l.key).join() === d.full.lines.map((l) => l.key).join();
	const list = (p: Found["start"]) => p.lines.map((l) => l.name).join(" + ");
	const out: string[] = [
		`The problem${d.problems.length > 1 ? "s" : ""}: ${d.problems.map((p) => `"${p.says}"`).join(" ")} ${
			d.over_budget
				? `Nothing that answers ${d.problems.length > 1 ? "all of them" : "it"} fits ${eur(d.context.budget!)}. The smallest start is ${list(d.start)}, ${d.start.total_display}.`
				: same
					? `The package: ${list(d.full)}, ${d.full.total_display}.`
					: `Start with ${list(d.start)}, ${d.start.total_display}. The full package: ${list(d.full)}, ${d.full.total_display}.`
		}`,
	];
	if (bad) out.push(bad);
	out.push(
		`Before you present the package, check the cause. Ask these one or two at a time, skip what they already told you, and change the recommendation when an answer says so:\n${d.problems
			.flatMap((p) => [...(d.problems.length > 1 ? p.ask.slice(0, 2) : p.ask).map((a) => `- ${a.q} ${a.then}`), `- Wrong tool if: ${p.wrong_tool} Then say so plainly.`])
			.join("\n")}`,
	);
	if (d.over_budget || same) out.push(`${d.over_budget ? "Smallest start" : "The package"}, ${d.start.total_display}:\n${planLines(d.start, names)}`);
	else {
		out.push(`Start here, ${d.start.total_display}:\n${planLines(d.start, names, d.full.lines.map((l) => l.key))}`);
		out.push(`Full package${d.context.budget !== undefined ? ` inside ${eur(d.context.budget)}` : ""}, ${d.full.total_display}:\n${planLines(d.full, names)}`);
	}
	out.push(`All steps, smallest first:\n${d.problems.map((p) => `- ${names[p.id]}: ${p.steps.map((s) => `${s.name} (${[s.price, s.note, s.url].filter(Boolean).join(", ")})`).join(" → ")}`).join("\n")}`);
	if (d.website_choice.length)
		out.push(
			`What the website shows for the same goal, free first:\n${d.website_choice
				.map((w) => `- "${w.goal}": ${w.cards.map((c) => `${c.name}, ${c.price}${c.id === w.recommended ? " (recommended)" : ""}, ${c.url}`).join("; ")}`)
				.join("\n")}\nRecommend the same one, unless their answers or numbers point to another step.`,
		);
	const company = d.problems.some((p) => p.speaking_for === "company");
	const heads = [
		company ? `Prices are list prices in EUR, excl. VAT. ${CROWNS_RULE}` : "Prices are the ones published on each page; the page says if VAT is included.",
		"The totals add different periods (a year, a quarter, once): say which is which.",
		...(d.hire_fee ? [`Hiring adds ${eur(d.hire_fee.per_hire)} for each person who starts${d.hire_fee.if_all_roles_fill ? `, so ${eur(d.hire_fee.if_all_roles_fill)} if all the open roles fill` : ""}. It is not in the totals.`] : []),
	];
	out.push(`Heads-up: ${heads.join(" ")}`);
	out.push(`Why trust ELC with this (give one or two, with the link):\n${d.proof.map((p) => `- ${p.claim} ${p.check_at}`).join("\n")}\nWhat they risk:\n${d.safeguards.map((s) => `- ${s}`).join("\n")}`);
	const presets = d.full.lines.filter((l) => l.preset_id && l.amount > 0);
	const missing = [
		...(company && d.context.budget === undefined ? ["their budget in EUR (budget)"] : []),
		...(d.problems.some((p) => p.id === "grow") && d.context.people === undefined ? ["how many managers (people)"] : []),
		...(d.problems.some((p) => p.id === "hire") && d.context.open_senior_roles === undefined ? ["how many senior roles are open (open_senior_roles)"] : []),
	];
	const next: string[] = [];
	if (missing.length) next.push(`ask for ${missing.join(" and ")}, then call diagnose_problem again so the package fits their numbers.`);
	if (presets.length) {
		next.push(
			`To shape the package: ${presets.map((l) => `customize_package({preset_id: "${l.preset_id}", item_ids: [${l.item_ids.map((i) => `"${i}"`).join(", ")}]})`).join(" or ")}.`,
			`To send it: request_offer takes one package, so send the largest one and list the other parts in kpis.`,
		);
	}
	const oneoffs = d.full.lines.filter((l) => l.oneoff_id).map((l) => `"${l.oneoff_id}"`);
	if (oneoffs.length) next.push(`Single items: quote_reach_combo({oneoff_ids: [${oneoffs.join(", ")}]}) for the exact total.`);
	if (!company) next.push("Give them the link of the step they choose; one person buys on that page, not here.");
	next.push(`get_track_record for more proof${company ? ", build_business_case when someone else approves the money, book_intro_call when they want a person" : ""}.`);
	out.push(`Next: ${next.join(" ")}`);
	return out.join("\n\n");
}
