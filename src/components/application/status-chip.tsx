import type { ReactNode } from "react";

import { cn } from "#/lib/utils";

export type StatusTone = "ok" | "warn" | "bad" | "neutral";

const toneClass: Record<StatusTone, string> = {
	ok: "bg-[var(--ok-wash)] text-[var(--ok)]",
	warn: "bg-[var(--warn-wash)] text-[var(--warn)]",
	bad: "bg-[var(--bad-wash)] text-[var(--bad)]",
	neutral: "bg-[var(--surface-2)] text-[var(--ink-2)]",
};

const glyphFor: Record<StatusTone, string> = {
	ok: "✓",
	warn: "○",
	bad: "✕",
	neutral: "·",
};

export function StatusChip({
	tone,
	glyph,
	children,
	className,
}: {
	tone: StatusTone;
	glyph?: string;
	children: ReactNode;
	className?: string;
}) {
	const mark = glyph ?? glyphFor[tone];
	return (
		<span
			className={cn(
				"status-fade inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] leading-[1.5]",
				toneClass[tone],
				className,
			)}
		>
			<span aria-hidden>{mark}</span>
			{children}
		</span>
	);
}

export function StatusRow({
	ok,
	label,
	detail,
}: {
	ok: boolean;
	label: string;
	detail?: string;
}) {
	return (
		<li className="flex list-none gap-2 text-[14px] leading-[1.6]">
			<span
				className={ok ? "text-[var(--ok)]" : "text-[var(--warn)]"}
				aria-hidden
			>
				{ok ? "✓" : "○"}
			</span>
			<span className="sr-only">{ok ? "Passed" : "Not passed"}</span>
			<span>
				{label}
				{detail ? (
					<span className="text-[var(--ink-2)]"> — {detail}</span>
				) : null}
			</span>
		</li>
	);
}
