export type PaperSize = "letter" | "a4";

/** Open decision 05: US English → Letter, everyone else → A4. */
export function preferredPaperSize(locale?: string): PaperSize {
	const tag =
		locale ?? (typeof navigator === "undefined" ? "en-US" : navigator.language);
	return /^en-US\b/i.test(tag) ? "letter" : "a4";
}

export function paperSizeLabel(size: PaperSize): string {
	return size === "a4" ? "A4" : "Letter";
}
