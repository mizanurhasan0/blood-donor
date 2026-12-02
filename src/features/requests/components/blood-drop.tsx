import { cn } from "@/lib/utils/cn";

/** The blood-group drop shared by every request card. `muted` greys it out for closed requests. */
export function BloodDrop({
  id,
  group,
  label,
  muted = false,
  className = "h-[clamp(4.25rem,12.2cqw,8rem)] w-[clamp(3rem,9cqw,6rem)]",
}: {
  id: string;
  group: string;
  label: string;
  muted?: boolean;
  /** Size classes. The default scales with a parent `@container`; pass fixed sizes elsewhere. */
  className?: string;
}) {
  const gradientId = `request-blood-drop-${id}`;
  return (
    <span
      className={cn(
        "relative block shrink-0 drop-shadow-[0_3px_3px_rgb(0_0_0_/_0.4)]",
        className,
        muted && "opacity-70 grayscale",
      )}
      role="img"
      aria-label={label}
    >
      <svg viewBox="0 0 72 96" className="absolute inset-0 size-full" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0.7" y1="0" y2="1">
            <stop stopColor="#63021d" />
            <stop offset="0.55" stopColor="#a90029" />
            <stop offset="1" stopColor="#e00033" />
          </linearGradient>
        </defs>
        <path
          d="M36 5C29 16 7 44 7 62a29 29 0 0 0 58 0C65 44 43 16 36 5Z"
          fill={`url(#${gradientId})`}
          stroke="#fafafa"
          strokeWidth="4.5"
        />
        {/* Centred in the round body of the drop (centre 36,62). Size follows the label length so "AB+" stays inside the outline. */}
        <text
          x="36"
          y="63"
          textAnchor="middle"
          dominantBaseline="central"
          fill="white"
          fontSize={group.length > 2 ? 23 : 30}
          fontWeight="700"
          letterSpacing="-0.5"
          textLength={group.length > 2 ? 40 : group.length * 17}
          lengthAdjust="spacingAndGlyphs"
        >
          {group}
        </text>
      </svg>
    </span>
  );
}
