import type { ReactNode } from "react";
import { Container } from "@/components/ui/container";

// One heartbeat per step, centred on x = 100, 300 … 900 so each sits above its column.
const WIRE = `M0 100${[100, 300, 500, 700, 900]
  .map((x) => `H${x - 42}l8-10 8 10h10l6 12 12-98 14 128 10-42h6l9-14 9 14`)
  .join("")}H1000`;

const SECONDS = 5;
const TAIL = 0.22; // beam length as a share of the wire's width
/** When the head of the beam, travelling from 0 to 1 + TAIL of the width, reaches a step. */
const reachedAt = (step: number) => ((step * 0.2 + 0.1) / (1 + TAIL)) * SECONDS;

function Wire({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 1000 160" preserveAspectRatio="none" className="h-full w-full overflow-visible">
      <path
        d={WIRE}
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        className={className}
      />
    </svg>
  );
}

type Step = { label: string; text: string };

/** Hero where a request's journey is drawn as a heartbeat, with a beam of light running along it. */
export function HeartbeatHero({
  title,
  steps,
  children,
}: {
  title: ReactNode;
  steps: readonly Step[];
  children: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden border-b border-outline/60 bg-[#0d0a12] text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(#ff335512_1px,transparent_1px),linear-gradient(90deg,#ff335512_1px,transparent_1px)] bg-size-[26px_26px]"
      />
      <Container className="relative flex flex-col items-center gap-8 py-12 text-center sm:py-16">
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">{title}</h1>

        <div className="w-full">
          <div aria-hidden="true" className="relative h-28 sm:h-40">
            <Wire className="stroke-[#ff3355]/45 stroke-[2.5px]" />
            {/* A bright copy of the wire, seen only through a window that slides left to right. */}
            <div
              className="absolute inset-x-0 -inset-y-3 animate-beam mask-[linear-gradient(90deg,transparent,#000_92%,transparent)] mask-size-[22%_100%] mask-no-repeat motion-reduce:hidden"
              style={{ animationDuration: `${SECONDS}s` }}
            >
              <div className="absolute inset-x-0 inset-y-3 drop-shadow-[0_0_7px_#ff3355]">
                <Wire className="stroke-[#ffd5dc] stroke-[4px]" />
              </div>
            </div>
          </div>

          <ol className="mt-3 grid grid-cols-5 gap-1">
            {steps.map(({ label, text }, index) => (
              <li key={label} className="flex min-w-0 flex-col items-center gap-1">
                <span
                  className="animate-beat-label text-xs font-semibold motion-reduce:animate-none sm:text-base"
                  style={{ animationDuration: `${SECONDS}s`, animationDelay: `${reachedAt(index)}s` }}
                >
                  {label}
                </span>
                <span className="hidden text-sm text-slate-400 sm:block">{text}</span>
              </li>
            ))}
          </ol>
        </div>

        {children}
      </Container>
    </section>
  );
}
