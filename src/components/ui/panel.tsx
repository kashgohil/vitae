import type * as React from "react";

import { cn } from "#/lib/utils.ts";

function Panel({
	className,
	selected = false,
	...props
}: React.ComponentProps<"div"> & {
	selected?: boolean;
}) {
	return (
		<div
			data-slot="panel"
			data-selected={selected || undefined}
			className={cn(
				"rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)]",
				selected &&
					"border-[var(--brand)] shadow-[0_0_0_3px_var(--brand-wash)]",
				className,
			)}
			{...props}
		/>
	);
}

export { Panel };
