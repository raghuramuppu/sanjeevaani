"use client";
import { useRef } from "react";

export type MicState = "idle" | "listening" | "thinking" | "speaking" | "disabled";

/**
 * One huge mic button. Supports both:
 *  - push-to-talk: hold to speak, release to send
 *  - tap-to-toggle: tap once to start, tap again to stop
 */
export default function MicButton({
  state,
  onStart,
  onStop,
  label,
  size = "lg",
}: {
  state: MicState;
  onStart: () => void;
  onStop: () => void;
  label: string;
  size?: "lg" | "md";
}) {
  const downAt = useRef(0);
  const startedThisPress = useRef(false);
  const busy = state === "thinking" || state === "disabled";

  const press = () => {
    if (busy) return;
    downAt.current = Date.now();
    if (state === "listening") {
      startedThisPress.current = false;
      onStop();
    } else {
      startedThisPress.current = true;
      onStart();
    }
  };
  const release = () => {
    // Held for a while -> push-to-talk: stop on release. Short tap -> keep listening.
    if (startedThisPress.current && Date.now() - downAt.current > 700) {
      startedThisPress.current = false;
      onStop();
    }
  };

  const dim = size === "lg" ? "h-52 w-52 text-7xl" : "h-36 w-36 text-5xl";
  const color =
    state === "listening"
      ? "bg-red-600 ring-8 ring-red-300 animate-pulse"
      : busy
        ? "bg-gray-400"
        : state === "speaking"
          ? "bg-blue-500"
          : "bg-blue-700 active:bg-blue-800";

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={state === "listening"}
      disabled={busy}
      onPointerDown={(e) => {
        e.preventDefault();
        try {
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        } catch {
          /* no active pointer (e.g. synthetic event) — capture is optional */
        }
        press();
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          press();
        }
      }}
      onContextMenu={(e) => e.preventDefault()}
      className={`${dim} ${color} shrink-0 select-none touch-none rounded-full text-white shadow-xl transition-colors focus:outline-none focus-visible:ring-8 focus-visible:ring-yellow-400`}
    >
      {state === "thinking" ? "⏳" : state === "listening" ? "⏹" : "🎤"}
    </button>
  );
}
