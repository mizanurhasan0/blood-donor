"use client";

import { useEffect, useRef } from "react";

type Cell = { x: number; y: number; r: number; vx: number; vy: number; angle: number; spin: number };

const random = (min: number, max: number) => min + Math.random() * (max - min);

function createCells(width: number, height: number): Cell[] {
  return Array.from({ length: Math.max(12, Math.round(width / 30)) }, () => ({
    x: random(0, width),
    y: random(0, height),
    r: random(9, 36),
    vx: random(-0.4, 0.4),
    vy: random(-0.3, 0.3),
    angle: random(0, Math.PI * 2),
    spin: random(-0.006, 0.006),
  })).sort((a, b) => a.r - b.r); // small ones are drawn first, so they sit behind
}

function drawCell(ctx: CanvasRenderingContext2D, cell: Cell, marked: boolean) {
  const { r } = cell;
  ctx.save();
  ctx.translate(cell.x, cell.y);
  ctx.rotate(cell.angle);
  ctx.globalAlpha = marked || r >= 18 ? 0.95 : 0.45;
  const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  fill.addColorStop(0, "#7a0418");
  fill.addColorStop(0.6, "#e3173c");
  fill.addColorStop(1, "#8e0620");
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgb(90 2 18 / 0.6)";
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.45, r * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  if (marked) {
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r + 3, r * 0.72 + 3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Decorative background: red blood cells drifting at random. The pointer pushes them aside, and the
 * one under it can be dragged and thrown. Fills its positioned parent and listens on it, so text
 * layered on top should ignore pointer events. Still for reduced motion; paused while off screen.
 */
export function BloodCells() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !host || !ctx) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pointer = { x: -999, y: -999 };
    let width = 0;
    let height = 0;
    let cells: Cell[] = [];
    let held: Cell | null = null;
    let target: Cell | null = null;
    let frame = 0;

    const reaches = (cell: Cell) => Math.hypot(cell.x - pointer.x, cell.y - pointer.y) < Math.max(cell.r, 20);

    const paint = () => {
      ctx.clearRect(0, 0, width, height);
      for (const cell of cells) drawCell(ctx, cell, cell === target || cell === held);
    };

    const move = (cell: Cell) => {
      if (cell === held) {
        cell.vx = (pointer.x - cell.x) * 0.35;
        cell.vy = (pointer.y - cell.y) * 0.35;
      } else if (cell === target) {
        // Slows under the pointer so that it can be grabbed.
        cell.vx *= 0.85;
        cell.vy *= 0.85;
      } else {
        cell.vx += random(-0.025, 0.025);
        cell.vy += random(-0.025, 0.025);
        const dx = cell.x - pointer.x;
        const dy = cell.y - pointer.y;
        const distance = Math.hypot(dx, dy) || 1;
        if (distance < 140) {
          const push = (1 - distance / 140) * 1.6;
          cell.vx += (dx / distance) * push;
          cell.vy += (dy / distance) * push;
        }
        if (Math.hypot(cell.vx, cell.vy) > 0.6) {
          cell.vx *= 0.975;
          cell.vy *= 0.975;
        }
      }
      cell.x += cell.vx;
      cell.y += cell.vy;
      cell.angle += cell.spin + cell.vx * 0.004;
      if (cell === held) return;
      // Leave by one side, come back by the other.
      if (cell.x < -cell.r) cell.x = width + cell.r;
      else if (cell.x > width + cell.r) cell.x = -cell.r;
      if (cell.y < -cell.r) cell.y = height + cell.r;
      else if (cell.y > height + cell.r) cell.y = -cell.r;
    };

    const tick = () => {
      if (!target || !reaches(target)) target = cells.findLast(reaches) ?? null;
      cells.forEach(move);
      paint();
      frame = requestAnimationFrame(tick);
    };

    const resize = () => {
      const widthChanged = host.clientWidth !== width;
      width = host.clientWidth;
      height = host.clientHeight;
      const ratio = window.devicePixelRatio || 1;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (widthChanged) {
        cells = createCells(width, height);
        held = target = null;
      }
      paint();
    };
    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(host);
    resize();
    if (still) return () => sizeObserver.disconnect();

    const visibility = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry?.isIntersecting) frame = requestAnimationFrame(tick);
    });
    visibility.observe(host);

    const locate = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      pointer.x = event.clientX - box.left;
      pointer.y = event.clientY - box.top;
    };
    const grab = (event: PointerEvent) => {
      locate(event);
      held = target ?? cells.findLast(reaches) ?? null;
      if (!held) return;
      host.setPointerCapture(event.pointerId);
      host.style.cursor = "grabbing";
    };
    const release = () => {
      held = null;
      host.style.cursor = "";
    };
    const leave = () => {
      if (!held) pointer.x = pointer.y = -999;
    };
    const listeners = [
      ["pointermove", locate],
      ["pointerdown", grab],
      ["pointerup", release],
      ["pointercancel", release],
      ["pointerleave", leave],
    ] as const;
    for (const [type, listener] of listeners) host.addEventListener(type, listener);

    return () => {
      cancelAnimationFrame(frame);
      sizeObserver.disconnect();
      visibility.disconnect();
      for (const [type, listener] of listeners) host.removeEventListener(type, listener);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 size-full" />;
}
