import { PaperBlocks } from "#/components/resume/paper";
import type { ResumeDocument, TemplateId } from "#/shared";
import { BUNDLED_METRICS } from "#/shared/metrics";
import { PAGE_GEOMETRY, paginate } from "#/shared/paginate";
import { applyTemplate } from "#/shared/templates";

export function TemplateThumb({
	template,
	document,
}: {
	template: TemplateId;
	document: ResumeDocument;
}) {
	const design = applyTemplate(document.design, template);
	const result = paginate({ ...document, design }, design, BUNDLED_METRICS);
	const geom = PAGE_GEOMETRY[design.paperSize];
	const scale = 56 / geom.width;
	const page = result.pages[0];

	return (
		<div
			className="template-thumb"
			style={{ width: 56, height: geom.height * scale }}
			aria-hidden
		>
			<div
				className="paper-sheet template-thumb-sheet"
				style={{
					width: geom.width,
					height: geom.height,
					transform: `scale(${scale})`,
				}}
			>
				{page ? <PaperBlocks blocks={page.blocks} /> : null}
			</div>
		</div>
	);
}
