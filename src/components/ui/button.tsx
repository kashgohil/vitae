import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";

import { cn } from "#/lib/utils.ts";

const buttonVariants = cva(
	"inline-flex shrink-0 items-center justify-center gap-[7px] rounded-[7px] text-[13px] leading-[1.5] font-medium tracking-[-0.006em] whitespace-nowrap outline-none focus-visible:[outline:2px_solid_var(--brand)] focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
	{
		variants: {
			variant: {
				default:
					"bg-[var(--brand)] text-[var(--primary-foreground)] hover:bg-[var(--brand-2)]",
				secondary:
					"border border-[var(--hairline-strong)] bg-[var(--surface-2)] text-[var(--ink)] hover:bg-[var(--raised)]",
				ghost:
					"bg-transparent text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]",
				destructive:
					"border border-[var(--bad)] bg-[var(--bad-wash)] text-[var(--bad)] hover:bg-[color-mix(in_oklab,var(--bad)_22%,transparent)]",
			},
			size: {
				sm: "h-[28px] px-2.5",
				md: "h-[32px] px-[13px]",
				icon: "size-[32px]",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "md",
		},
	},
);

function Button({
	className,
	variant = "default",
	size = "md",
	asChild = false,
	...props
}: React.ComponentProps<"button"> &
	VariantProps<typeof buttonVariants> & {
		asChild?: boolean;
	}) {
	const Comp = asChild ? Slot.Root : "button";

	return (
		<Comp
			data-slot="button"
			data-variant={variant}
			data-size={size}
			className={cn(buttonVariants({ variant, size, className }))}
			{...props}
		/>
	);
}

export { Button, buttonVariants };
