import { Button } from "#/components/ui/button";
import type { ResumeDesign } from "#/shared";
import {
	docxConsequence,
	docxFallbackFace,
	FACE_LABEL,
	isEditorialFace,
} from "#/shared/faces";

export function DocxExportNote({
	design,
	onChange,
}: {
	design: ResumeDesign;
	onChange?: (next: ResumeDesign) => void;
}) {
	if (!isEditorialFace(design.typography.face)) return null;
	const fallback = docxFallbackFace(design.typography.face);
	const flattened = Boolean(design.typography.docxFallback);
	return (
		<div className="grid gap-2 rounded-[7px] border border-[var(--hairline)] bg-[var(--surface)] p-2">
			<p className="m-0 text-[12px] text-[var(--ink-2)]">
				{docxConsequence(design.typography)}
			</p>
			{fallback && onChange ? (
				<Button
					type="button"
					size="sm"
					variant="secondary"
					onClick={() =>
						onChange({
							...design,
							typography: {
								...design.typography,
								docxFallback: flattened ? undefined : fallback,
							},
						})
					}
				>
					{flattened
						? `Name ${FACE_LABEL[design.typography.face]} in the Word file`
						: `Use ${FACE_LABEL[fallback]} in the Word file only`}
				</Button>
			) : null}
		</div>
	);
}
