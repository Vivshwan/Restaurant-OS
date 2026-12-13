import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Table({ className, containerProps, ...props }: ComponentProps<"table"> & { containerProps?: ComponentProps<"div"> }) {
  return (
    <div {...containerProps} className={cn("w-full min-w-0 overflow-x-auto", containerProps?.className)}>
      <table className={cn("w-full text-sm", className)} {...props} />
    </div>
  );
}

export function TableHeader(props: ComponentProps<"thead">) {
  return <thead {...props} />;
}

export function TableBody(props: ComponentProps<"tbody">) {
  return <tbody {...props} />;
}

export function TableRow({ className, ...props }: ComponentProps<"tr">) {
  return <tr className={cn("border-b border-border last:border-b-0", className)} {...props} />;
}

export function TableHead({ className, ...props }: ComponentProps<"th">) {
  return <th scope="col" className={cn("border-b border-border bg-muted px-3 py-2.5 text-left font-semibold whitespace-nowrap text-muted-foreground", className)} {...props} />;
}

export function TableCell({ className, ...props }: ComponentProps<"td">) {
  return <td className={cn("px-3 py-2.5 align-middle", className)} {...props} />;
}
