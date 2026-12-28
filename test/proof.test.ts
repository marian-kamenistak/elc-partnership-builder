/** The track record must match the ELC Data Points registry. The registry copy lives in elc-web,
 *  a private sibling repo, so the comparison runs on Marian's machine (deploys run there) and
 *  skips in CI. */
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ELC_FACTS } from "../src/content";
import { PROOF, TOPICS, renderTrackRecord, trackRecord } from "../src/core/proof";

const path = fileURLToPath(new URL("../../../web/elc-web/src/data/data-points.generated.json", import.meta.url));

describe("track record", () => {
	it.skipIf(!existsSync(path))("each figure equals its registry row", () => {
		const { streams } = JSON.parse(readFileSync(path, "utf8"));
		const row = (key: string) => {
			const [stream, name] = key.split(".");
			const p = streams[stream]?.data_points[name];
			expect(p, key).toBeDefined();
			return `${p.display ?? ""} ${p.value}`;
		};
		for (const p of PROOF) for (const [key, shown] of Object.entries(p.facts)) expect(row(key), key).toContain(shown);
		expect(row("elc_community.members")).toContain(ELC_FACTS.membersLabel);
		expect(row("elc_community.derived_segments")).toContain(`${ELC_FACTS.segmentManagerPlusPct}% Manager+`);
	});
	it("says each figure in its claim and links a page to check it", () => {
		for (const p of PROOF) {
			for (const shown of Object.values(p.facts)) expect(p.claim).toContain(shown);
			expect(p.check_at).toMatch(/^https:\/\//);
		}
	});
	it("has proof, a safeguard and limits for each topic", () => {
		for (const t of TOPICS) {
			const r = trackRecord(t);
			expect(r.proof.length, t).toBeGreaterThan(1);
			expect(r.safeguards.length, t).toBeGreaterThan(0);
			expect(renderTrackRecord(t)).toContain("Say these limits too");
		}
	});
});
