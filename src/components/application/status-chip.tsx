import type { ReactNode } from "react";

import { type Density, Mark, Swatch } from "#/components/ui/mark";
import { cn } from "#/lib/utils";

export type StatusTone = "ok" | "warn" | "bad" | "neutral";

const densityFor: Record<StatusTone, Density> = {
	ok: "done",
	warn: "review",
	bad: "gap",
	neutral: "neutral",
};

export function StatusChip({
	tone,
	children,
	className,
}: {
	tone: StatusTone;
	children: ReactNode;
	className?: string;
}) {
	return (
		<Mark density={densityFor[tone]} className={cn("status-fade", className)}>
			{children}
		</Mark>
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
		<li className="flex list-none items-start gap-2 text-[14px] leading-[1.6]">
			<Swatch density={ok ? "done" : "review"} className="mt-[5px]" />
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
