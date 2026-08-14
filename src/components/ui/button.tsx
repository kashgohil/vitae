import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "#/lib/utils.ts"

/*
 * default      floating paper -- the action the screen is for
 * secondary    raised chrome -- the ordinary machine part
 * outline      flat paper -- sits inside a raised surface
 * ghost        text only, no depth -- rows, rails, anything repeated
 * destructive  the only place --danger appears in the product
 *
 * A floating control keeps a paper fill: the offset shadow is solid ink, and
 * ink on ink reads as a smudge rather than as height.
 */
const buttonVariants = cva(
  "press inline-flex shrink-0 items-center justify-center gap-2 text-sm font-medium whitespace-nowrap outline-none disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "floating text-foreground font-semibold",
        destructive: "floating border-destructive text-destructive font-semibold",
        outline: "flat text-foreground hover:bg-secondary",
        secondary: "raised text-secondary-foreground hover:bg-[var(--bevel-hi)]",
        ghost:
          "border border-transparent text-foreground hover:border-[var(--ink)] hover:bg-secondary",
        link: "text-foreground underline underline-offset-4",
      },
      size: {
        default: "h-8 px-3 py-1 has-[>svg]:px-2.5",
        xs: "h-6 gap-1 px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1.5 px-2.5 text-[13px] has-[>svg]:px-2",
        lg: "h-10 px-5 has-[>svg]:px-4",
        icon: "size-8",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-7",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
