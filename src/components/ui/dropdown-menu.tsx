import type { ComponentProps } from "react"
import * as DropdownPrimitive from "@radix-ui/react-dropdown-menu"
import { Check } from "lucide-react"
import { cn } from "cn"

export const DropdownMenu = DropdownPrimitive.Root
export const DropdownMenuTrigger = DropdownPrimitive.Trigger
export const DropdownMenuRadioGroup = DropdownPrimitive.RadioGroup

export function DropdownMenuContent({ sideOffset = 8, className, ...props }: ComponentProps<typeof DropdownPrimitive.Content>) {
  return (
    <DropdownPrimitive.Portal>
      <DropdownPrimitive.Content data-slot="dropdown-menu-content" sideOffset={sideOffset}
        className={cn("z-40 min-w-40 rounded-2xl border border-border bg-card p-1.5 text-foreground shadow-lg", className)}
        {...props} />
    </DropdownPrimitive.Portal>
  )
}

const menuItem = "flex min-h-11 cursor-default select-none items-center gap-3 rounded-xl px-3 text-sm font-semibold outline-none data-highlighted:bg-muted"

export function DropdownMenuItem({ className, ...props }: ComponentProps<typeof DropdownPrimitive.Item>) {
  return <DropdownPrimitive.Item data-slot="dropdown-menu-item" className={cn(menuItem, className)} {...props} />
}

export function DropdownMenuRadioItem({ children, ...props }: ComponentProps<typeof DropdownPrimitive.RadioItem>) {
  return (
    <DropdownPrimitive.RadioItem data-slot="dropdown-menu-radio-item" className={menuItem} {...props}>
      {children}
      <DropdownPrimitive.ItemIndicator className="ml-auto"><Check className="size-4" aria-hidden="true" /></DropdownPrimitive.ItemIndicator>
    </DropdownPrimitive.RadioItem>
  )
}
