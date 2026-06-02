"use client";

/**
 * SnitchLoader — replaces the default tool-call spinner with an animated
 * Golden Snitch for tools that have been sorted into Gryffindor.
 *
 * Import this component anywhere the existing tool-call spinner is rendered
 * and conditionally swap it in when the tool has a Gryffindor house assignment.
 *
 * Example:
 *   {isGryffindorTool ? <SnitchLoader /> : <DefaultSpinner />}
 */

import { cn } from "@/lib/utils";

export interface SnitchLoaderProps {
  /** Size in pixels (default: 24) */
  size?: number;
  className?: string;
  /** Optional label for screen-readers */
  label?: string;
}

/**
 * Renders the Golden Snitch SVG with its characteristic fluttering wings
 * and orbital animation. Uses CSS keyframes defined inline.
 */
export function SnitchLoader({
  size = 24,
  className,
  label = "Loading…",
}: SnitchLoaderProps) {
  return (
    <span
      role="status"
      aria-label={label}
      className={cn("inline-flex items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      <style>{`
        @keyframes snitch-orbit {
          0%   { transform: rotate(0deg) translateX(${size * 0.3}px) rotate(0deg); }
          100% { transform: rotate(360deg) translateX(${size * 0.3}px) rotate(-360deg); }
        }
        @keyframes snitch-wing-l {
          0%, 100% { transform: rotate(-20deg) scaleY(0.8); }
          50%       { transform: rotate(-50deg) scaleY(1.2); }
        }
        @keyframes snitch-wing-r {
          0%, 100% { transform: rotate(20deg) scaleY(0.8); }
          50%       { transform: rotate(50deg) scaleY(1.2); }
        }
      `}</style>

      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 48 48"
        width={size}
        height={size}
        aria-hidden="true"
        fill="none"
      >
        {/* Orbit path (invisible) */}
        <circle
          cx="24"
          cy="24"
          r="14"
          stroke="transparent"
          fill="none"
        />

        {/* Snitch body group — orbits the centre */}
        <g
          style={{
            transformOrigin: "24px 24px",
            animation: "snitch-orbit 1.4s linear infinite",
          }}
        >
          {/* Left wing */}
          <ellipse
            cx="19"
            cy="24"
            rx="6"
            ry="3"
            fill="#d4af37"
            opacity="0.7"
            style={{
              transformOrigin: "22px 24px",
              animation: "snitch-wing-l 0.4s ease-in-out infinite",
            }}
          />
          {/* Right wing */}
          <ellipse
            cx="29"
            cy="24"
            rx="6"
            ry="3"
            fill="#d4af37"
            opacity="0.7"
            style={{
              transformOrigin: "26px 24px",
              animation: "snitch-wing-r 0.4s ease-in-out infinite",
            }}
          />
          {/* Body */}
          <circle
            cx="24"
            cy="24"
            r="4"
            fill="#f5c542"
            stroke="#c8962b"
            strokeWidth="0.8"
          />
        </g>
      </svg>
    </span>
  );
}
