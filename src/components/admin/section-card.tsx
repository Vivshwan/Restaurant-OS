import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function SectionCard({ title, icon: Icon, className, children, ...props }: Omit<ComponentProps<typeof Card>, "title"> & {
  title: string; icon?: LucideIcon;
}) {
  return (
    <Card className={cn("flex flex-col gap-3 p-4 lg:p-5", className)} {...props}>
      <h2 className="flex items-center gap-2 text-base font-semibold">
        {Icon && <Icon aria-hidden="true" className="size-4 shrink-0 text-accent-text" />}{title}
      </h2>
      {children}
    </Card>
  );
}
