import type * as React from "react";

import { cn } from "#/lib/utils.ts";

type AlertTone = "error" | "warning" | "success";

const toneStyles: Record<
	AlertTone,
	{ glyph: string; className: string; glyphClass: string }
> = {
	error: {
		glyph: "✕",
		className:
			"border-[color-mix(in_oklab,var(--bad)_34%,transparent)] bg-[var(--bad-wash)]",
		glyphClass: "text-[var(--bad)]",
	},
	warning: {
		glyph: "○",
		className:
			"border-[color-mix(in_oklab,var(--warn)_34%,transparent)] bg-[var(--warn-wash)]",
		glyphClass: "text-[var(--warn)]",
	},
	success: {
		glyph: "✓",
		className:
			"border-[color-mix(in_oklab,var(--ok)_34%,transparent)] bg-[var(--ok-wash)]",
		glyphClass: "text-[var(--ok)]",
	},
};

function Alert({
	tone,
	title,
	className,
	children,
	...props
}: React.ComponentProps<"div"> & {
	tone: AlertTone;
	title: string;
}) {
	const style = toneStyles[tone];

	return (
		<div
			data-slot="alert"
			data-tone={tone}
			role={tone === "error" ? "alert" : "status"}
			className={cn(
				"flex gap-[9px] rounded-[10px] border px-[13px] py-[11px] text-[13px] leading-[1.5]",
				style.className,
				className,
			)}
			{...props}
		>
			<span aria-hidden="true" className={cn("mt-px", style.glyphClass)}>
				{style.glyph}
			</span>
			<div className="min-w-0">
				<p className="m-0 font-medium text-[var(--ink)]">{title}</p>
				{children ? (
					<div className="mt-0.5 text-[var(--ink-2)]">{children}</div>
				) : null}
			</div>
		</div>
	);
}

export { Alert };
export type { AlertTone };
