import { Switch } from "#/components/ui/switch";
import type { ResumeDesign } from "#/shared";
import {
	docxConsequence,
	docxFallbackFace,
	FACE_LABEL,
	isEditorialFace,
} from "#/shared/faces";

/**
 * One line and a switch. This is a setting about a file you have not exported
 * yet, so it does not get a panel of its own next to the export button — the
 * full consequence sits on the control's title for whoever wants it.
 */
export function DocxExportNote({
	design,
	onChange,
}: {
	design: ResumeDesign;
	onChange?: (next: ResumeDesign) => void;
}) {
	if (!isEditorialFace(design.typography.face)) return null;
	const fallback = docxFallbackFace(design.typography.face);
	if (!fallback || !onChange) return null;

	const flattened = Boolean(design.typography.docxFallback);
	const label = `Use ${FACE_LABEL[fallback]} in Word`;

	return (
		<div
			className="flex items-center gap-2 text-[12px] text-[var(--ink-2)]"
			title={docxConsequence(design.typography)}
		>
			<Switch
				size="sm"
				checked={flattened}
				aria-label={label}
				onCheckedChange={(on) =>
					onChange({
						...design,
						typography: {
							...design.typography,
							docxFallback: on ? fallback : undefined,
						},
					})
				}
			/>
			<span className="whitespace-nowrap">{label}</span>
		</div>
	);
}
