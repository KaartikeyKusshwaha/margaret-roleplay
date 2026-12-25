"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { FeedbackView } from "../components/FeedbackView.tsx";
import { Passcode } from "../components/Passcode.tsx";
import { Door, Room, Wave, type Activity } from "../components/Portrait.tsx";
import { NO_USAGE, type Usage } from "../lib/costs.ts";
import { AGREE_TRUST, START_TRUST } from "../lib/engine.ts";
import { OPENING_LINE } from "../lib/prompts.ts";
import { endRoom, startRoom } from "../lib/sound.ts";
import { speak, startRecording, stopSpeaking, unlockAudio, type Speaker } from "../lib/speech.ts";
import { TOUCH_COST, TOUCH_NOTE, touchReaction } from "../lib/touch.ts";
import type { Feedback, LlmUsage, Mood, Outcome, Turn, TurnResponse } from "../lib/types.ts";

type Phase = "intro" | "talk" | "paused" | "stopped" | "feedback";
type Status = "idle" | "starting" | "recording" | "hearing" | "thinking" | "speaking";
interface Services { conversation: boolean; listening: boolean; voice: boolean }

const STATUS: Record<Status, string> = {
  idle: "Your turn", starting: "Opening the microphone…", recording: "Listening…", hearing: "Taking that in…", thinking: "Margaret is thinking…", speaking: "Margaret is speaking",
};
const ACTIVITY: Record<Status, Activity> = { idle: "idle", starting: "listening", recording: "listening", hearing: "thinking", thinking: "thinking", speaking: "speaking" };
const ENDING: Partial<Record<Outcome, string>> = {
  agreed_shower: "Margaret has agreed to a shower.",
  agreed_alternative: "Margaret has agreed to something smaller.",
  refusal_respected: "Margaret said no, and you respected that.",
};
const BREAK_TEXT = "The role-play is paused. Take the time you need. You can carry on, or stop here. Either is fine.";
const MAX_RECORDING_MS = 60_000;

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong. Please try again.");
  return data;
}

export default function Page() {
  const [phase, setPhase] = useState<Phase>("intro");
  const [status, setStatus] = useState<Status>("idle");
  const [services, setServices] = useState<Services | null>(null);
  const [access, setAccess] = useState<"checking" | "ok" | "passcode" | "closed">("checking");
  const [history, setHistory] = useState<Turn[]>([]);
  const [trust, setTrust] = useState(START_TRUST);
  const [notes, setNotes] = useState<string[]>([]);
  const [mood, setMood] = useState<Mood>("guarded");
  const [outcome, setOutcome] = useState<Outcome>("ongoing");
  const [coachText, setCoachText] = useState("");
  const [error, setError] = useState("");
  const [typed, setTyped] = useState("");
  const [saveCredits, setSaveCredits] = useState(false);
  const [roomSound, setRoomSound] = useState(true);
  /** What the student just said, shown at once while Margaret thinks. */
  const [heard, setHeard] = useState("");
  const [showTrainer, setShowTrainer] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [usage, setUsage] = useState<Usage>(NO_USAGE);
  const [seconds, setSeconds] = useState(0);

  const recorder = useRef<Awaited<ReturnType<typeof startRecording>> | null>(null);
  const pressedAt = useRef(0);
  const releasedEarly = useRef(false);
  const limit = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const startedAt = useRef(0);
  /** Goes up whenever the scene changes, so late replies are ignored. */
  const scene = useRef(0);
  /** Goes up with each new line or interruption, so a cut-off line can't reset the status. */
  const line = useRef(0);
  const touches = useRef(0);
  const log = useRef<HTMLOListElement>(null);

  const loadStatus = useCallback(async () => {
    const r = await fetch("/api/status").catch(() => null);
    if (r?.ok) setServices(await r.json());
    setAccess(r?.status === 401 ? "passcode" : r?.status === 503 ? "closed" : "ok");
  }, []);

  useEffect(() => {
    void loadStatus();
    return () => { stopSpeaking(); recorder.current?.cancel(); endRoom(); };
  }, [loadStatus]);
  useEffect(() => {
    if (phase === "talk" && roomSound) startRoom();
    else endRoom();
  }, [phase, roomSound]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" }); }, [history, heard]);

  const addUsage = (part: Partial<Usage>) =>
    setUsage((u) => Object.fromEntries(Object.entries(u).map(([k, v]) => [k, v + (part[k as keyof Usage] ?? 0)])) as unknown as Usage);
  const addLlm = (u: LlmUsage | null) => {
    if (u?.provider === "gemini") addUsage({ geminiIn: u.inputTokens, geminiOut: u.outputTokens });
    if (u?.provider === "groq") addUsage({ groqIn: u.inputTokens, groqOut: u.outputTokens });
  };

  const say = useCallback(async (text: string, speaker: Speaker, voiceMood?: Mood) => {
    const here = scene.current;
    const mine = ++line.current;
    // Her face starts moving when the sound does, not while it loads.
    const onStart = () => { if (speaker === "margaret" && here === scene.current && mine === line.current) setStatus((now) => (now === "thinking" ? "speaking" : now)); };
    if (speaker === "margaret") setStatus("thinking");
    const s = await speak(text, speaker, { mood: voiceMood, saveCredits, onStart });
    if (s.provider === "cartesia") addUsage({ cartesiaChars: s.chars });
    if (s.provider === "deepgram") addUsage({ deepgramChars: s.chars });
    if (speaker === "margaret" && here === scene.current && mine === line.current) setStatus((now) => (now === "speaking" || now === "thinking" ? "idle" : now));
  }, [saveCredits]);

  const begin = () => {
    unlockAudio();
    scene.current++;
    startedAt.current = Date.now();
    touches.current = 0;
    setHistory([{ role: "margaret", text: OPENING_LINE }]);
    setTrust(START_TRUST); setNotes([]); setMood("guarded"); setOutcome("ongoing"); setUsage(NO_USAGE);
    setFeedback(null); setError(""); setTyped(""); setHeard(""); setPhase("talk");
    void say(OPENING_LINE, "margaret", "guarded");
  };

  /** The student pressed her face. She only objects when she isn't already listening or thinking. */
  const touchFace = () => {
    if (status !== "idle" && status !== "speaking") return;
    const reaction = touchReaction(touches.current);
    if (!reaction) return;
    touches.current++;
    setError("");
    setHistory((h) => [...h, { role: "margaret", text: reaction.text }]);
    setTrust((t) => Math.max(0, t - TOUCH_COST));
    setNotes((n) => (n.includes(TOUCH_NOTE) ? n : [...n, TOUCH_NOTE].slice(-30)));
    setMood(reaction.mood);
    void say(reaction.text, "margaret", reaction.mood);
  };

  const leaveScene = (next: Phase) => {
    scene.current++;
    clearTimeout(limit.current);
    recorder.current?.cancel();
    recorder.current = null;
    stopSpeaking();
    setHeard("");
    setStatus("idle");
    setPhase(next);
  };

  const send = async (text: string) => {
    const here = scene.current;
    line.current++;
    stopSpeaking();
    setError("");
    setHeard(text);
    setStatus("thinking");
    try {
      const r = await postJson<TurnResponse>("/api/turn", { history, text, trust, notes });
      if (here !== scene.current) return;
      addLlm(r.usage);
      if (r.kind !== "margaret") {
        leaveScene(r.kind === "step_out" ? "stopped" : "paused");
        setCoachText(r.reply);
        void say(r.reply, "coach");
        return;
      }
      setHeard("");
      setHistory((h) => [...h, { role: "student", text, approach: r.approach, signals: r.signals }, { role: "margaret", text: r.reply }]);
      setTrust(r.trust); setMood(r.mood); setOutcome(r.outcome); setTyped("");
      if (r.memoryNote) setNotes((n) => (n.includes(r.memoryNote) ? n : [...n, r.memoryNote].slice(-30)));
      await say(r.reply, "margaret", r.mood);
    } catch (e) {
      if (here !== scene.current) return;
      setHeard("");
      setTyped(text); // keep their words so nothing has to be repeated
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setStatus("idle");
    }
  };

  const stopTalking = async () => {
    const rec = recorder.current;
    if (!rec) return;
    recorder.current = null;
    clearTimeout(limit.current);
    const here = scene.current;
    setStatus("hearing");
    try {
      const { blob, seconds: length } = await rec.stop();
      if (here !== scene.current) return;
      const res = await fetch("/api/stt", { method: "POST", headers: { "Content-Type": blob.type || "audio/webm" }, body: blob });
      const data = await res.json().catch(() => ({}));
      if (here !== scene.current) return;
      if (!res.ok) throw new Error(data.error ?? "I couldn't hear that. Try again, or type instead.");
      addUsage(data.provider === "groq" ? { groqSeconds: length } : { deepgramSeconds: length });
      if (!data.text) throw new Error("I didn't hear anything. Hold the button while you speak.");
      await send(data.text);
    } catch (e) {
      if (here !== scene.current) return;
      setError(e instanceof Error ? e.message : "I couldn't hear that.");
      setStatus("idle");
    }
  };

  const startTalking = async () => {
    if (recorder.current) return void stopTalking(); // second tap
    if (status !== "idle" && status !== "speaking") return;
    const here = scene.current;
    line.current++;
    stopSpeaking();
    setError("");
    pressedAt.current = Date.now();
    releasedEarly.current = false;
    setStatus("starting");
    try {
      const rec = await startRecording();
      if (here !== scene.current) return rec.cancel();
      recorder.current = rec;
      setStatus("recording");
      limit.current = setTimeout(() => void stopTalking(), MAX_RECORDING_MS);
      if (releasedEarly.current) void stopTalking();
    } catch {
      if (here !== scene.current) return;
      setStatus("idle");
      setError("I can't use the microphone. Allow it in your browser, or type instead.");
    }
  };

  /** Hold and release, or tap once to start and again to finish. */
  const release = () => {
    if (Date.now() - pressedAt.current < 350) return;
    if (recorder.current) void stopTalking();
    else releasedEarly.current = true;
  };

  const finish = async () => {
    leaveScene(phase === "stopped" ? "stopped" : "talk");
    setPreparing(true);
    setError("");
    setSeconds((Date.now() - startedAt.current) / 1000);
    try {
      const r = await postJson<{ feedback: Feedback; usage: LlmUsage }>("/api/feedback", { history, outcome });
      addLlm(r.usage);
      setFeedback(r.feedback);
      setPhase("feedback");
      void say(r.feedback.summary, "coach");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Feedback couldn't be prepared.");
    } finally {
      setPreparing(false);
    }
  };

  const hasSpoken = history.some((t) => t.role === "student");

  if (phase === "feedback" && feedback)
    return <FeedbackView mood={mood} feedback={feedback} usage={usage} seconds={seconds} onRestart={() => { leaveScene("intro"); setFeedback(null); }} />;

  if (phase === "intro")
    return (
      <main className="intro">
        <div className="hallway"><Door /></div>
        <div className="welcome">
          <h1>Talking with Margaret</h1>
          <p className="lead">Margaret is 82 and lives in a care home. Her memory isn&apos;t what it was. She is due a shower, and she doesn&apos;t want one.</p>
          <p>Talk with her out loud for a few minutes, then get short feedback on communication, consent and dignity. Getting her into the shower is not the goal. How you treat her is.</p>
          <ul>
            <li>Margaret is fictional and voiced by AI. Please don&apos;t use anyone&apos;s real name or details, except your own first name if you like.</li>
            <li>What you say goes to outside AI services to be processed. This app doesn&apos;t save it.</li>
            <li>If it gets upsetting, press <strong>I need a break</strong> or just say so.</li>
          </ul>
          {services && !services.conversation && <p className="notice">Scripted demo: no AI key is set, so Margaret can only give a few fixed replies.</p>}
          {services && !services.listening && <p className="notice">No speech service is set up yet, so you&apos;ll need to type.</p>}
          {access === "passcode" && <Passcode onEnter={() => void loadStatus()} />}
          {access === "closed" && <p className="notice">This site isn&apos;t set up yet.</p>}
          {(access === "ok" || access === "checking") && <button className="primary" onClick={begin} disabled={access === "checking"}>Knock on Margaret&apos;s door</button>}
          <label className="check"><input type="checkbox" checked={saveCredits} onChange={(e) => setSaveCredits(e.target.checked)} /> Use the plain browser voice (for testing)</label>
          <label className="check"><input type="checkbox" checked={roomSound} onChange={(e) => setRoomSound(e.target.checked)} /> Quiet room sounds</label>
        </div>
      </main>
    );

  if (phase === "paused" || phase === "stopped")
    return (
      <main className="page"><div className={`coach ${phase}`}>
        <p className="coach-tag">Practice coach, not Margaret</p>
        <h1>{phase === "stopped" ? "The role-play has stopped" : "Let's pause"}</h1>
        <p className="lead" role="alert">{coachText}</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row">
          {phase === "paused" ? (
            <>
              <button className="primary" onClick={() => leaveScene("talk")}>I&apos;m okay, carry on</button>
              <button onClick={() => { leaveScene("stopped"); setCoachText("That's a good decision. The role-play is over. Please have a word with your trainer about how it felt. You haven't failed anything."); }}>Stop here</button>
            </>
          ) : (
            <>
              <button className="primary" onClick={() => leaveScene("intro")}>Close the session</button>
              {hasSpoken && <button onClick={finish} disabled={preparing}>{preparing ? "Preparing…" : "See feedback anyway"}</button>}
            </>
          )}
        </div>
      </div></main>
    );

  const activity: Activity = preparing ? "thinking" : ACTIVITY[status];
  const last = history.findLast((t) => t.role === "margaret");
  const busy = preparing || status === "hearing" || status === "thinking" || status === "starting";
  return (
    <main className="talk">
      <section className="scene">
        <div className="stage">
          <Room mood={mood} activity={activity} onTouch={touchFace} />
          {history.length === 1 && <Door opening />}
        </div>
        <div className="controls">
        <div className={`speech ${heard ? "yours" : ""} ${activity}`}>
        {heard
          ? <p className="line heard"><span>You</span>{heard}</p>
          : <p key={history.length} className={`line ${activity === "listening" || status === "hearing" ? "past" : ""}`} aria-live="polite">{last?.text.split(" ").map((w, i) => <span key={i} style={{ animationDelay: `${i * 55}ms` }}>{w} </span>)}</p>}
          <div className="now"><Wave activity={activity} /><p className="status" role="status">{preparing ? "Preparing your feedback…" : STATUS[status]}</p></div>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {ENDING[outcome] && <p className="notice">{ENDING[outcome]} You can finish now, or keep talking.</p>}
        {services?.listening && (
          <button
            className={`talk-button ${status === "recording" ? "on" : ""}`}
            disabled={busy}
            onPointerDown={(e) => { if (e.button === 0) { e.currentTarget.setPointerCapture(e.pointerId); void startTalking(); } }}
            onPointerUp={release}
            onPointerCancel={release}
            onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); void startTalking(); } }}
            onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); release(); } }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="2" width="7" height="12" rx="3.5" fill="currentColor" /><path d="M5 11a7 7 0 0 0 14 0M12 18v4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
            {status === "recording" ? "Release or tap to send" : "Hold or tap to talk"}
          </button>
        )}
        <form onSubmit={(e) => { e.preventDefault(); if (typed.trim() && !busy && status !== "recording") void send(typed.trim()); }}>
          <input aria-label="Type instead of speaking" placeholder="Or type what you'd say" value={typed} maxLength={1000} onChange={(e) => setTyped(e.target.value)} />
          <button disabled={busy || status === "recording" || !typed.trim()}>Say it</button>
        </form>
        <div className="row">
          <button onClick={() => { leaveScene("paused"); setCoachText(BREAK_TEXT); }} disabled={preparing}>I need a break</button>
          <button onClick={finish} disabled={!hasSpoken || busy}>Finish and get feedback</button>
        </div>
        </div>
      </section>
      <aside>
        <h2>Conversation</h2>
        <ol className="log" ref={log}>
          {history.map((t, i) => (
            <li key={i} className={t.role}><strong>{t.role === "student" ? "You" : "Margaret"}</strong> {t.text}
              {showTrainer && t.approach && <small>{[t.approach, ...(t.signals ?? [])].join(", ").replaceAll("_", " ")}</small>}
            </li>
          ))}
          {heard && <li className="student"><strong>You</strong> {heard}</li>}
        </ol>
        <label className="check"><input type="checkbox" checked={showTrainer} onChange={(e) => setShowTrainer(e.target.checked)} /> Trainer view</label>
        {showTrainer && (
          <div className="trainer">
            <label>Trust: {trust} of 100 <meter min={0} max={100} low={25} high={AGREE_TRUST} optimum={100} value={trust} /></label>
            <p>She can agree to a shower from {AGREE_TRUST}, and only when she isn&apos;t being pushed.</p>
            <p><strong>Remembers about you:</strong> {notes.length ? notes.join("; ") : "nothing yet"}</p>
          </div>
        )}
      </aside>
    </main>
  );
}
