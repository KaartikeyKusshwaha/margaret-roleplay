"use client";
import { useEffect, useState } from "react";
import { speak, stopSpeaking, unlockAudio } from "../../lib/speech.ts";

interface Voice { id: string; name: string; about: string }
const SAMPLE = "Oh. Hello. Are you new? I've already had my shower, thank you.";

export default function Voices() {
  const [voices, setVoices] = useState<Voice[] | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState("");
  const [copied, setCopied] = useState("");
  useEffect(() => {
    fetch("/api/voices").then(async (r) => {
      const d = await r.json();
      if (r.ok) { setVoices(d.voices); setCurrent(d.current); } else setError(d.error);
    }).catch(() => setError("The voice list couldn't be loaded."));
    return stopSpeaking;
  }, []);
  const play = async (v: Voice) => {
    unlockAudio();
    setPlaying(v.id);
    const s = await speak(SAMPLE, "margaret", { mood: "guarded", voiceId: v.id });
    setError(s.provider === "deepgram" || (s.provider === "browser" && s.chars > 0) ? "Cartesia didn't answer, so that was a backup voice." : "");
    setPlaying((p) => (p === v.id ? "" : p));
  };
  return (
    <main className="page">
      <h1>Choose Margaret&apos;s voice</h1>
      <p>Each sample uses {SAMPLE.length} Cartesia credits. Copy the ID of the one you like into <code>CARTESIA_VOICE_ID</code> in <code>.env.local</code>, then restart the app.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {!voices && !error && <p>Loading voices…</p>}
      <ul className="voices">
        {voices?.map((v) => (
          <li key={v.id}>
            <div><strong>{v.name}</strong>{v.id === current && " (in use)"}<p>{v.about}</p></div>
            <button onClick={() => void play(v)}>{playing === v.id ? "Playing…" : "Play"}</button>
            <button onClick={() => void navigator.clipboard.writeText(v.id).then(() => setCopied(v.id))}>{copied === v.id ? "Copied" : "Copy ID"}</button>
          </li>
        ))}
      </ul>
    </main>
  );
}
