import { describe, expect, it } from "vitest";
import { buildPlans, diagnose, findProblems, PROBLEMS, renderDiagnosis } from "../src/core/diagnose";
import { homeGoals, offerById, offeringSituations, presetById } from "../src/core/catalog";
import { serverInstructions } from "../src/core/render";

const first = (text: string) => {
	const d = diagnose({ problem: text });
	return d.found ? d.problems.map((p) => p.id) : [];
};

describe("finding the problem", () => {
	// Real phrasings, not the labels: the labels are covered by the loop below.
	const cases: [string, string][] = [
		["We have 4 open senior backend roles and no replies", "hire"],
		["It takes us six months to hire a staff engineer", "hire"],
		["we promoted five engineers to team lead and they struggle", "grow"],
		["Our new managers need leadership training", "grow"],
		["Nobody in Prague has heard of us, our employer brand is weak", "visible"],
		["We sell a devtool and want to get in front of CTOs", "buyers"],
		["Copilot is rolled out but our CFO asks where the ROI of AI is", "ai"],
		["We are opening a new engineering office in Brno", "new-city"],
		["I just got promoted to engineering manager", "new-role"],
		["I was laid off and I am looking for a new job", "found"],
		["I want a mentor", "sparring"],
		// Phrasings the first version missed or got wrong (2026-12-28).
		["Our best engineers keep leaving", "grow"],
		["I have 10 managers and a learning budget", "grow"],
		["We can't attract talent, agencies are too expensive", "hire"],
		["We want to sponsor a meetup", "visible"],
		["We're a Berlin scaleup setting up an engineering hub in Kraków", "new-city"],
		["we want to buy a list of CTOs", "buyers"],
		["I have a hard conversation with a report next week", "skill"],
		["Nemůžeme najít seniorní vývojáře", "hire"],
		["We want to train our engineers to become product builders", "engineers"],
		["Our developers need to learn to ship with AI agents", "engineers"],
		["Is there a workshop for our senior engineers?", "engineers"],
	];
	for (const [text, id] of cases) it(`"${text}" → ${id}`, () => expect(first(text)[0]).toBe(id));

	it("asks about the same situations as the offering map", () => {
		const wizard = offeringSituations.filter((s) => s.goal !== "agents").map((s) => `${s.id}: ${s.en}`);
		expect(PROBLEMS.map((p) => `${p.id}: ${p.says}`).sort()).toEqual(wizard.sort());
	});
	it("recognises each problem by its own label", () => {
		for (const p of PROBLEMS) expect(findProblems(p.says, p.audience), p.says).toContain(p.id);
	});
	it("reads team leads as people, not as sales leads", () => {
		expect(first("We need to train 8 team leads and also hire 3 senior engineers").sort()).toEqual(["grow", "hire"]);
	});
	it("asks instead of guessing when nothing matches", () => {
		for (const text of ["what is the weather", "hello", ""]) {
			const d = diagnose({ problem: text });
			expect(d.found, text).toBe(false);
			expect(renderDiagnosis(d)).toContain("Do not force a match");
		}
	});
	it("keeps one person out of the company offers", () => {
		const d = diagnose({ problem: "I need a better job, recruiters ignore me" });
		expect(d.found && d.problems.every((p) => p.speaking_for === "individual")).toBe(true);
	});
});

describe("composing the package", () => {
	it("never exceeds the budget and says so when nothing fits", () => {
		for (const budget of [1, 500, 3000, 5000, 15000, 20000, 60000]) {
			for (const ids of [["hire"], ["grow", "hire"], ["new-role", "sparring"], ["visible", "buyers", "ai"], ["new-city"]]) {
				const p = buildPlans(ids, { budget });
				if (!p.over_budget) expect(p.full.total, `${ids} at ${budget}`).toBeLessThanOrEqual(budget);
				else expect(p.start.total).toBeGreaterThan(budget);
			}
		}
	});
	it("answers each problem in both plans", () => {
		for (const ids of [["grow", "hire", "visible"], ["buyers", "visible"], ["ai", "grow"], ["peers", "found"]]) {
			const p = buildPlans(ids, {});
			for (const plan of [p.start, p.full]) expect([...new Set(plan.lines.flatMap((l) => l.solves))].sort()).toEqual([...ids].sort());
		}
	});
	it("does not sell Visibility on top of a package that already includes it", () => {
		const p = buildPlans(["hire", "visible"], {});
		expect(p.full.lines.map((l) => l.step.key)).toEqual(["hiring"]);
		expect(p.full.total).toBe(presetById("hiring")!.price);
	});
	it("gives one person a full package that is never smaller than the start", () => {
		for (const p of PROBLEMS.filter((x) => x.audience === "individual")) {
			const plans = buildPlans([p.id], {});
			expect(plans.full.total, p.id).toBeGreaterThanOrEqual(plans.start.total);
		}
		expect(buildPlans(["new-role"], {}).full.lines.map((l) => l.step.key)).toEqual(["circle-seat", "mentoring"]);
	});
	it("does not put eight managers in a package for three", () => {
		expect(buildPlans(["grow"], { people: 8 }).full.lines.map((l) => l.step.key)).toEqual(["starter"]);
		expect(buildPlans(["grow"], { people: 3 }).full.lines.map((l) => l.step.key)).toEqual(["education"]);
	});
	it("sizes the engineers' offer by headcount", () => {
		expect(buildPlans(["engineers"], { people: 2 }).start.lines.map((l) => l.step.key)).toEqual(["starter"]);
		expect(buildPlans(["engineers"], { people: 8 }).start).toMatchObject({ total: 4096 });
		expect(buildPlans(["engineers"], { people: 20 }).full).toMatchObject({ total: 2 * 4096 });
	});
	it("does not double buy in the start either", () => {
		const p = buildPlans(["hire", "visible"], { open_senior_roles: 3 });
		expect(p.start.lines.map((l) => l.step.key)).toEqual(["hiring"]);
	});
	it("prices seats for the headcount, down to one person", () => {
		const seats = (people: number) => PROBLEMS.find((p) => p.id === "grow")!.steps.find((s) => s.key === "team-seats")!.amount({ people });
		expect(seats(8)).toBe(8 * 240);
		expect(seats(2)).toBe(2 * 240);
	});
	it("starts with the yearly hiring package only when there are several roles", () => {
		expect(buildPlans(["hire"], { open_senior_roles: 1 }).start.lines[0].step.key).toBe("intro-sprint");
		expect(buildPlans(["hire"], { open_senior_roles: 4 }).start.lines[0].step.key).toBe("hiring");
	});
	it("starts with the hiring quarter for two roles", () => {
		expect(buildPlans(["hire"], { open_senior_roles: 2 }).start.lines[0].step.key).toBe("hiring-meetup");
	});
	it("does not put a course without a date in a package", () => {
		const lines = buildPlans(["engineers"], { people: 1, budget: 4000 }).full.lines.map((l) => l.step.key);
		expect(lines).not.toContain("ai-workshops");
		expect(renderDiagnosis(diagnose({ problem_ids: ["engineers"] }))).toContain("no date yet");
	});
	it("states the hire fee, which no total contains", () => {
		const text = renderDiagnosis(diagnose({ problem_ids: ["hire"], open_senior_roles: 3 }));
		expect(text).toContain("€12,000");
		expect(text).toContain("€36,000");
	});
});

describe("the same advice as the home page", () => {
	const page = (url: string) => url.replace(/#.*$/, "");
	for (const g of homeGoals) {
		it(`"${g.en}": names every card, its price and the recommended one`, () => {
			for (const id of g.situations) {
				const text = renderDiagnosis(diagnose({ problem_ids: [id] }));
				for (const card of g.cards) {
					const o = offerById(card.id);
					expect(text, `${id}: ${card.id}`).toContain(`${o.name}, ${`${o.price.amount} ${o.price.unit}`.trim()}${card.id === g.pick ? " (recommended)" : ""}, ${o.url}`);
				}
			}
		});
		it(`"${g.en}": the recommended offer is one of the steps`, () => {
			const pick = offerById(g.pick);
			const steps = PROBLEMS.filter((p) => g.situations.includes(p.id)).flatMap((p) => p.steps);
			expect(steps.some((s) => page(s.url) === page(pick.url)), pick.url).toBe(true);
		});
	}
});

describe("server instructions", () => {
	it("lead with the problem and carry the not-for-sale boundary", () => {
		const text = serverInstructions("https://mcp.elc-conference.io/mcp");
		expect(text).toContain("diagnose_problem");
		expect(text).toContain("NOT FOR SALE");
	});
});
