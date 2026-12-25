"use client";
import { hushRoom, meterMic, meterVoice, openSound } from "./sound.ts";
import type { Mood } from "./types.ts";

export type Speaker = "margaret" | "coach";
export interface Spoken { provider: "cartesia" | "deepgram" | "browser"; chars: number }

let audio: HTMLAudioElement | null = null;
let stopCurrent: (() => void) | null = null;

// 44 bytes of WAV header and no sound: playing it on a click lets later replies play without one.
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

export function unlockAudio() {
  openSound();
  audio ??= new Audio();
  audio.src = SILENCE;
  audio.play().catch(() => {});
}

export function stopSpeaking() {
  stopCurrent?.();
}

function browserSpeak(text: string, speaker: Speaker): Promise<void> {
  if (!("speechSynthesis" in window)) return Promise.resolve();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    const voices = speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en"));
    const female = voices.filter((v) => /female|hazel|susan|libby|sonia|maisie|zira|catherine|natasha|samantha|karen/i.test(v.name));
    const male = voices.filter((v) => /\bmale|george|ryan|thomas|david|mark|james|william|daniel/i.test(v.name));
    u.voice = (speaker === "margaret" ? female[0] : male[0]) ?? voices[0] ?? null;
    u.rate = speaker === "margaret" ? 0.85 : 1;
    u.pitch = speaker === "margaret" ? 0.9 : 1;
    // Some browsers never fire "end", so don't wait forever.
    const timer = setTimeout(done, 4000 + text.length * 110);
    function done() {
      clearTimeout(timer);
      stopCurrent = null;
      resolve();
    }
    u.onend = u.onerror = done;
    stopCurrent = () => { speechSynthesis.cancel(); done(); };
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  });
}

/** Speaks a line and resolves when it finishes or is interrupted. */
export async function speak(text: string, speaker: Speaker, opts: { mood?: Mood; saveCredits?: boolean; voiceId?: string; onStart?: () => void } = {}): Promise<Spoken> {
  stopSpeaking();
  if (!opts.saveCredits) {
    const abort = new AbortController();
    let cancelled = false;
    stopCurrent = () => { cancelled = true; abort.abort(); };
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, speaker, mood: opts.mood, voiceId: opts.voiceId }),
        signal: abort.signal,
      });
      if (res.ok) {
        const provider = res.headers.get("X-Voice-Provider") === "deepgram" ? "deepgram" : "cartesia";
        const url = URL.createObjectURL(await res.blob());
        audio ??= new Audio();
        const el = audio;
        const played = await new Promise<boolean>((resolve) => {
          const finish = (ok: boolean) => { el.onended = el.onerror = null; el.pause(); stopCurrent = null; resolve(ok); };
          el.onended = () => finish(true);
          el.onerror = () => finish(false);
          stopCurrent = () => finish(true);
          el.src = url;
          meterVoice(el);
          el.play().then(opts.onStart, () => finish(false));
        });
        URL.revokeObjectURL(url);
        if (played) return { provider, chars: text.length };
      }
    } catch {
      if (cancelled) return { provider: "browser", chars: 0 };
    }
  }
  opts.onStart?.();
  await browserSpeak(text, speaker);
  return { provider: "browser", chars: 0 };
}

export interface Recording { blob: Blob; seconds: number }

const warm = () => void fetch("/api/warm", { method: "POST" }).catch(() => {});

export async function startRecording(): Promise<{ stop: () => Promise<Recording>; cancel: () => void }> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const type = ["audio/webm;codecs=opus", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 48_000 } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const started = performance.now();
  hushRoom(true);
  warm();
  const keepWarm = setInterval(warm, 3000);
  meterMic(stream);
  rec.start();
  const release = () => {
    clearInterval(keepWarm);
    meterMic(null);
    hushRoom(false);
    stream.getTracks().forEach((t) => t.stop());
  };
  return {
    stop: () =>
      new Promise((resolve) => {
        rec.onstop = () => {
          release();
          resolve({ blob: new Blob(chunks, { type: rec.mimeType }), seconds: (performance.now() - started) / 1000 });
        };
        // People let go of the button on their last word, so keep listening a moment longer.
        setTimeout(() => rec.stop(), 180);
      }),
    cancel: () => { rec.onstop = null; if (rec.state !== "inactive") rec.stop(); release(); },
  };
}
