import { cn } from "@/lib/utils/cn";

const TONES = {
  urgent: { stroke: "#ff2d55", glow: "drop-shadow(0 0 4px rgb(255 45 85 / 0.8))" },
  normal: { stroke: "#38bdf8", glow: "drop-shadow(0 0 4px rgb(56 189 248 / 0.8))" },
  closed: { stroke: "#64748b", glow: "none" },
} as const;

const WIDTH = 600;
const HEIGHT = 32;
const BASE = 18;

/** Small seeded generator, so a card's signal is "random" but identical on every render. */
function seededRandom(seed: string) {
  let state = Array.from(seed).reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * How busy each trace is. Normal is a calm, even rhythm; urgent is a racing, uneven one.
 * `jitter` is how far a beat may drift inside its slot; `seconds` is the time to draw the line.
 */
const RHYTHMS = {
  urgent: { beats: 5, jitter: 0.35, seconds: 6 },
  normal: { beats: 2, jitter: 0.08, seconds: 12 },
  closed: { beats: 2, jitter: 0, seconds: 12 },
} as const;

/** One heartbeat as [distance along, height above the baseline]: the P, QRS and T waves of an ECG. */
const BEAT = [
  [0, 0],
  [5, 2.5],
  [10, 3],
  [15, 0],
  [20, 0],
  [24, -3],
  [29, 15],
  [35, -8],
  [39, 0],
  [46, 0],
  [52, 3.5],
  [58, 4.5],
  [64, 2],
  [68, 0],
] as const;
const BEAT_WIDTH = 68;

/** Evenly slotted heartbeats, so none overlap; position and strength vary a little per card. */
function signalPath(random: () => number, { beats, jitter }: (typeof RHYTHMS)[keyof typeof RHYTHMS]) {
  const slot = WIDTH / beats;
  const room = slot - BEAT_WIDTH;
  const lead = random() * room * (1 - jitter);
  const points = Array.from({ length: beats }, (_, i) => {
    const start = i * slot + lead + random() * room * jitter;
    const strength = 1 - random() * jitter;
    return BEAT.map(([x, rise]) => `L${(start + x).toFixed(1)} ${(BASE - rise * strength).toFixed(1)}`).join(
      "",
    );
  });
  return `M0 ${BASE}${points.join("")}L${WIDTH} ${BASE}`;
}

/**
 * A "live signal" along the bottom of a request card, drawn from left to right like a heart monitor.
 * `tone` sets how busy it is; `seed` varies each card's trace and speed, so cards differ yet render the same every time.
 * Closed requests, and people who ask for reduced motion, get a still line.
 */
export function HeartbeatLine({
  seed,
  tone,
  className,
}: {
  seed: string;
  tone: keyof typeof TONES;
  className?: string;
}) {
  const random = seededRandom(seed);
  const rhythm = RHYTHMS[tone];
  const path = signalPath(random, rhythm);
  const duration = rhythm.seconds * (0.9 + random() * 0.2);
  const begin = `-${(random() * duration).toFixed(2)}s`;
  const clipId = `heartbeat-${tone}-${seed}`;
  const live = tone !== "closed";
  const { stroke, glow } = TONES[tone];
  const line = {
    d: path,
    fill: "none",
    stroke,
    strokeWidth: 1.6,
    strokeLinejoin: "round",
    vectorEffect: "non-scaling-stroke",
    style: { filter: glow },
  } as const;

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      className={cn("pointer-events-none absolute inset-x-0 h-8 w-full opacity-90", className)}
    >
      <path {...line} className={cn(live && "hidden motion-reduce:inline")} />
      {live && (
        <g className="motion-reduce:hidden">
          <clipPath id={clipId}>
            <rect x="0" y="-8" height={HEIGHT + 16} width="0">
              <animate
                attributeName="width"
                values={`0;${WIDTH};${WIDTH}`}
                keyTimes="0;0.85;1"
                dur={`${duration.toFixed(2)}s`}
                begin={begin}
                repeatCount="indefinite"
              />
            </rect>
          </clipPath>
          <path {...line} clipPath={`url(#${clipId})`} />
        </g>
      )}
    </svg>
  );
}
