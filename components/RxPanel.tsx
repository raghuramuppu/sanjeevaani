"use client";
import type { Visit } from "@/lib/types";

// Phase 4 adds prescription dictation here.
export default function RxPanel({ visit }: { visit: Visit }) {
  return (
    <div className="rounded-lg border border-dashed border-gray-300 p-4 text-gray-500">
      Prescription dictation for #{visit.id} — coming in Phase 4.
    </div>
  );
}
