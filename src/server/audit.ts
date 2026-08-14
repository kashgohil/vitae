import type {
	Audit,
	JobProfile,
	ReadyChecklist,
	ResumeDocument,
} from "#/shared";
import {
	buildChecklist,
	requiredFitGaps,
	scoreJobFit,
	slopBlocksExport,
} from "#/shared/fit";
import { lintDocument } from "#/shared/lint";

import { parsePdf } from "./export/parse";
import { renderPdf } from "./export/pdf";

export async function auditDocument(input: {
	document: ResumeDocument;
	jd: string;
	jobProfile?: JobProfile;
	gapsReviewed: boolean;
}): Promise<{ audit: Audit; checklist: ReadyChecklist }> {
	const bytes = await renderPdf(input.document);
	const parse = await parsePdf(bytes);
	const slop = lintDocument(input.document, input.jd);
	const fit = input.jobProfile
		? scoreJobFit(input.document, input.jobProfile)
		: {
				requiredSkills: [],
				preferredSkills: [],
				titleFamily: true,
				seniorityAligned: true,
				certifications: [],
				educationMeetsFilter: null,
				managementSignals: [],
			};
	const audit: Audit = {
		parse,
		fit,
		slop,
		gapsReviewed: input.gapsReviewed,
	};
	const checklist = buildChecklist({
		parseOk: parse.ok,
		slopBlocking: slopBlocksExport(slop.fingerprints.map((item) => item.kind)),
		requiredGaps: requiredFitGaps(fit),
		gapsReviewed: input.gapsReviewed,
		talkingPointsComplete: slop.missingTalkingPoints.length === 0,
	});
	return { audit, checklist };
}
