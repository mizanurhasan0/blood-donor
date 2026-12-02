import type { Urgency } from "@/lib/constants/site";
import { cn } from "@/lib/utils/cn";

/**
 * Urgent is red, normal is blue, and a closed request (expired or fulfilled) turns grey.
 * `label` is the already-translated text, so the pill works in any language.
 */
export function PriorityPill({
  urgency,
  closed = false,
  label,
  className,
}: {
  urgency: Urgency;
  closed?: boolean;
  label: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-0.5 text-sm leading-6 font-semibold whitespace-nowrap text-white",
        closed ? "bg-slate-500/70" : urgency === "urgent" ? "bg-[#e11d48]" : "bg-[#1d4ed8]",
        className,
      )}
    >
      {label}
    </span>
  );
}
