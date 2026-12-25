"use client";
import { useState } from "react";

export function Passcode({ onEnter }: { onEnter: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/enter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      if (res.ok) return onEnter();
      setError((await res.json()).error);
    } catch {
      setError("Couldn't connect. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (code.trim() && !busy) void submit(); }}>
      <input aria-label="Passcode" type="password" placeholder="Passcode" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} />
      <button className="primary" disabled={busy || !code.trim()}>{busy ? "Checking…" : "Come in"}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
