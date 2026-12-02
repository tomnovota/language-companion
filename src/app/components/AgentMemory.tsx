"use client";

// "What the app knows about you", a screen of its own opened from the Profile screen: the agent's
// notebook as three cards (who, skills, plan), each of which the learner may rewrite, and its
// memories grouped by day, which they may filter and delete. In development it also lists the
// last agent runs step by step (think, search, edit, plan, finish), kept only in the page.
// Above the notebook it shows what the learner wrote in their profile: the AI gets that with
// every request, so it belongs to what the app knows, but it is changed in the profile.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { formatNotebook, memoryKinds, type Profile, notebookMaxLength, notebookSections, parseNotebook, type AgentStep, type AgentTriggerKind, type MemoryKind, type NotebookSection } from "../contract";
import { forgetMemories, loadAgentMemory, saveNotebook, type ShownMemory } from "../agentMemory";
import { useI18n } from "../preferences";
import { BackIcon, CloseIcon } from "./Icons";

/** One agent run as the page saw it, for the development list. */
export type AgentRun = { at: number; trigger: AgentTriggerKind; summary: string; steps: AgentStep[] };

const kindIcons: Record<MemoryKind, string> = { note: "📝", encounter: "🔤", lesson: "🎓" };
const sectionLabels: Record<NotebookSection, "memory.who" | "memory.skills" | "memory.plan"> = { who: "memory.who", skills: "memory.skills", plan: "memory.plan" };
const pageSize = 10;
// The free-text profile fields shown above the notebook, in this order.
const profileFacts = ["note", "reason", "occupation", "nationality", "age", "feedback"] as const;

// A text field as tall as its text, without a scrollbar.
function GrowingTextarea({ value, placeholder, onChange }: { value: string; placeholder: string; onChange: (value: string) => void }) {
  const field = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const element = field.current;
    if (!element) return;
    element.style.height = "auto";
    // scrollHeight leaves out the border, which border-box counts in the height.
    element.style.height = `${element.scrollHeight + element.offsetHeight - element.clientHeight}px`;
  }, [value]);
  return <textarea ref={field} className="growing-text" value={value} rows={1} placeholder={placeholder} autoFocus onChange={(event) => onChange(event.target.value)} />;
}

// A notebook section as a list: one point per line, without the "- " the agent writes.
function points(text: string) {
  return text.split("\n").map((line) => line.replace(/^\s*[-*•]\s*/, "").trim()).filter(Boolean);
}

// Memories start with their date ("2026-11-28, …"); the day heading shows it instead.
const withoutDate = (text: string) => text.replace(/^\d{4}-\d{2}-\d{2},?\s*/, "");

const dayKey = (time: number) => new Date(time).toDateString();

export function AgentMemory({ profile, runs, onBack }: { profile: Profile; runs: AgentRun[]; onBack: () => void }) {
  const { t, locale } = useI18n();
  const [loaded, setLoaded] = useState<{ notebook: string; memories: ShownMemory[] } | null>(null);
  // At most one card is edited at a time.
  const [editing, setEditing] = useState<{ section: NotebookSection; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<MemoryKind | "all">("all");
  const [shownCount, setShownCount] = useState(pageSize);
  const [error, setError] = useState("");
  const top = useRef<HTMLElement>(null);

  // Opens at the top, wherever the Profile screen was scrolled to, and reads everything fresh:
  // the agent may have changed it since.
  useEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
    loadAgentMemory()
      .then(setLoaded)
      .catch(() => setError(t("memory.loadError")));
  }, []);

  const notebook = parseNotebook(loaded?.notebook ?? "");
  const text = formatNotebook(editing ? { ...notebook, [editing.section]: editing.text } : notebook);
  const tooLong = text.length > notebookMaxLength;

  const facts = profileFacts.filter((key) => profile[key]?.trim());
  const memories = (loaded?.memories ?? []).filter((memory) => filter === "all" || memory.kind === filter);
  const visible = memories.slice(0, shownCount);
  // The visible memories by day, newest day first (they come newest first).
  const days: { key: string; time: number; items: ShownMemory[] }[] = [];
  for (const memory of visible) {
    const key = dayKey(memory.createdAt);
    const last = days[days.length - 1];
    if (last?.key === key) last.items.push(memory);
    else days.push({ key, time: memory.createdAt, items: [memory] });
  }
  const dayLabel = (time: number) => {
    if (dayKey(time) === dayKey(Date.now())) return t("memory.today");
    if (dayKey(time) === dayKey(Date.now() - 86_400_000)) return t("memory.yesterday");
    return new Date(time).toLocaleDateString(locale, { day: "numeric", month: "numeric", year: "numeric" });
  };

  async function save() {
    setSaving(true);
    setError("");
    try {
      await saveNotebook(text);
      setLoaded((current) => current && { ...current, notebook: text });
      setEditing(null);
    } catch {
      setError(t("memory.saveError"));
    } finally {
      setSaving(false);
    }
  }

  async function forget(id?: string) {
    if (!id && !window.confirm(t("memory.forgetAllConfirm"))) return;
    setError("");
    try {
      await forgetMemories(id);
      setLoaded((current) => current && { ...current, memories: id ? current.memories.filter((memory) => memory.id !== id) : [] });
    } catch {
      setError(t("memory.saveError"));
    }
  }

  return (
    <section className="memory-screen" ref={top}>
      <div className="result-toolbar">
        <button className="back-icon-button" type="button" aria-label={t("memory.back")} onClick={onBack}><BackIcon /></button>
      </div>
      <div className="result-heading">
        <h1 className="page-title">{t("memory.group")}</h1>
        <p className="memory-intro">{t("memory.intro")}</p>
      </div>
      {error && <p className="error-banner">{error}</p>}

      {!loaded ? (!error && <p className="memory-note">{t("memory.loading")}</p>) : (
        <>
          <article className="result-card notebook-card profile-facts">
            <div className="result-label">
              <span>{t("memory.profile")}</span>
              <button className="notebook-edit" type="button" onClick={onBack}>✎ {t("memory.edit")}</button>
            </div>
            {facts.length === 0
              ? <p className="memory-note">{t("memory.profileEmpty")}</p>
              : <ul className="notebook-points">{facts.map((key) => <li key={key}><b>{t(`profile.${key}`)}:</b> {profile[key].trim()}</li>)}</ul>}
            <p className="memory-note">{t("memory.profileHint")}</p>
          </article>

          <div className="memory-heading-row">
            <h2 className="memory-heading">{t("memory.notebook")}</h2>
            <span className={tooLong ? "too-long" : ""}>{t("memory.length", { count: text.length, max: notebookMaxLength })}</span>
          </div>
          {notebookSections.map((section) => {
            const isEdited = editing?.section === section;
            const shown = points(notebook[section]);
            return (
              <article key={section} className="result-card notebook-card">
                <div className="result-label">
                  <span>{t(sectionLabels[section])}</span>
                  {!isEdited && <button className="notebook-edit" type="button" disabled={editing !== null} onClick={() => setEditing({ section, text: notebook[section] })}>✎ {t("memory.edit")}</button>}
                </div>
                {isEdited ? (
                  <>
                    <GrowingTextarea value={editing.text} placeholder={t("memory.editPlaceholder")} onChange={(value) => setEditing({ section, text: value })} />
                    <div className="memory-actions">
                      <button className="account-button" type="button" disabled={saving} onClick={() => setEditing(null)}>{t("memory.cancel")}</button>
                      <button className="account-button primary" type="button" disabled={saving || tooLong} onClick={() => void save()}>{t("memory.save")}</button>
                    </div>
                  </>
                ) : shown.length === 0
                  ? <p className="memory-note">{t("memory.emptySection")}</p>
                  : <ul className="notebook-points">{shown.map((point, index) => <li key={index}>{point}</li>)}</ul>}
              </article>
            );
          })}

          <div className="memory-heading-row">
            <h2 className="memory-heading">{t("memory.memories")}</h2>
            <span>{loaded.memories.length}</span>
          </div>
          <div className="segmented memory-filter" role="radiogroup" aria-label={t("memory.memories")}>
            {(["all", ...memoryKinds] as const).map((kind) => (
              <button key={kind} className={`segmented-option ${filter === kind ? "active" : ""}`} type="button" role="radio" aria-checked={filter === kind} onClick={() => { setFilter(kind); setShownCount(pageSize); }}>
                {t(`memory.filter.${kind}`)}
              </button>
            ))}
          </div>
          {memories.length === 0 ? <p className="memory-note">{t(filter === "all" ? "memory.noMemories" : "memory.noneOfKind")}</p> : (
            <div className="memory-days">
              {days.map((day) => (
                <div key={day.key}>
                  <p className="eyebrow memory-day">{dayLabel(day.time)}</p>
                  <ul className="memory-list">
                    {day.items.map((memory) => (
                      <li key={memory.id}>
                        <span className="memory-kind" title={t(`memory.kind.${memory.kind}`)} aria-label={t(`memory.kind.${memory.kind}`)}>{kindIcons[memory.kind]}</span>
                        <span className="memory-text">{withoutDate(memory.text)}</span>
                        <button className="memory-forget" type="button" aria-label={t("memory.forget")} onClick={() => void forget(memory.id)}><CloseIcon size={14} /></button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              {memories.length > shownCount && <button className="secondary-button memory-more" type="button" onClick={() => setShownCount((count) => count + pageSize)}>{t("memory.more", { count: memories.length - shownCount })}</button>}
            </div>
          )}
          {loaded.memories.length > 0 && <button className="account-button danger memory-forget-all" type="button" onClick={() => void forget()}>{t("memory.forgetAll")}</button>}
        </>
      )}

      {process.env.NODE_ENV !== "production" && (
        <>
          <div className="memory-heading-row">
            <h2 className="memory-heading">{t("memory.runs")}</h2>
          </div>
          {runs.length === 0 && <p className="memory-note">{t("memory.noRuns")}</p>}
          {runs.map((run) => (
            <details key={run.at} className="agent-run">
              <summary>
                <b>{run.trigger}</b> {new Date(run.at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}: {run.summary}
              </summary>
              <ol>
                {run.steps.map((step, index) => (
                  <li key={index} className={step.error ? "failed" : ""}>
                    <code>{step.tool}</code> {JSON.stringify(step.args).slice(0, 160)}
                    {step.error && <small> → {step.result.slice(0, 160)}</small>}
                  </li>
                ))}
              </ol>
            </details>
          ))}
        </>
      )}
    </section>
  );
}
