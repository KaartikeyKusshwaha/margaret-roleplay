"use client";
import { useEffect, useRef } from "react";
import { loudness } from "../lib/sound.ts";
import type { Mood } from "../lib/types.ts";

export type Activity = "idle" | "listening" | "thinking" | "speaking";

const FACE: Record<Mood, { mouth: string; left: string; right: string }> = {
  calm: { mouth: "M88 139q12 6 24 0", left: "M70 98q9-5 18-2", right: "M112 96q9-3 18 2" },
  content: { mouth: "M84 136q16 14 32 0", left: "M70 96q9-7 18-3", right: "M112 93q9-4 18 3" },
  guarded: { mouth: "M88 141q12 0 24 0", left: "M70 97q9-3 18 1", right: "M112 98q9-4 18-1" },
  anxious: { mouth: "M89 143q11-7 22 0", left: "M70 101q8-9 18-9", right: "M112 92q10 0 18 9" },
  annoyed: { mouth: "M87 144q13-9 26 0", left: "M70 94q9 0 18 7", right: "M112 101q9-7 18-7" },
  sad: { mouth: "M88 144q12-8 24 0", left: "M70 102q8-8 18-8", right: "M112 94q10 0 18 8" },
};

/** Feeds live loudness to CSS as --level, without re-rendering React sixty times a second. */
export function useLevel<T extends HTMLElement>(activity: Activity) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || (activity !== "listening" && activity !== "speaking") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0, smooth = 0;
    const tick = (t: number) => {
      // The browser's own voice can't be measured, so imitate the rhythm of speech.
      const real = loudness(activity === "listening" ? "mic" : "voice");
      const now = real || (activity === "speaking" ? 0.3 + 0.3 * Math.abs(Math.sin(t / 95)) * Math.abs(Math.sin(t / 410)) : 0);
      smooth += (now - smooth) * (now > smooth ? 0.5 : 0.18);
      el.style.setProperty("--level", smooth.toFixed(3));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); el.style.setProperty("--level", "0"); };
  }, [activity]);
  return ref;
}

export function Portrait({ mood, activity = "idle" }: { mood: Mood; activity?: Activity }) {
  const f = FACE[mood];
  const ref = useLevel<HTMLDivElement>(activity);
  return (
    <div ref={ref} className={`portrait ${activity}`}>
      <span className="ring" /><span className="ring second" />
      <svg viewBox="0 0 200 200" role="img" aria-label={`Margaret, looking ${mood}`}>
        <clipPath id="frame"><circle cx="100" cy="100" r="98" /></clipPath>
        <g clipPath="url(#frame)">
          <rect width="200" height="200" fill="#cfd9e6" />
          <path d="M30 0h62v84H30z" fill="#eaf1f7" /><path d="M61 0v84M30 40h62" stroke="#b4c2d3" strokeWidth="4" />
          <g className="body">
            <path d="M22 210c2-46 34-58 78-58s76 12 78 58z" fill="#6d5a97" />
            <path d="M80 150h40l-20 34z" fill="#f4eee6" />
            <path d="M86 138h28v18q-14 12-28 0z" fill="#dfb59e" />
          </g>
          <g className="head">
            <circle cx="100" cy="38" r="20" fill="#dcdbe0" />
            <path d="M52 108c-6-46 20-66 48-66s54 20 48 66z" fill="#e6e5e9" />
            <ellipse cx="100" cy="110" rx="41" ry="45" fill="#efc9b3" />
            <path d="M59 98c4-30 22-40 41-40s37 10 41 40c-12-20-24-27-41-27s-29 7-41 27z" fill="#e6e5e9" />
            <circle cx="75" cy="127" r="8" fill="#e6ab98" opacity=".6" /><circle cx="125" cy="127" r="8" fill="#e6ab98" opacity=".6" />
            <g className="brows" fill="none" stroke="#a9a5b0" strokeLinecap="round" strokeWidth="3">
              <path className="morph" d={f.left} /><path className="morph" d={f.right} />
            </g>
            <g className="eyes" fill="#332b40"><circle cx="80" cy="113" r="3.2" /><circle cx="120" cy="113" r="3.2" /></g>
            <g fill="none" stroke="#4b3f5e" strokeLinecap="round" strokeWidth="2.5">
              <circle cx="80" cy="112" r="12" /><circle cx="120" cy="112" r="12" /><path d="M92 111q8-5 16 0" />
              <path d="M100 117q5 8-1 9" stroke="#c98f78" strokeWidth="3" />
            </g>
            <ellipse className="open-mouth" cx="100" cy="141" rx="9" ry="7" fill="#7c3a38" />
            <path className="mouth morph" d={f.mouth} fill="none" stroke="#9c4f4a" strokeLinecap="round" strokeWidth="3.5" />
          </g>
        </g>
      </svg>
      <span className="thought" aria-hidden="true"><i /><i /><i /></span>
    </div>
  );
}

/** Bars that follow the student's voice, ripple while she thinks, and follow hers when she speaks. */
export function Wave({ activity }: { activity: Activity }) {
  const ref = useLevel<HTMLDivElement>(activity);
  return <div ref={ref} className={`wave ${activity}`} aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</div>;
}
