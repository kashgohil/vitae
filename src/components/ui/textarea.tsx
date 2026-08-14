import type * as React from "react";

import { controlChrome } from "#/components/ui/control";
import { cn } from "#/lib/utils.ts";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
	return (
		<textarea
			data-slot="textarea"
			className={cn(
				controlChrome,
				"field-sizing-content min-h-16 py-2",
				className,
			)}
			{...props}
		/>
	);
}

export { Textarea };
