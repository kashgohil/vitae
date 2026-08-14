import type * as React from "react";

import { cn } from "#/lib/utils.ts";

type Status = "ok" | "warn" | "bad" | "brand" | "neutral";

const statusStyles: Record<
	Status,
	{ glyph: string | null; className: string }
> = {
	ok: {
		glyph: "✓",
		className:
			"border-[color-mix(in_oklab,var(--ok)_38%,transparent)] bg-[var(--ok-wash)] text-[var(--ok)]",
	},
	warn: {
		glyph: "○",
		className:
			"border-[color-mix(in_oklab,var(--warn)_38%,transparent)] bg-[var(--warn-wash)] text-[var(--warn)]",
	},
	bad: {
		glyph: "✕",
		className:
			"border-[color-mix(in_oklab,var(--bad)_38%,transparent)] bg-[var(--bad-wash)] text-[var(--bad)]",
	},
	brand: {
		glyph: null,
		className:
			"border-[color-mix(in_oklab,var(--brand)_38%,transparent)] bg-[var(--brand-wash)] text-[var(--brand)]",
	},
	neutral: {
		glyph: null,
		className:
			"border-[var(--hairline-strong)] bg-[var(--surface-2)] text-[var(--ink-2)]",
	},
};

function StatusChip({
	status,
	className,
	children,
	...props
}: React.ComponentProps<"span"> & {
	status: Status;
}) {
	const { glyph, className: toneClass } = statusStyles[status];

	return (
		<span
			data-slot="status-chip"
			data-status={status}
			className={cn(
				"inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-[12px] leading-[1.5] whitespace-nowrap",
				toneClass,
				className,
			)}
			{...props}
		>
			{glyph ? (
				<span aria-hidden="true" className="font-medium">
					{glyph}
				</span>
			) : null}
			{children}
		</span>
	);
}

export { StatusChip };
export type { Status };
