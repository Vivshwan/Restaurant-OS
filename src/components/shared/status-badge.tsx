import { CircleCheck, CircleMinus, Info, OctagonX, TriangleAlert } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";

const statusIcons = {
  neutral: CircleMinus,
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: OctagonX,
};

export function StatusBadge({ label, tone = "neutral", className }:
  { label: string; tone?: BadgeTone; className?: string }) {
  const Icon = statusIcons[tone];
  return (
    <Badge tone={tone} className={className}>
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {label}
    </Badge>
  );
}
