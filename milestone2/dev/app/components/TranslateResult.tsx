// Result screen of Translate: original text, translation, AI insight and follow-up questions.

import { useRef, useState } from "react";
import { InsightSection } from "./InsightSection";
import type { Encounter } from "../page";

// Texts longer than this many lines (e.g. a whole menu) start collapsed, showing only their first lines.
const collapseAfterLines = 6;

// A card with a header and a text. A long text starts collapsed to its first three lines;
// tapping the header or "Show all" opens it, tapping the header again closes it.
// previewHeight is the height of three lines of that text (its line height × 3, in em).
function CollapsibleCard({ className, labelClassName, label, badge, text, textClassName, previewHeight, children }: { className: string; labelClassName: string; label: string; badge?: string; text: string; textClassName?: string; previewHeight: string; children?: React.ReactNode }) {
  const lineCount = text.split("\n").length;
  const collapsible = lineCount > collapseAfterLines;
  const [expanded, setExpanded] = useState(!collapsible);
  const textRef = useRef<HTMLParagraphElement>(null);

  const headerEnd = (
    <span className="card-header-end">
      {badge && <span className="card-badge">{badge}</span>}
      {collapsible && <span className="card-chevron">{expanded ? "▴" : "▾"}</span>}
    </span>
  );

  return (
    <div className={className}>
      {collapsible ? (
        <button className={`${labelClassName} card-toggle`} type="button" aria-expanded={expanded} onClick={() => setExpanded((open) => !open)}>
          {label}
          {headerEnd}
        </button>
      ) : (
        <div className={`${labelClassName} card-toggle`}>
          {label}
          {headerEnd}
        </div>
      )}
      {/* max-height animates between the preview and the full height of the text. */}
      <p
        ref={textRef}
        className={`${textClassName ?? ""} collapsible-text ${expanded ? "" : "collapsed"}`}
        style={collapsible ? { maxHeight: expanded ? `${textRef.current?.scrollHeight ?? 4000}px` : previewHeight } : undefined}
      >
        {text}
      </p>
      {!expanded && (
        <button className="show-all-button" type="button" onClick={() => setExpanded(true)}>
          Show all ({lineCount} lines)
        </button>
      )}
      {children}
    </div>
  );
}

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

      {/* Original text (typed, or read from the photo). The key resets the open/closed state for another encounter. */}
      <CollapsibleCard key={`${active.id}-source`} className="source-card" labelClassName="source-label" label="ORIGINAL" text={active.source} previewHeight="4.8em" />

      {/* Translation; encounters saved before the insight field existed show their advice here */}
      <CollapsibleCard key={`${active.id}-translation`} className="result-card" labelClassName="result-label" label="IN PLAIN ENGLISH" badge="✦ AI" text={active.translation} textClassName="translation" previewHeight="4.35em">
        {!active.insight && (
          <div className="advice-block">
            <strong>What to do next</strong>
            {active.advice.map((item) => <p key={item}><span>✓</span>{item}</p>)}
          </div>
        )}
      </CollapsibleCard>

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
