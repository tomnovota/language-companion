// Result screen of Translate: original text, translation, AI insight and follow-up questions.

import { InsightSection } from "./InsightSection";
import type { Encounter } from "../page";

export function TranslateResult({ active, question, setQuestion, onAsk, onBack, onNew, error }: { active: Encounter; question: string; setQuestion: (value: string) => void; onAsk: () => void; onBack: () => void; onNew: () => void; error: string }) {
  return (
    <section>
      {/* Toolbar: back to History, start a new translation */}
      <div className="result-toolbar">
        <button className="back-button" onClick={onBack}>← All encounters</button>
        <button className="new-button" onClick={onNew}>＋ New translation</button>
      </div>

      {/* Heading: situation and title from the AI */}
      <div className="result-heading">
        <div>
          <div className="eyebrow">{active.scenario.toUpperCase()}</div>
          <h1 className="page-title">{active.title}</h1>
        </div>
        <span className="confidence">AI · live</span>
      </div>
      {error && <div className="error-banner">{error}</div>}

      {/* Original text (typed, or read from the photo) */}
      <div className="source-card">
        <div className="source-label">ORIGINAL</div>
        <p>{active.source}</p>
      </div>

      {/* Translation; encounters saved before the insight field existed show their advice here */}
      <div className="result-card">
        <div className="result-label">IN PLAIN ENGLISH <span>✦ AI</span></div>
        <p className="translation">{active.translation}</p>
        {!active.insight && (
          <div className="advice-block">
            <strong>What to do next</strong>
            {active.advice.map((item) => <p key={item}><span>✓</span>{item}</p>)}
          </div>
        )}
      </div>

      {/* AI insight: steps, recommendations, tips or phrase cards */}
      {active.insight && <InsightSection insight={active.insight} phrases={active.phrases} />}

      {/* Follow-up questions about this encounter */}
      <div className="chat-block">
        <div className="section-heading">
          <h2>Ask a follow-up</h2>
          <span className="sparkle">✦</span>
        </div>
        {active.messages.map((message, index) => <div className={`message ${message.role}`} key={`${message.text}-${index}`}>{message.text}</div>)}
        <div className="chat-input">
          <input value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => event.key === "Enter" && onAsk()} placeholder="e.g. How do I ask for less spicy?" />
          <button onClick={onAsk}>↑</button>
        </div>
      </div>
    </section>
  );
}
