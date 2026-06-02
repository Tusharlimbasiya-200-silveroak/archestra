"use client";

/**
 * SortingHatModal — renders the Sorting Hat's rhyming monologue token-by-token
 * as the sorting_hat_sort tool result streams into the chat.
 *
 * Usage: mount this modal on the first tool invocation per session and feed it
 * the text content from the sorting_hat_sort tool result. The modal auto-closes
 * when the monologue reaches its last token.
 */

import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type HogwartsHouse =
  | "gryffindor"
  | "slytherin"
  | "ravenclaw"
  | "hufflepuff";

export interface SortingHatModalProps {
  /** Full monologue text returned by sorting_hat_sort */
  monologue: string;
  /** The assigned house — controls accent colour */
  house: HogwartsHouse | null;
  /** Controls dialog visibility */
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const HOUSE_COLOURS: Record<HogwartsHouse, string> = {
  gryffindor: "text-red-500",
  slytherin: "text-green-500",
  ravenclaw: "text-blue-500",
  hufflepuff: "text-yellow-500",
};

const HOUSE_BG: Record<HogwartsHouse, string> = {
  gryffindor: "border-red-500/30 bg-red-500/5",
  slytherin: "border-green-500/30 bg-green-500/5",
  ravenclaw: "border-blue-500/30 bg-blue-500/5",
  hufflepuff: "border-yellow-500/30 bg-yellow-500/5",
};

/**
 * Simulate token-by-token reveal of the monologue text.
 * Splits on word boundaries and schedules a 40 ms interval per token.
 */
function useTokenStream(text: string, active: boolean) {
  const [displayed, setDisplayed] = useState("");
  const indexRef = useRef(0);

  useEffect(() => {
    if (!active) {
      setDisplayed("");
      indexRef.current = 0;
      return;
    }

    const words = text.split(" ");
    indexRef.current = 0;
    setDisplayed("");

    const interval = setInterval(() => {
      indexRef.current += 1;
      setDisplayed(words.slice(0, indexRef.current).join(" "));
      if (indexRef.current >= words.length) {
        clearInterval(interval);
      }
    }, 40);

    return () => clearInterval(interval);
  }, [text, active]);

  return displayed;
}

export function SortingHatModal({
  monologue,
  house,
  open,
  onOpenChange,
}: SortingHatModalProps) {
  const displayed = useTokenStream(monologue, open);
  const houseClass = house ? HOUSE_COLOURS[house] : "text-foreground";
  const bgClass = house ? HOUSE_BG[house] : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "max-w-md border",
          bgClass,
        )}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="text-2xl" role="img" aria-label="Sorting Hat">
              🎩
            </span>
            <span>The Sorting Hat</span>
          </DialogTitle>
        </DialogHeader>

        {/* Monologue text — streams token-by-token */}
        <div className="min-h-[120px] whitespace-pre-wrap text-sm leading-relaxed font-mono">
          {displayed}
          {displayed.length < monologue.length && (
            <span className="animate-pulse">▌</span>
          )}
        </div>

        {/* House badge — appears once monologue completes */}
        {displayed.length >= monologue.length && house && (
          <div
            className={cn(
              "mt-2 text-center text-lg font-bold tracking-widest uppercase",
              houseClass,
            )}
          >
            {house}!
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
