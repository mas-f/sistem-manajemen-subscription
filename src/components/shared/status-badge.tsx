import { cn } from "@/lib/utils";

export type StatusTone = "positive" | "warning" | "critical" | "neutral";

const TONE_CLASSES: Record<StatusTone, string> = {
  positive: "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]",
  warning: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
  critical: "border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239]",
  neutral: "border-[#CBD5E1] bg-[#F1F5F9] text-[#334155]",
};

const DOT_CLASSES: Record<StatusTone, string> = {
  positive: "bg-[#065F46]",
  warning: "bg-[#92400E]",
  critical: "bg-[#9F1239]",
  neutral: "bg-[#64748B]",
};

interface StatusBadgeProps {
  tone: StatusTone;
  label: string;
  withDot?: boolean;
  className?: string;
}

export function StatusBadge({
  tone,
  label,
  withDot = false,
  className,
}: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {withDot && (
        <span
          className={cn("inline-block size-1.5 rounded-full", DOT_CLASSES[tone])}
          aria-hidden="true"
        />
      )}
      <span>{label}</span>
    </span>
  );
}

export function getServiceStatusTone(
  status: "ACTIVE" | "GRACE_PERIOD" | "SUSPENDED",
): StatusTone {
  switch (status) {
    case "ACTIVE":
      return "positive";
    case "GRACE_PERIOD":
      return "warning";
    case "SUSPENDED":
      return "critical";
  }
}
