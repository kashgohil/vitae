import type * as React from "react";

import { controlChrome } from "#/components/ui/control";
import { cn } from "#/lib/utils.ts";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
	return (
		<input
			type={type}
			data-slot="input"
			className={cn(controlChrome, "h-8", className)}
			{...props}
		/>
	);
}

export { Input };
