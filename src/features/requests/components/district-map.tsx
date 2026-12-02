import { BANGLADESH_DISTRICTS } from "@/components/home/bangladesh-district-data";
import { BANGLADESH_MAP_SIZE } from "@/components/home/bangladesh-map-constants";
import type { District } from "@/lib/constants/locations";

const TONES = {
  dark: { fill: "#102c3d", stroke: "#39708e", selectedFill: "#7dd3fc", selectedStroke: "#38bdf8" },
  light: { fill: "#e3eee8", stroke: "#bcd3c8", selectedFill: "#8fd6ee", selectedStroke: "#2a9cc9" },
} as const;

/**
 * Bangladesh with one district highlighted. With `zoom`, the view is centred on that district,
 * so the highlighted district sits at the exact middle of the box (a pin can be laid over it).
 * Fill the box with `className` (size-full); the map crops to fit.
 */
export function DistrictMap({
  district,
  className,
  zoom,
  tone = "dark",
}: {
  district: District;
  className?: string;
  zoom?: number;
  tone?: keyof typeof TONES;
}) {
  const selected = BANGLADESH_DISTRICTS.find((item) => item.name === district);
  const colors = TONES[tone];
  const { width, height } = BANGLADESH_MAP_SIZE;
  const zoomed = zoom !== undefined && selected !== undefined;
  const viewBox = zoomed
    ? `${selected.center[0] - width / zoom / 2} ${selected.center[1] - height / zoom / 2} ${width / zoom} ${height / zoom}`
    : `0 0 ${width} ${height}`;
  // Zoomed maps keep thin, constant-width outlines instead of scaling them up with the map.
  const fixed = zoomed ? ("non-scaling-stroke" as const) : undefined;

  return (
    <svg
      viewBox={viewBox}
      preserveAspectRatio={zoomed ? "xMidYMid slice" : undefined}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {BANGLADESH_DISTRICTS.filter((item) => item !== selected).map((item) => (
        <path
          key={item.name}
          d={item.path}
          fill={colors.fill}
          stroke={colors.stroke}
          strokeWidth={zoomed ? 0.8 : 0.65}
          strokeLinejoin="round"
          vectorEffect={fixed}
        />
      ))}
      {selected && (
        <>
          <path
            d={selected.path}
            fill={colors.selectedFill}
            fillOpacity="0.82"
            stroke={colors.selectedStroke}
            strokeWidth={zoomed ? 1.6 : 1.2}
            strokeLinejoin="round"
            vectorEffect={fixed}
          />
          {!zoomed && (
            <>
              <circle
                cx={selected.center[0]}
                cy={selected.center[1]}
                r="7"
                fill="#ff2442"
                fillOpacity="0.25"
              />
              <circle cx={selected.center[0]} cy={selected.center[1]} r="3.5" fill="#ff5a6e" />
            </>
          )}
        </>
      )}
    </svg>
  );
}
