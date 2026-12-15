import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const primary = "bg-primary text-primary-foreground hover:bg-primary/90";
const secondary = "border border-control-border bg-card text-foreground hover:bg-muted";

const buttonVariants = cva(
  "inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-control px-4 text-sm font-semibold disabled:pointer-events-none disabled:opacity-60",
  {
    variants: {
      variant: {
        default: primary,
        primary,
        outline: secondary,
        secondary,
        quiet: "text-accent hover:bg-info-subtle",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

export function Button({
  className, variant, asChild = false, ...props
}: ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Component = asChild ? Slot : "button";
  return <Component data-button-variant={variant ?? "default"} className={cn(buttonVariants({ variant }), className)} {...props} />;
}
