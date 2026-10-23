"use client";

import { useState } from "react";
type Phrase = { target: string; meaning: string; pronunciation: string; context: string };

export default function Learn({ profile, encounters, phrase, revealed, setRevealed, onDone }: { profile: Record<string, string>; encounters: { source: string; translation: string; phrases: Phrase[]; messages: { role: string; text: string }[] }[]; phrase: Phrase; revealed: boolean; setRevealed: (value: boolean) => void; onNext: () => void; onDone: () => void }) {
  const [generated, setGenerated] = useState<Phrase | null>(null);
  const [practiceType, setPracticeType] = useState<"phrase" | "conversation">("phrase");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const displayed = generated ?? (practiceType === "phrase" ? phrase : null);
  async function generate() {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/learn", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile, practiceType, encounters: encounters.slice(0, 5) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not generate practice.");
      setGenerated(data.phrases[0]); setRevealed(false);
    } catch (error) { setError(error instanceof Error ? error.message : "Could not generate practice."); }
    finally { setLoading(false); }
  }
  return <section><div className="eyebrow">PERSONAL PRACTICE</div><h1 className="page-title">Small steps,<br /><em>big progress.</em></h1><label className="field-label">Practice type
      <select value={practiceType} disabled={loading} onChange={(event) => {
        setPracticeType(event.target.value as "phrase" | "conversation");
        setGenerated(null); setRevealed(false); setError("");
      }}>
        <option value="phrase">Useful phrase</option>
        <option value="conversation">Situational conversation</option>
      </select>
    </label><button className="primary-button full-button" onClick={generate} disabled={loading || !encounters.length}>{loading ? "Preparing practice..." : "Generate a new card"}</button>{error && <div className="error-banner" role="alert">{error}</div>}{displayed ? <><div className="flash-card revealed" role="group" aria-label="Bilingual practice card">
      <span className="card-context">Native language · {profile.native}</span>
      {revealed ? (
        <>
          <span className="card-meaning" style={{ whiteSpace: "pre-line", lineHeight: 1.65 }}>{displayed.meaning}</span>
          <button type="button" className="secondary-button" onClick={() => setRevealed(false)} aria-expanded={true}>Hide answer</button>
        </>
      ) : (
        <button type="button" className="secondary-button" onClick={() => setRevealed(true)} aria-expanded={false}>Show answer</button>
      )}
      <hr style={{ width: "100%", border: 0, borderTop: "1px solid currentColor", opacity: 0.2, margin: "20px 0" }} />
      <span className="card-context">Target language · {profile.learning}</span>
      <span className="card-meaning" style={{ whiteSpace: "pre-line", lineHeight: 1.65 }}>{displayed.target}</span>
    </div><div className="practice-actions"><button className="again-button" onClick={() => setRevealed(false)}>↻<span>Again</span></button><button className="learned-button" onClick={onDone}>✓<span>Got it</span></button></div></> : <p className="learn-note">Generate a short conversation based on your encounters to start practicing.</p>}<p className="learn-note">These cards are chosen from your real encounters and tailored to your {profile.level.toLowerCase()} level.</p></section>;
}
