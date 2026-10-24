"use client";

import { useState } from "react";
import { isConversation, type Conversation } from "../learning/conversation";

type Phrase = { target: string; meaning: string; pronunciation: string; context: string };
type Encounter = { id: string; title: string; source: string; translation: string; phrases: Phrase[]; messages: { role: string; text: string }[] };
type Props = {
  profile: Record<string, string>; encounters: Encounter[]; phrase: Phrase;
  revealed: boolean; setRevealed: (value: boolean) => void;
  onNext: () => void; onDone: () => void;
};

export default function Learn({ profile, encounters, phrase, revealed, setRevealed, onDone }: Props) {
  const [generated, setGenerated] = useState<Phrase | null>(null);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [practiceType, setPracticeType] = useState<"phrase" | "conversation">("phrase");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const displayed = generated ?? (practiceType === "phrase" ? phrase : null);
  const canGenerate = encounters.length > 0;
  function clearCard() {
    setGenerated(null); setConversation(null); setRevealed(false); setError("");
  }
  async function generate() {
    if (loading || !canGenerate) return;
    setLoading(true); setError("");
    try {
      const selected = encounters[Math.floor(Math.random() * encounters.length)];
      const response = await fetch("/api/learn", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile, practiceType, encounters: practiceType === "conversation" ? [selected] : encounters.slice(0, 5) })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not generate practice.");
      if (practiceType === "conversation") {
        if (!isConversation(data.conversation)) throw new Error("The dialogue was incomplete. Please try again.");
        setConversation(data.conversation);
      } else setGenerated(data.phrases[0]);
      setRevealed(false);
    } catch (error) { setError(error instanceof Error ? error.message : "Could not generate practice."); }
    finally { setLoading(false); }
  }
  const answerButton = <button type="button" className="secondary-button" onClick={() => setRevealed(!revealed)} aria-expanded={revealed}>{revealed ? "Hide answer" : "Show answer"}</button>;
  return <section>
    <div className="eyebrow">PERSONAL PRACTICE</div>
    <h1 className="page-title">Small steps,<br /><em>big progress.</em></h1>
    <label className="field-label">Practice type
      <select value={practiceType} disabled={loading} onChange={(event) => { setPracticeType(event.target.value as "phrase" | "conversation"); clearCard(); }}>
        <option value="phrase">Useful phrase</option>
        <option value="conversation">Situational conversation</option>
      </select>
    </label>
    {practiceType === "conversation" && <p className="learn-note">Practice a randomly chosen encounter from your history. AI picks a useful goal for your level.</p>}
    {!encounters.length && <p className="learn-note">Create a translation first to practice a real encounter.</p>}
    <button className="primary-button full-button" onClick={generate} disabled={loading || !canGenerate}>{loading ? "Preparing practice..." : practiceType === "conversation" ? "Generate new situational conversation" : "Generate a new card"}</button>
    {error && <div className="error-banner" role="alert">{error}</div>}
    {conversation && practiceType === "conversation" && <>
      <p className="learn-note"><strong>Practice simulation</strong><br />{conversation.situation}</p>
      <div className="flash-card revealed conversation-card" role="group" aria-label="Situational conversation">
        <span className="card-context">Native language · {profile.native}</span>
        {revealed && <div className="conversation-turns">{conversation.turns.map((turn, index) => <p key={index}><span className="conversation-speaker">{conversation.roles[turn.speaker]}{turn.speaker === "learner" ? " (You)" : ""}</span><span className="card-meaning">{turn.meaning}</span></p>)}</div>}
        {answerButton}
        <hr className="learning-divider" />
        <span className="card-context">Target language · {profile.learning}</span>
        <div className="conversation-turns">{conversation.turns.map((turn, index) => <p key={index}><span className="conversation-speaker">{conversation.roles[turn.speaker]}{turn.speaker === "learner" ? " (You)" : ""}</span><span className="card-meaning">{turn.target}</span></p>)}</div>
      </div>
    </>}
    {displayed && practiceType === "phrase" && <div className="flash-card revealed" role="group" aria-label="Bilingual practice card">
      <span className="card-context">Native language · {profile.native}</span>
      {revealed && <span className="card-meaning" style={{ whiteSpace: "pre-line", lineHeight: 1.65 }}>{displayed.meaning}</span>}
      {answerButton}
      <hr className="learning-divider" />
      <span className="card-context">Target language · {profile.learning}</span>
      <span className="card-meaning" style={{ whiteSpace: "pre-line", lineHeight: 1.65 }}>{displayed.target}</span>
    </div>}
    {(practiceType === "conversation" ? !!conversation : !!displayed) && <div className="practice-actions">
      <button className="again-button" onClick={() => setRevealed(false)}>↻<span>Again</span></button>
      <button className="learned-button" onClick={onDone}>✓<span>Got it</span></button>
    </div>}
  </section>;
}
