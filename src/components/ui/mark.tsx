import type { ReactNode } from "react";

import { cn } from "#/lib/utils";

/**
 * The product has one status vocabulary and it is made of ink, not colour.
 *
 *   done     solid ink    the fact is attested and compiles into the document
 *   review   50% dither   read or edited but not confirmed, so it is held out
 *   gap      hatch        the posting wants it and there is no fact for it
 *   neutral  empty        no claim either way
 *
 * Density is never the only signal: each mark also carries a glyph and a word,
 * because a 10px fill pattern is not something to make a reader depend on.
 */
export type Density = "done" | "review" | "gap" | "neutral";

const glyphFor: Record<Density, string> = {
	done: "✓",
	review: "○",
	gap: "✕",
	neutral: "·",
};

const swatchFor: Record<Density, string> = {
	done: "swatch-done",
	review: "swatch-review",
	gap: "swatch-gap",
	neutral: "",
};

const chipFor: Record<Density, string> = {
	done: "mark-done",
	review: "",
	gap: "mark-gap",
	neutral: "",
};

/** The swatch on its own — for rails, bullets and anywhere a chip is too heavy. */
export function Swatch({
	density,
	className,
}: {
	density: Density;
	className?: string;
}) {
	return (
		<span className={cn("swatch", swatchFor[density], className)} aria-hidden />
	);
}

export function Mark({
	density,
	children,
	label,
	className,
}: {
	density: Density;
	children: ReactNode;
	/** Overrides what a screen reader hears, when the visible text is not enough. */
	label?: string;
	className?: string;
}) {
	return (
		<span className={cn("mark", chipFor[density], className)}>
			<Swatch density={density} />
			{label ? <span className="sr-only">{label}</span> : null}
			{children}
		</span>
	);
}

/** The glyph alone, for dense rows where even a swatch is too much furniture. */
export function densityGlyph(density: Density) {
	return glyphFor[density];
}
