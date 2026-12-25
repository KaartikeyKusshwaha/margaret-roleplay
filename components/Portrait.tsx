"use client";
import { useEffect, useRef, useState } from "react";
import { loudness } from "../lib/sound.ts";
import type { Mood } from "../lib/types.ts";

export type Activity = "idle" | "listening" | "thinking" | "speaking";

const FACE: Record<Mood, { mouth: string; left: string; right: string; lid: number }> = {
  calm: { mouth: "M88 138q12 7 24 0", left: "M69 95q9-6 20-2", right: "M111 93q11-4 20 2", lid: 0 },
  content: { mouth: "M83 135q17 16 34 0", left: "M69 93q9-8 20-4", right: "M111 89q11-4 20 4", lid: 1 },
  guarded: { mouth: "M88 141q12-1 24-1", left: "M69 95q9-3 20 2", right: "M111 97q11-5 20-2", lid: 2 },
  anxious: { mouth: "M89 143q11-7 22 0", left: "M69 99q9-9 20-10", right: "M111 89q11 1 20 10", lid: -1 },
  annoyed: { mouth: "M86 144q14-9 28 0", left: "M69 92q11 1 21 9", right: "M110 101q10-8 21-9", lid: 3 },
  sad: { mouth: "M88 144q12-8 24 0", left: "M69 100q9-8 20-9", right: "M111 91q11 1 20 9", lid: 2 },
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

function Rose({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle r="13" fill="#c4506c" /><circle cx="-4" cy="-3" r="8" fill="#d96f86" /><path d="M-5-3a5 5 0 1 1 5 5" fill="none" stroke="#a23a56" strokeWidth="2.2" strokeLinecap="round" />
    </g>
  );
}

/** Everything around her comes from her story: dressmaking, Arthur's bus, Biscuit the cat, roses and lavender, strong tea. */
function Furniture() {
  return (
    <>
      <rect width="1200" height="460" fill="#a9cbc2" />
      <rect width="1200" height="460" fill="url(#paper)" />
      <rect y="392" width="1200" height="68" fill="#8d5f45" /><rect y="380" width="1200" height="14" fill="#f3efe4" />
      <g className="window">
        <rect x="232" y="24" width="196" height="250" rx="5" fill="#f8f5ec" />
        <rect x="244" y="36" width="172" height="226" fill="url(#sky)" />
        <circle cx="376" cy="80" r="20" fill="#fff3c4" />
        <path d="M244 212q48-34 92-12t80-10v72H244z" fill="#86b37d" /><path d="M244 236q60-20 172-4v30H244z" fill="#5f9466" />
        <g stroke="#8a74bd" strokeWidth="5" strokeLinecap="round"><path d="M262 250v-22M274 252v-28M286 252v-20M392 250v-24M404 252v-18" /></g>
        <path d="M330 36v226M244 146h172" stroke="#f8f5ec" strokeWidth="8" />
        <path d="M214 14h70q4 130-34 270h-36z" fill="#e7a9a4" /><path d="M446 14h-70q-4 130 34 270h36z" fill="#e7a9a4" />
        <g stroke="#cf8583" strokeWidth="3" fill="none"><path d="M236 14q2 140-8 268M260 14q2 130-18 268M424 14q-2 140 8 268M400 14q-2 130 18 268" /></g>
        <path d="M200 14h260" stroke="#7a4d38" strokeWidth="9" strokeLinecap="round" />
      </g>
      <g className="bus" transform="translate(776 44)">
        <rect width="118" height="88" rx="4" fill="#6f4632" /><rect x="8" y="8" width="102" height="72" fill="#f6eeda" />
        <rect x="21" y="22" width="76" height="42" rx="6" fill="#c23b3b" /><path d="M21 43h76" stroke="#f6eeda" strokeWidth="4" />
        <g fill="#cfe5ee"><path d="M28 28h13v10H28zM45 28h13v10H45zM62 28h13v10H62zM79 28h12v10H79zM28 48h13v8H28zM45 48h13v8H45z" /></g>
        <circle cx="37" cy="65" r="6" fill="#33293f" /><circle cx="81" cy="65" r="6" fill="#33293f" />
      </g>
      <g transform="translate(812 156)">
        <ellipse cx="42" cy="48" rx="42" ry="48" fill="#c79a45" /><ellipse cx="42" cy="48" rx="34" ry="40" fill="#e6efe2" />
        <path d="M14 78q4-26 28-26t28 26q-12 10-28 10T14 78z" fill="#d9843b" />
        <path d="M22 26l4-14 11 9h10l11-9 4 14q3 26-20 27-23-1-20-27z" fill="#e39347" />
        <path d="M36 21v7M42 20v9M48 21v7" stroke="#b9642a" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="33" cy="34" r="2.6" fill="#33293f" /><circle cx="51" cy="34" r="2.6" fill="#33293f" /><path d="M37 42q5 5 10 0M42 39v3" fill="none" stroke="#7c3f22" strokeWidth="2" strokeLinecap="round" />
      </g>
      <g transform="translate(968 62)">
        <rect width="92" height="176" rx="8" fill="#7a4d38" /><circle cx="46" cy="46" r="34" fill="#faf5e6" /><g stroke="#33293f" strokeLinecap="round"><path d="M46 46V24" strokeWidth="3" /><path d="M46 46l15 9" strokeWidth="4" /></g>
        <rect x="24" y="92" width="44" height="72" fill="#54321f" /><g className="pendulum"><path d="M46 92v46" stroke="#d9b65c" strokeWidth="3" /><circle cx="46" cy="144" r="10" fill="#d9b65c" /></g>
      </g>
      <g transform="translate(20 226)">
        <rect y="104" width="190" height="12" rx="3" fill="#7a4d38" /><path d="M14 116v90M176 116v90" stroke="#7a4d38" strokeWidth="10" />
        <path d="M30 104V90h128v14zM44 90V44q0-14 16-14h70q22 0 22 22v38h-26V58H70v32z" fill="#2f3a4a" /><circle cx="158" cy="56" r="17" fill="none" stroke="#2f3a4a" strokeWidth="7" /><path d="M57 58v26" stroke="#c9ccd4" strokeWidth="4" />
        <path d="M34 88q44 12 60 2t60 8l12 34q-60-8-128 0z" fill="#d98aa0" /><g fill="#f7dbe2"><circle cx="66" cy="106" r="4" /><circle cx="96" cy="112" r="4" /><circle cx="126" cy="104" r="4" /></g>
      </g>
    </>
  );
}

function Table() {
  return (
    <g transform="translate(790 300)">
      <ellipse cx="70" cy="42" rx="84" ry="15" fill="#9a6748" /><path d="M66 50h10v112H66z" fill="#7a4d38" />
      <path d="M-4 46q24 16 74 16t74-16v14q-12 12-24 4-12 14-26 4-12 12-26 2-14 10-26 0-14 8-24-4-12 6-22-6z" fill="#fffaf0" />
      <path d="M12 12h42q-2 28-21 28T12 12z" fill="#fff" /><path d="M53 17q13-2 11 8t-15 7" fill="none" stroke="#fff" strokeWidth="5" /><ellipse cx="33" cy="12" rx="21" ry="4.5" fill="#9a5a2c" /><path d="M18 22q15 8 30 0" stroke="#c4506c" strokeWidth="3" fill="none" /><ellipse cx="33" cy="41" rx="28" ry="5" fill="#e9e4ee" />
      <g className="steam" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round"><path d="M26 2q-7-10 0-19t0-18" /><path d="M41 2q-7-10 0-19t0-18" /></g>
      <path d="M94 10h32l-4 32h-24z" fill="#5a86a8" /><g stroke="#4d7f56" strokeWidth="4" fill="none"><path d="M104 12Q98-8 92-20M112 12V-26M119 12q4-20 12-28" /></g>
      <Rose x={91} y={-26} /><Rose x={112} y={-38} s={1.1} /><Rose x={134} y={-22} s={0.95} />
    </g>
  );
}

/**
 * Margaret in her room. The light follows her mood. With `onTouch`, her face
 * can be pressed, and she won't like it.
 */
export function Room({ mood, activity = "idle", onTouch }: { mood: Mood; activity?: Activity; onTouch?: () => void }) {
  const f = FACE[mood];
  const ref = useLevel<HTMLDivElement>(activity);
  const [flinch, setFlinch] = useState(0);
  const crossed = mood === "annoyed" || mood === "guarded";
  const touch = () => { setFlinch((n) => n + 1); onTouch?.(); };
  return (
    <div ref={ref} className={`room ${activity} mood-${mood}`}>
      <svg viewBox="0 0 1200 460" preserveAspectRatio="xMidYMid slice" role={onTouch ? "group" : "img"} aria-label={`Margaret in her armchair, looking ${mood}`}>
        <defs>
          <linearGradient id="sky" x2="0" y2="1"><stop stopColor="#8fc6e6" /><stop offset="1" stopColor="#e3f2f3" /></linearGradient>
          <linearGradient id="beam" x2="1" y2="1"><stop stopColor="#fff2c2" stopOpacity=".65" /><stop offset="1" stopColor="#fff2c2" stopOpacity="0" /></linearGradient>
          <pattern id="paper" width="64" height="72" patternUnits="userSpaceOnUse">
            <g id="sprig" fill="none" stroke="#8fb8ad" strokeWidth="2" strokeLinecap="round"><path d="M16 34V14M16 26l-6-5M16 26l6-5" /></g>
            <g fill="#9c8fc4" opacity=".75"><circle cx="16" cy="11" r="2.6" /><circle cx="13" cy="15" r="2.2" /><circle cx="19" cy="15" r="2.2" /></g>
            <use href="#sprig" x="32" y="36" /><g fill="#d88c9b" opacity=".75"><circle cx="48" cy="47" r="3.4" /></g>
          </pattern>
          <pattern id="knit" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 2l5 4 5-4" fill="none" stroke="#5b2f68" strokeWidth="1.5" opacity=".5" /></pattern>
        </defs>
        <Furniture />
        <path className="beam" d="M250 40h164l330 420H410z" fill="url(#beam)" />
        <g>
          <path d="M452 470V206q0-108 148-108t148 108v264z" fill="#d79a35" /><path d="M474 470V216q0-94 126-94t126 94v254z" fill="#e6b252" />
          <g fill="#c48424"><circle cx="530" cy="190" r="5" /><circle cx="670" cy="190" r="5" /><circle cx="508" cy="260" r="5" /><circle cx="692" cy="260" r="5" /></g>
        </g>
        <g transform="translate(460 66) scale(1.4)">
          <g className="body">
            <path id="cardigan" d="M26 300C22 214 40 170 80 160h40c40 10 58 54 54 140z" fill="#7c4a8c" /><path d="M26 300C22 214 40 170 80 160h40c40 10 58 54 54 140z" fill="url(#knit)" />
            <path d="M78 159l22 62 22-62z" fill="#fdf8ef" /><path d="M85 138h30v24q-15 14-30 0z" fill="#dcae95" />
            <path d="M82 158q-8 10-3 20 12 0 21-12 9 12 21 12 5-10-3-20-18 16-36 0z" fill="#fff" stroke="#e4d9e6" strokeWidth="1.5" />
            <path d="M100 221v80" stroke="#5b2f68" strokeWidth="2" />
            <Rose x={62} y={190} s={0.55} />
          </g>
          <g className={`arms ${crossed ? "" : "shown"}`}>
            <path d="M42 198q-14 46 42 48M158 198q14 46-42 48" fill="none" stroke="#6c3d7c" strokeWidth="27" strokeLinecap="round" />
            <path d="M78 246h8M114 246h8" stroke="#f3dfe9" strokeWidth="25" /><ellipse cx="95" cy="246" rx="13" ry="11" fill="#efc7ae" /><ellipse cx="106" cy="247" rx="13" ry="11" fill="#e8bba1" /><path d="M99 243l13 1M99 249l13 1" stroke="#cc9779" strokeWidth="1.6" strokeLinecap="round" />
          </g>
          <g className={`arms ${crossed ? "shown" : ""}`}>
            <path d="M158 196q18 44-22 46l-62-6" fill="none" stroke="#6c3d7c" strokeWidth="26" strokeLinecap="round" /><ellipse cx="62" cy="234" rx="11" ry="9" fill="#e8bba1" />
            <path d="M42 196q-18 46 22 50l64-10" fill="none" stroke="#8a569a" strokeWidth="26" strokeLinecap="round" /><path d="M124 237l7-1" stroke="#f3dfe9" strokeWidth="24" /><ellipse cx="142" cy="233" rx="11" ry="9" fill="#efc7ae" />
          </g>
          <g key={flinch} className={flinch ? "flinch" : undefined}>
            <g className="head">
              <g fill="#d9d6e0"><circle cx="100" cy="28" r="21" /><path d="M86 22q14-12 28 2M84 31q16-8 32 2" fill="none" stroke="#bdb8c9" strokeWidth="2.5" strokeLinecap="round" /></g>
              <g fill="#e9e7ee"><circle cx="58" cy="92" r="17" /><circle cx="142" cy="92" r="17" /><circle cx="64" cy="68" r="19" /><circle cx="136" cy="68" r="19" /><circle cx="84" cy="54" r="20" /><circle cx="116" cy="54" r="20" /></g>
              <ellipse cx="59" cy="116" rx="7" ry="10" fill="#e8bba1" /><ellipse cx="141" cy="116" rx="7" ry="10" fill="#e8bba1" /><circle cx="58" cy="128" r="4" fill="#fffdf6" stroke="#d8cfc0" /><circle cx="142" cy="128" r="4" fill="#fffdf6" stroke="#d8cfc0" />
              <path d="M60 104c0-28 16-42 40-42s40 14 40 42c0 34-18 53-40 53s-40-19-40-53z" fill="#f2cdb6" />
              <path d="M58 100c2-30 18-42 42-42s40 12 42 42c-8-16-18-23-30-25-8 7-28 9-37 4-8 4-13 11-17 21z" fill="#e9e7ee" />
              <path d="M66 70q12-14 30-12M108 60q18 2 26 18M62 84q4-8 12-10" fill="none" stroke="#c9c5d4" strokeWidth="2.2" strokeLinecap="round" />
              <circle cx="74" cy="128" r="9.5" fill="#e98f8b" opacity=".5" /><circle cx="126" cy="128" r="9.5" fill="#e98f8b" opacity=".5" />
              <g fill="none" stroke="#d3a088" strokeWidth="1.5" strokeLinecap="round"><path d="M88 83q12-4 24 0M81 129q-3 7 0 12M119 129q3 7 0 12M63 113l-3-3M63 118h-4M137 113l3-3M137 118h4M92 151q8 3 16 0" /></g>
              <g className="brows" fill="none" stroke="#a8a2b5" strokeLinecap="round" strokeWidth="4"><path className="morph" d={f.left} /><path className="morph" d={f.right} /></g>
              <g className="eyes">
                <ellipse cx="80" cy="111" rx="7.5" ry="5.8" fill="#fff" /><ellipse cx="120" cy="111" rx="7.5" ry="5.8" fill="#fff" />
                <g className="iris"><g fill="#5689a6"><circle cx="80" cy="111" r="4.4" /><circle cx="120" cy="111" r="4.4" /></g><g fill="#2b1f38"><circle cx="80" cy="111" r="2.3" /><circle cx="120" cy="111" r="2.3" /></g><g fill="#fff"><circle cx="81.6" cy="109.4" r="1.2" /><circle cx="121.6" cy="109.4" r="1.2" /></g></g>
                <g className="lids" style={{ transform: `translateY(${f.lid}px)` }} fill="none" stroke="#8a5f55" strokeWidth="2.4" strokeLinecap="round"><path d="M71.5 109q8.5-8 17 0M111.5 109q8.5-8 17 0" /></g>
              </g>
              <g fill="#ffffff22" stroke="#a8324f" strokeWidth="3"><rect x="66" y="99" width="28" height="24" rx="11" /><rect x="106" y="99" width="28" height="24" rx="11" /><path d="M94 109q6-5 12 0" fill="none" /></g>
              <path d="M100 113q-1 8-5 12 5 5 11 1" fill="none" stroke="#cf9277" strokeWidth="2.6" strokeLinecap="round" />
              <g className="open-mouth"><ellipse cx="100" cy="140" rx="10" ry="8" fill="#6d2530" /><ellipse cx="100" cy="145" rx="6" ry="3" fill="#d9707b" /><path d="M92 135.5q8-3 16 0v2H92z" fill="#fff" /></g>
              <path className="mouth morph" d={f.mouth} fill="none" stroke="#b8475a" strokeLinecap="round" strokeWidth="4" />
              {onTouch && (
                <ellipse
                  className="touch" cx="100" cy="106" rx="45" ry="52" fill="transparent" role="button" tabIndex={0} aria-label="Touch Margaret's face"
                  onClick={touch} onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); touch(); } }}
                ><title>Touch Margaret&apos;s face</title></ellipse>
              )}
            </g>
          </g>
        </g>
        <path d="M420 470v-92q0-28 30-28t30 28v92zM720 470v-92q0-28 30-28t30 28v92z" fill="#c98a28" /><path d="M430 382q0-22 20-22t20 22M730 382q0-22 20-22t20 22" fill="none" stroke="#efc470" strokeWidth="4" />
        <Table />
      </svg>
      <span className="light" />
      <span className="thought" aria-hidden="true"><i /><i /><i /></span>
    </div>
  );
}

/** Her front door: the way in, and what swings open when the student knocks. */
export function Door({ opening = false }: { opening?: boolean }) {
  return (
    <div className={`door ${opening ? "opening" : ""}`} aria-hidden="true">
      <svg viewBox="0 0 300 520">
        <rect width="300" height="520" rx="6" fill="#f6f1e4" /><rect x="20" y="20" width="260" height="500" fill="#4a2b54" />
        <g className="leaf">
          <rect x="22" y="22" width="256" height="498" fill="#7c4a8c" />
          <g fill="#6c3d7c" stroke="#5b2f68" strokeWidth="3"><rect x="48" y="50" width="204" height="196" rx="4" /><rect x="48" y="312" width="92" height="180" rx="4" /><rect x="160" y="312" width="92" height="180" rx="4" /></g>
          <g transform="translate(150 146)">
            <circle r="62" fill="none" stroke="#5f9466" strokeWidth="18" /><circle r="62" fill="none" stroke="#86b37d" strokeWidth="9" strokeDasharray="7 9" />
            <g stroke="#b6a3dd" strokeWidth="6" strokeLinecap="round"><path d="M-58-32l-12-14M-66-8l-16-6M58-32l12-14M66-8l16-6M-40-52l-6-16M40-52l6-16" /></g>
            <Rose x={-34} y={52} s={1.2} /><Rose x={0} y={64} s={1.5} /><Rose x={34} y={52} s={1.2} />
          </g>
          <rect x="82" y="262" width="136" height="36" rx="6" fill="#f3d58a" stroke="#b98a2f" strokeWidth="2.5" /><text x="150" y="287" textAnchor="middle" fontSize="22" fill="#4a2b54">Margaret</text>
          <circle cx="254" cy="284" r="11" fill="#f3d58a" stroke="#b98a2f" strokeWidth="2.5" />
        </g>
      </svg>
    </div>
  );
}

/** Bars that follow the student's voice, ripple while she thinks, and follow hers when she speaks. */
export function Wave({ activity }: { activity: Activity }) {
  const ref = useLevel<HTMLDivElement>(activity);
  return <div ref={ref} className={`wave ${activity}`} aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</div>;
}
