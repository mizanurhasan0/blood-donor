"use client";

import { useEffect, useRef } from "react";

const HEART =
  "M470 330C420 292 392 266 392 232c0-26 19-44 42-44 16 0 29 9 36 22 7-13 20-22 36-22 23 0 42 18 42 44 0 34-28 60-78 98Z";
const TUBE = "M165 304C165 400 270 410 320 340S350 232 396 232";
const CYCLE_SECONDS = 10;
/** Share of each cycle spent giving blood; the rest refills the bag. */
const GIVING = 0.85;

/** A liquid surface from x0 to x1 around height y, closed down to `bottom`. */
function wave(x0: number, x1: number, y: number, amplitude: number, phase: number, bottom: number) {
  let path = `M${x0} ${bottom}`;
  for (let x = x0; x <= x1; x += 8) path += `L${x} ${(y + Math.sin(x / 26 + phase) * amplitude).toFixed(1)}`;
  return `${path}L${x1} ${bottom}Z`;
}

/**
 * Decorative illustration: blood leaves the bag, travels down the tube and fills a heart, which beats
 * harder as it fills. Shows one still frame for reduced motion; paused while off screen.
 */
export function DonationFlow({ className }: { className?: string }) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const part = (name: string) => svg.querySelector<SVGElement>(`[data-part="${name}"]`)!;
    const front = part("front");
    const back = part("back");
    const fill = part("fill");
    const flow = part("flow");
    const heart = part("heart");
    const tube = part("tube") as SVGPathElement;
    const length = tube.getTotalLength();
    const drops = [...svg.querySelectorAll<SVGElement>("[data-drop]")];
    const cells = [...svg.querySelectorAll<SVGElement>("[data-cell]")].map((element) => ({
      element,
      x: 80 + Math.random() * 170,
      y: Math.random(),
      speed: 0.4 + Math.random(),
      phase: Math.random() * Math.PI * 2,
    }));

    const draw = (ms: number) => {
      const t = ms / 1000;
      const cycle = (t % CYCLE_SECONDS) / CYCLE_SECONDS;
      const giving = cycle < GIVING;
      const given = giving ? cycle / GIVING : 1 - (cycle - GIVING) / (1 - GIVING);

      const level = 108 + given * 120;
      front.setAttribute("d", wave(70, 262, level, 7, t * 2.4, 310));
      back.setAttribute("d", wave(70, 262, level - 8, 9, 2 - t * 1.7, 310));
      for (const cell of cells) {
        const depth = 282 - level;
        const y =
          level + 14 + depth * ((cell.y + Math.sin(t * cell.speed * 0.7 + cell.phase) * 0.12 + 1) % 1);
        const x = cell.x + Math.sin(t * cell.speed + cell.phase) * 14;
        cell.element.setAttribute("transform", `translate(${x} ${y}) rotate(${t * 30 * cell.speed})`);
      }

      drops.forEach((drop, index) => {
        const at = (t * 0.28 + index / drops.length) % 1;
        const point = tube.getPointAtLength(at * length);
        const ahead = tube.getPointAtLength(Math.min(length, at * length + 2));
        const angle = (Math.atan2(ahead.y - point.y, ahead.x - point.x) * 180) / Math.PI;
        drop.setAttribute("transform", `translate(${point.x} ${point.y}) rotate(${angle})`);
        drop.setAttribute("opacity", giving ? "1" : "0");
      });
      flow.setAttribute("opacity", giving ? "0.9" : "0.25");

      fill.setAttribute("d", wave(390, 552, 325 - given * 125, 5, t * 3, 340));
      const beat = (t * (0.9 + given * 0.5)) % 1;
      let pulse = 0;
      if (beat < 0.12) pulse = Math.sin((beat / 0.12) * Math.PI) * 0.09;
      else if (beat > 0.18 && beat < 0.3) pulse = Math.sin(((beat - 0.18) / 0.12) * Math.PI) * 0.05;
      const scale = 1 + pulse * (0.3 + given);
      heart.setAttribute("transform", `translate(470 260) scale(${scale}) translate(-470 -260)`);
    };

    // A frame part-way through, so both the bag and the heart hold blood.
    draw(4000);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    const tick = (ms: number) => {
      draw(ms);
      frame = requestAnimationFrame(tick);
    };
    const visibility = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry?.isIntersecting) frame = requestAnimationFrame(tick);
    });
    visibility.observe(svg);
    return () => {
      cancelAnimationFrame(frame);
      visibility.disconnect();
    };
  }, []);

  return (
    <svg ref={svgRef} viewBox="55 0 510 400" aria-hidden="true" focusable="false" className={className}>
      <defs>
        <clipPath id="donation-bag">
          <rect x="75" y="62" width="180" height="236" rx="42" />
        </clipPath>
        <clipPath id="donation-heart">
          <path d={HEART} />
        </clipPath>
      </defs>
      <path d="M145 20h40v40h-40z" fill="#cbd5e1" />
      <circle cx="165" cy="18" r="8" fill="none" stroke="#cbd5e1" strokeWidth="4" />
      <rect x="70" y="56" width="190" height="248" rx="46" fill="#ffffff12" />
      <g clipPath="url(#donation-bag)">
        <path data-part="back" fill="#8f0620" />
        <path data-part="front" fill="#d10f35" />
        {Array.from({ length: 16 }, (_, i) => {
          const r = 5 + ((i * 5) % 10);
          return <ellipse key={i} data-cell rx={r} ry={r * 0.7} fill={i % 2 ? "#ff5a74" : "#7a0418"} />;
        })}
      </g>
      <rect x="70" y="56" width="190" height="248" rx="46" fill="none" stroke="#fff" strokeWidth="3" />
      <path d="M90 100v140" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.25" />
      <rect x="115" y="150" width="100" height="66" rx="12" fill="#fff" />
      <text x="165" y="196" textAnchor="middle" fontSize="36" fontWeight="700" fill="#b30d2d">
        B+
      </text>
      <path data-part="tube" d={TUBE} fill="none" stroke="#ffffff55" strokeWidth="13" strokeLinecap="round" />
      <path data-part="flow" d={TUBE} fill="none" stroke="#e0143c" strokeWidth="8" strokeLinecap="round" />
      {Array.from({ length: 9 }, (_, i) => (
        <ellipse key={i} data-drop rx="5" ry="3.5" fill="#ff6b84" opacity="0" />
      ))}
      <g data-part="heart">
        <path d={HEART} fill="#ffffff14" />
        <g clipPath="url(#donation-heart)">
          <path data-part="fill" fill="#e11d48" />
        </g>
        <path d={HEART} fill="none" stroke="#fff" strokeWidth="4" />
      </g>
    </svg>
  );
}
