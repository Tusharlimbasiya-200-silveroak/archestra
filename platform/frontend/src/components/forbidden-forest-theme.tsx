"use client";

/**
 * ForbiddenForestTheme — an extra-dark "Forbidden Forest" CSS theme variant.
 *
 * Apply this component as a wrapper around any layout subtree you want to
 * render in the Forbidden Forest theme. It injects a data attribute and
 * matching CSS custom properties that override the default dark palette with
 * deep forest greens and blacks.
 *
 * The theme is opt-in and toggleable from Settings → Appearance.
 *
 * Usage:
 *   <ForbiddenForestTheme enabled={forbiddenForestEnabled}>
 *     {children}
 *   </ForbiddenForestTheme>
 */

import { cn } from "@/lib/utils";

export interface ForbiddenForestThemeProps {
  children: React.ReactNode;
  /** When true, applies the Forbidden Forest colour overrides */
  enabled?: boolean;
  className?: string;
}

export function ForbiddenForestTheme({
  children,
  enabled = false,
  className,
}: ForbiddenForestThemeProps) {
  return (
    <div
      data-theme={enabled ? "forbidden-forest" : undefined}
      className={cn(className)}
    >
      {enabled && (
        <style>{`
          [data-theme="forbidden-forest"] {
            --background:        5 10 5;
            --foreground:        200 230 200;
            --card:              8 16 8;
            --card-foreground:   200 230 200;
            --popover:           8 16 8;
            --popover-foreground:200 230 200;
            --primary:           80 160 80;
            --primary-foreground:5 10 5;
            --secondary:         15 30 15;
            --secondary-foreground:180 210 180;
            --muted:             12 22 12;
            --muted-foreground:  120 160 120;
            --accent:            18 40 18;
            --accent-foreground: 180 210 180;
            --destructive:       160 40 40;
            --border:            30 60 30;
            --input:             15 30 15;
            --ring:              80 160 80;
          }
        `}</style>
      )}
      {children}
    </div>
  );
}

/**
 * Hook that reads the forbidden-forest preference from localStorage.
 * Use this in the Settings page to wire the toggle.
 */
export const FORBIDDEN_FOREST_STORAGE_KEY =
  "archestra:theme:forbidden-forest" as const;

export function getForbiddenForestEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(FORBIDDEN_FOREST_STORAGE_KEY) === "true";
}

export function setForbiddenForestEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  if (enabled) {
    localStorage.setItem(FORBIDDEN_FOREST_STORAGE_KEY, "true");
  } else {
    localStorage.removeItem(FORBIDDEN_FOREST_STORAGE_KEY);
  }
}
