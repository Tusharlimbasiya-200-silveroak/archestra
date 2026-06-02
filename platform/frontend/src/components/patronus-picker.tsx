"use client";

/**
 * PatronusPicker — lets the user see (and confirm) their Patronus form.
 *
 * The form is deterministic server-side (derived from user ID via patronus_cast),
 * so this component is display-only: it shows an animated canvas representation
 * of the Patronus form and a label.
 *
 * Mount this in the user Settings page under a "Patronus" sub-section.
 */

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export interface PatronusPickerProps {
  /** The Patronus form string from patronus_cast (e.g. "otter", "stag") */
  form: string;
  /** Whether the Patronus is corporeal */
  corporeal: boolean;
  className?: string;
}

/**
 * Draws a simple particle animation that represents a Patronus form.
 * Uses silver particles for non-corporeal, bright white for corporeal.
 */
function usePatronusCanvas(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  form: string,
  corporeal: boolean,
) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;

    // Seed a deterministic particle field from the form string
    let seed = 0;
    for (const c of form) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;

    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      radius: number;
      alpha: number;
      dAlpha: number;
    }

    const lcg = (() => {
      let s = seed;
      return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 0xffffffff;
      };
    })();

    const PARTICLE_COUNT = corporeal ? 120 : 60;
    const particles: Particle[] = Array.from({ length: PARTICLE_COUNT }, () => ({
      x: lcg() * W,
      y: lcg() * H,
      vx: (lcg() - 0.5) * 0.8,
      vy: (lcg() - 0.5) * 0.8,
      radius: lcg() * 2.5 + 0.5,
      alpha: lcg(),
      dAlpha: (lcg() - 0.5) * 0.02,
    }));

    const colour = corporeal
      ? "255, 255, 255"
      : "180, 200, 220";

    let animId: number;

    const render = () => {
      ctx.clearRect(0, 0, W, H);

      for (const p of particles) {
        p.x = (p.x + p.vx + W) % W;
        p.y = (p.y + p.vy + H) % H;
        p.alpha = Math.max(0.05, Math.min(1, p.alpha + p.dAlpha));
        if (p.alpha <= 0.05 || p.alpha >= 1) p.dAlpha *= -1;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${colour}, ${p.alpha})`;
        ctx.fill();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [canvasRef, form, corporeal]);
}

export function PatronusPicker({
  form,
  corporeal,
  className,
}: PatronusPickerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  usePatronusCanvas(canvasRef, form, corporeal);

  const displayForm = form.replace(/_/g, " ");

  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 p-4 rounded-lg border bg-background/50",
        className,
      )}
    >
      {/* Canvas animation */}
      <div className="relative rounded-full overflow-hidden bg-slate-900 size-32">
        <canvas
          ref={canvasRef}
          width={128}
          height={128}
          className="absolute inset-0"
          aria-hidden="true"
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-4xl select-none" role="img" aria-label={displayForm}>
            🌟
          </span>
        </div>
      </div>

      {/* Form name */}
      <div className="text-center">
        <p className="font-semibold capitalize text-sm">{displayForm}</p>
        <p
          className={cn(
            "text-xs",
            corporeal ? "text-white" : "text-muted-foreground",
          )}
        >
          {corporeal ? "Corporeal" : "Non-corporeal"}
        </p>
      </div>

      {/* Authorization note */}
      {!corporeal && (
        <p className="text-xs text-muted-foreground text-center max-w-48">
          A non-corporeal Patronus cannot authorize Slytherin-sorted tool calls.
        </p>
      )}
    </div>
  );
}
