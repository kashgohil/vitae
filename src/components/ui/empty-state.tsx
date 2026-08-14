import type { ReactNode } from "react";

import { cn } from "#/lib/utils.ts";

function EmptyState({
	title,
	body,
	actions,
	className,
	...props
}: React.ComponentProps<"div"> & {
	title: string;
	body: string;
	actions?: ReactNode;
}) {
	return (
		<div
			data-slot="empty-state"
			className={cn(
				"flex flex-col items-center gap-2 rounded-[10px] border border-dashed border-[var(--hairline-strong)] px-5 py-[26px] text-center",
				className,
			)}
			{...props}
		>
			<p className="m-0 text-[16px] leading-[1.4] font-semibold tracking-[-0.014em] text-[var(--ink)]">
				{title}
			</p>
			<p className="m-0 max-w-[34ch] text-[14px] leading-[1.6] text-[var(--ink-2)]">
				{body}
			</p>
			{actions ? (
				<div className="mt-1 flex flex-wrap items-center justify-center gap-2">
					{actions}
				</div>
			) : null}
		</div>
	);
}

export { EmptyState };
