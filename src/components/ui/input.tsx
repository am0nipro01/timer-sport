import type { ComponentProps } from "react"
import { cn } from "cn"

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input data-slot="input" className={cn(
      "min-h-11 w-full min-w-0 rounded-xl border border-border bg-input px-3 text-base text-foreground outline-none",
      "transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40",
      "aria-invalid:border-error disabled:opacity-45",
      className,
    )} {...props} />
  )
}
