"use client";
/** One shared audio graph: measures how loud the microphone and the voice are, and plays quiet room sound. */
let ctx: AudioContext | null = null;
let voice: AnalyserNode | null = null;
let mic: AnalyserNode | null = null;
let room: GainNode | null = null;
let stopRoom: (() => void) | null = null;

/** Must be called from a click, or browsers keep the audio paused. */
export function openSound(): AudioContext {
  ctx ??= new AudioContext();
  void ctx.resume();
  return ctx;
}

/** Routes the voice through a meter. If the audio graph isn't running, leaves it alone so it is still heard. */
export function meterVoice(el: HTMLAudioElement) {
  if (voice || ctx?.state !== "running") return;
  voice = ctx.createAnalyser();
  voice.fftSize = 512;
  ctx.createMediaElementSource(el).connect(voice).connect(ctx.destination);
}

export function meterMic(stream: MediaStream | null) {
  mic?.disconnect();
  mic = null;
  if (!stream || ctx?.state !== "running") return;
  mic = ctx.createAnalyser();
  mic.fftSize = 512;
  ctx.createMediaStreamSource(stream).connect(mic);
}

const samples = new Float32Array(512);
/** Loudness from 0 to 1, or null when there is nothing to measure. */
export function loudness(source: "mic" | "voice"): number | null {
  const node = source === "mic" ? mic : voice;
  if (!node) return null;
  node.getFloatTimeDomainData(samples);
  let sum = 0;
  for (const v of samples) sum += v * v;
  return Math.min(1, Math.sqrt(sum / samples.length) * 6);
}

const ROOM = 0.03; // very quiet: sits well under Margaret's voice

/** A care-home room made in code, so nothing to download or license: soft air, a wall clock, the odd distant cup. */
export function startRoom() {
  if (stopRoom) return;
  const c = openSound();
  const out = c.createGain();
  out.gain.setValueAtTime(0, c.currentTime);
  out.gain.linearRampToValueAtTime(ROOM, c.currentTime + 2);
  out.connect(c.destination);
  room = out;

  const buffer = c.createBuffer(1, c.sampleRate * 6, c.sampleRate);
  const d = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) d[i] = (last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02) * 3.5;
  // Blend the end into the start so the loop has no click.
  const fade = c.sampleRate / 2;
  for (let i = 0; i < fade; i++) d[d.length - fade + i] = d[d.length - fade + i] * (1 - i / fade) + d[i] * (i / fade);
  const air = c.createBufferSource();
  air.buffer = buffer;
  air.loop = true;
  air.loopStart = 0.5;
  const soft = c.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 480;
  air.connect(soft).connect(out);
  air.start();

  const ping = (freq: number, level: number, length: number) => {
    if (c.state !== "running") return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(level, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + length);
    o.connect(g).connect(out);
    o.start();
    o.stop(c.currentTime + length);
  };
  let tock = false;
  const clock = setInterval(() => ping((tock = !tock) ? 1900 : 1500, 0.35, 0.03), 1000);
  const cups = setInterval(() => { if (Math.random() < 0.35) { ping(2600, 0.3, 0.35); ping(3900, 0.15, 0.25); } }, 7000);

  stopRoom = () => {
    clearInterval(clock);
    clearInterval(cups);
    out.gain.cancelScheduledValues(c.currentTime);
    out.gain.setTargetAtTime(0, c.currentTime, 0.15);
    setTimeout(() => { air.stop(); out.disconnect(); }, 800);
    room = stopRoom = null;
  };
}

export function endRoom() {
  stopRoom?.();
}

/** Silences the room while the student talks, so it can't get into the recording. */
export function hushRoom(hush: boolean) {
  if (room && ctx) {
    room.gain.cancelScheduledValues(ctx.currentTime);
    room.gain.setTargetAtTime(hush ? 0 : ROOM, ctx.currentTime, hush ? 0.03 : 0.5);
  }
}
