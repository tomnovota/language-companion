// The AI part under the translation on the result screen. One component for every help mode:
// the insight style decides whether it shows numbered steps, recommendations, tips or phrase cards.

import type { Insight, InsightItem, Phrase } from "../page";

const styleHeadings: Record<Insight["style"], string> = {
  steps: "WHAT TO DO",
  recommendations: "FOR YOU",
  tips: "GOOD TO KNOW",
  phrases: "SAY OR SHOW IT"
};

const tagMarkers: Record<InsightItem["tag"], string> = {
  good: "✓",
  caution: "!",
  avoid: "✕",
  "": "•"
};

export function InsightSection({ insight, phrases }: { insight: Insight; phrases: Phrase[] }) {
  // "Just translate" may return no tip at all; then there is nothing to show.
  if (insight.style !== "phrases" && !insight.summary && insight.items.length === 0) return null;

  return (
    <div className={`insight-card insight-${insight.style}`}>
      <div className="result-label">{styleHeadings[insight.style]} <span>✦ AI</span></div>
      {insight.summary && <p className="insight-summary">{insight.summary}</p>}

      {insight.style === "phrases" ? (
        <div className="phrase-cards">
          {phrases.map((phrase) => (
            <div className="phrase-card" key={phrase.target}>
              <strong>{phrase.target}</strong>
              <span className="pronunciation">{phrase.pronunciation}</span>
              <span>{phrase.meaning}</span>
            </div>
          ))}
        </div>
      ) : (
        <ol className="insight-items">
          {insight.items.map((item, index) => {
            // Only recommendations are judged (✓ ! ✕); steps are numbered and tips get a plain dot.
            const tag = insight.style === "recommendations" ? item.tag : "";
            return (
            <li className={`insight-item tag-${tag || "none"}`} key={`${item.title}-${index}`}>
              <span className="insight-marker">{insight.style === "steps" ? index + 1 : tagMarkers[tag]}</span>
              <span className="insight-text">
                <strong>{item.title}</strong>
                <span>{item.detail}</span>
              </span>
            </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
