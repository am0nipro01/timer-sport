import type { ComponentProps } from "react"
import { Slot } from "@radix-ui/react-slot"
import { cn } from "cn"

const variants = {
  primary: "bg-primary text-primary-foreground hover:bg-primary-hover",
  outline: "border border-border bg-card text-foreground hover:bg-muted",
  ghost: "text-foreground hover:bg-muted",
  danger: "bg-danger text-white hover:bg-danger-hover",
}

export function Button({
  variant = "primary", size = "default", asChild, type = "button", className, ...props
}: ComponentProps<"button"> & {
  variant?: keyof typeof variants
  size?: "default" | "large" | "icon"
  asChild?: boolean
}) {
  const Component = asChild ? Slot : "button"
  return (
    <Component data-slot="button" type={asChild ? undefined : type}
      className={cn(
        "inline-flex shrink-0 touch-manipulation items-center justify-center gap-2 rounded-full font-semibold leading-tight",
        "transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "disabled:cursor-not-allowed disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        variants[variant],
        size === "icon" ? "size-11" : "min-h-11 px-4",
        size === "large" && "min-h-14 px-6 text-base",
        className,
      )}
      {...props} />
  )
}
