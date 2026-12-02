import type { District } from "@/lib/constants/locations";
import { cn } from "@/lib/utils/cn";
import { DistrictMap } from "./district-map";

/**
 * A map thumbnail for a request: the district is centred, marked with a pin, and named underneath.
 * `label` is the district name already translated by the caller.
 */
export function DistrictMapPin({
  district,
  label,
  tone = "dark",
  zoom = 4,
  className,
}: {
  district: District;
  label: string;
  tone?: "dark" | "light";
  zoom?: number;
  className?: string;
}) {
  const light = tone === "light";
  return (
    <div
      className={cn("relative isolate overflow-hidden", light ? "bg-[#eef6f2]" : "bg-[#071a2e]", className)}
      role="img"
      aria-label={label}
    >
      <DistrictMap district={district} zoom={zoom} tone={tone} className="absolute inset-0 size-full" />
      {/* The pin's tip is the exact centre of the box, which is the centre of the district. */}
      <svg
        viewBox="0 0 24 30"
        className="absolute top-1/2 left-1/2 h-[clamp(1.5rem,22%,2.25rem)] -translate-x-1/2 -translate-y-full drop-shadow-[0_3px_3px_rgb(0_0_0_/_0.35)]"
        aria-hidden="true"
      >
        <path
          d="M12 1C6.5 1 2.5 5.1 2.5 10.4c0 6.9 9.5 18.1 9.5 18.1s9.5-11.2 9.5-18.1C21.5 5.1 17.5 1 12 1Z"
          fill="#e11d48"
          stroke="#fff"
          strokeWidth="1.4"
        />
        <circle cx="12" cy="10.4" r="3.6" fill="#fff" />
      </svg>
      <span
        className={cn(
          "absolute top-[calc(50%+0.4rem)] left-1/2 max-w-[90%] -translate-x-1/2 truncate rounded-full px-2.5 py-0.5 text-[0.7rem] leading-4 font-semibold shadow-sm sm:text-xs",
          light
            ? "bg-white/95 text-slate-800 ring-1 ring-black/5"
            : "bg-[#06121d]/85 text-white ring-1 ring-white/15",
        )}
      >
        {label}
      </span>
    </div>
  );
}
