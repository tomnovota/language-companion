// Result screen of Translate: back to History, ORIGINAL and TRANSLATION as rendered Markdown
// (one pair per photo, with tabs to switch between them), a "What to do" tips panel and a
// follow-up conversation that takes typed or spoken questions and an optional photo.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Encounter } from "../contract";
import { readPhotoFile } from "../photos";
import { useDictation } from "../speech";
import { BackIcon, CloseIcon, GalleryIcon, MicIcon } from "./Icons";
import { Markdown } from "./Markdown";
import { useI18n } from "../preferences";

// Texts longer than this many lines (e.g. a whole menu) start collapsed, showing only their first lines.
const collapseAfterLines = 6;

// The messages of the current conversation. Assistant messages before the first question
// (the automatic intro line of older encounters) are not part of it.
function conversationOf(messages: Encounter["messages"]) {
  const firstQuestion = messages.findIndex((message) => message.role === "user");
  return firstQuestion === -1 ? [] : messages.slice(firstQuestion);
}

// A card with a header and a rendered Markdown text. A long text starts collapsed to a short
// preview; tapping the header or "Show all" opens it, tapping the header again closes it.
// previewHeight is the height of the closed preview, in em.
function CollapsibleCard({ className, labelClassName, label, text, textClassName, previewHeight }: { className: string; labelClassName: string; label: string; text: string; textClassName?: string; previewHeight: string }) {
  const { t } = useI18n();
  const lineCount = text.split("\n").length;
  const collapsible = lineCount > collapseAfterLines;
  const [expanded, setExpanded] = useState(!collapsible);
  const [fullHeight, setFullHeight] = useState<number>();
  const bodyRef = useRef<HTMLDivElement>(null);

  // The rendered Markdown is measured instead of counted in lines: headings and tables are taller
  // than plain lines. The observer re-measures after late layout changes, such as web fonts loading.
  useLayoutEffect(() => {
    const element = bodyRef.current;
    if (!element) return;
    const measure = () => setFullHeight(element.scrollHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text, expanded]);

  return (
    <div className={className}>
      {collapsible ? (
        <button className={`${labelClassName} card-toggle`} type="button" aria-expanded={expanded} onClick={() => setExpanded((open) => !open)}>
          {label}
          <span className="card-chevron">{expanded ? "▴" : "▾"}</span>
        </button>
      ) : (
        <div className={`${labelClassName} card-toggle`}>
          {label}
        </div>
      )}
      {/* max-height animates between the preview and the full height of the Markdown. */}
      <div
        ref={bodyRef}
        className={`collapsible-text ${expanded ? "" : "collapsed"}`}
        style={collapsible ? { maxHeight: expanded ? `${fullHeight ?? 4000}px` : previewHeight } : undefined}
      >
        <Markdown text={text} className={textClassName} />
      </div>
      {collapsible && !expanded && (
        <button className="show-all-button" type="button" onClick={() => setExpanded(true)}>
          {t("result.showAll")}
        </button>
      )}
    </div>
  );
}

// At most this many tips are shown, even when the model returns more.
const maxTips = 3;

// Keeps only the first few tips of a Markdown text. Top-level list items count as tips; other
// blocks (a short intro line or a heading) stay as long as the limit is not reached yet, and a
// nested line belongs to the tip above it, so a phrase written over several lines stays whole.
function capTips(markdown: string) {
  const listItem = /^(\s*)(?:[-*+]|\d+[.)])\s+/;
  const kept: string[] = [];
  let count = 0;
  for (const block of markdown.split(/\n{2,}/)) {
    if (count >= maxTips) break;
    const lines = block.split("\n");
    // The outermost list level of this block is the level of its tips.
    const indents = lines.map((line) => listItem.exec(line)?.[1].length).filter((indent): indent is number => indent !== undefined);
    const outer = indents.length > 0 ? Math.min(...indents) : undefined;
    const startsTip = (line: string) => outer !== undefined && listItem.exec(line)?.[1].length === outer;
    let first = 0;
    // A heading or intro line in front of the list stays part of the block.
    while (first < lines.length && !startsTip(lines[first])) first += 1;
    if (first === lines.length) {
      kept.push(block);
      continue;
    }
    if (first > 0) kept.push(lines.slice(0, first).join("\n"));
    const items: string[][] = [];
    lines.slice(first).forEach((line) => {
      if (startsTip(line) || items.length === 0) items.push([line]);
      else items[items.length - 1].push(line);
    });
    const room = maxTips - count;
    kept.push(items.slice(0, room).map((item) => item.join("\n")).join("\n"));
    count += Math.min(room, items.length);
  }
  return kept.join("\n\n");
}

// True when a touch starts in a wide table (or code block) that scrolls sideways: that swipe
// scrolls the table and must not switch to another photo.
function insideScrollable(target: EventTarget) {
  const box = target instanceof Element ? target.closest(".markdown-table-scroll, .markdown pre") : null;
  return Boolean(box && box.scrollWidth > box.clientWidth);
}

export function TranslateResult({ active, question, setQuestion, onAsk, onBack, error, nativeLanguage }: { active: Encounter; question: string; setQuestion: (value: string) => void; onAsk: (photo?: string) => Promise<void>; onBack: () => void; error: string; nativeLanguage: string }) {
  const { t, upper } = useI18n();
  const [pending, setPending] = useState<{ text: string; photo: string } | null>(null); // asked, waiting for the answer
  const [tipsOpen, setTipsOpen] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [photo, setPhoto] = useState(""); // attached to the next question
  const [photoError, setPhotoError] = useState("");
  const photoInputRef = useRef<HTMLInputElement>(null);
  const swipeStartX = useRef<number | null>(null);
  const conversationEndRef = useRef<HTMLDivElement>(null);
  const shownMessageCount = useRef(active.messages.length);
  const conversation = conversationOf(active.messages);
  const tips = capTips(active.whatToDo);
  const pages = active.pages;
  const page = pages[Math.min(pageIndex, pages.length - 1)];
  const dictation = useDictation(!pending, question, setQuestion);

  function ask() {
    if ((!question.trim() && !photo) || pending) return;
    dictation.stop();
    setPending({ text: question.trim(), photo });
    const attached = photo;
    setPhoto("");
    onAsk(attached || undefined).finally(() => setPending(null));
  }
  async function attachPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      setPhoto(await readPhotoFile(file));
      setPhotoError("");
    } catch (reason: unknown) {
      setPhotoError(reason instanceof Error ? reason.message : t("errors.photoOpen"));
    }
  }
  // Swiping the cards sideways moves to the next or the previous photo.
  function handleSwipeEnd(event: React.TouchEvent) {
    if (swipeStartX.current === null || pages.length < 2) return;
    const moved = event.changedTouches[0].clientX - swipeStartX.current;
    swipeStartX.current = null;
    if (Math.abs(moved) < 60) return;
    setPageIndex((index) => Math.max(0, Math.min(pages.length - 1, index + (moved < 0 ? 1 : -1))));
  }

  // Scroll to the newest question when one is asked or answered (not when an encounter is opened).
  useEffect(() => {
    if (pending || active.messages.length > shownMessageCount.current) {
      conversationEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
    shownMessageCount.current = active.messages.length;
  }, [pending, active.messages.length]);

  const shownError = photoError || dictation.error || error;

  return (
    <section>
      <div className="result-toolbar">
        <button className="back-icon-button" type="button" aria-label={t("result.back")} onClick={onBack}>
          <BackIcon />
        </button>
      </div>

      {/* One compact headline for the encounter */}
      <div className="result-heading">
        <h1 className="page-title">{active.title}</h1>
      </div>

      {/* One tab per photo: its preview (or number) and position. */}
      {pages.length > 1 && (
        <div className="page-tabs" role="tablist" aria-label={t("result.photos")}>
          {pages.map((item, index) => (
            <button key={index} className={`page-tab ${index === pageIndex ? "active" : ""}`} type="button" role="tab" aria-selected={index === pageIndex} aria-label={t("photo.label", { n: index + 1 })} onClick={() => setPageIndex(index)}>
              {item.thumbnail ? <img src={item.thumbnail} alt="" /> : null}
              <b>{index + 1}</b>
            </button>
          ))}
          <span className="page-count">{pageIndex + 1} / {pages.length}</span>
        </div>
      )}

      {/* Original text (typed, or read from the photo) and its translation. The keys reset the open/closed state for another encounter or page. */}
      <div className="page-pair" key={`${active.id}-${pageIndex}`} onTouchStart={(event) => { swipeStartX.current = insideScrollable(event.target) ? null : event.touches[0].clientX; }} onTouchEnd={handleSwipeEnd}>
        <CollapsibleCard className="source-card" labelClassName="source-label" label={upper(pages.length > 1 ? t("result.originalPhoto", { n: pageIndex + 1 }) : t("result.original"))} text={page.original} previewHeight="7em" />
        <CollapsibleCard className="result-card" labelClassName="result-label" label={upper(t("result.translation"))} text={page.translation} textClassName="translation" previewHeight="8em" />
      </div>

      {/* The most useful tips for the chosen mode, at most three; empty in "Just translate" when there is no tip. */}
      {tips.trim() && (
        <div className={`tips ${tipsOpen ? "open" : ""}`}>
          <button className="tips-toggle" type="button" aria-label={t("result.whatToDo")} aria-expanded={tipsOpen} onClick={() => setTipsOpen((open) => !open)}>
            <span className="tips-toggle-label" aria-hidden="true">💡</span>
            <span className="tips-chevron">{tipsOpen ? "▴" : "▾"}</span>
          </button>
          {tipsOpen && (
            <div className="tips-panel">
              <Markdown text={tips} />
            </div>
          )}
        </div>
      )}

      {/* Conversation about this situation: the learner's questions on the right, the replies on the left */}
      {(conversation.length > 0 || pending) && (
        <div className="chat">
          {conversation.map((message, index) => (
            <div key={`${index}-${message.role}`} className={`message ${message.role}`}>
              {message.image && <img className="message-photo" src={message.image} alt={t("result.attachedPhoto")} />}
              {message.role === "ai" ? <Markdown text={message.text} /> : message.text}
            </div>
          ))}
          {pending && (
            <>
              <div className="message user">
                {pending.photo && <img className="message-photo" src={pending.photo} alt={t("result.attachedPhoto")} />}
                {pending.text}
              </div>
              <div className="message ai thinking">{t("result.thinking")}</div>
            </>
          )}
        </div>
      )}
      {shownError && <div className="error-banner followup-error">{shownError}</div>}
      <div ref={conversationEndRef} />

      {/* Question field pinned above the bottom navigation, so it is always at hand: a photo, the
          question typed or dictated (in the learner's own language), and send. */}
      <form className={`ask-bar ${dictation.listeningLanguage ? "listening" : ""}`} onSubmit={(event) => { event.preventDefault(); ask(); }}>
        {photo && (
          <span className="ask-photo">
            <img src={photo} alt={t("result.photoToSend")} />
            <button type="button" aria-label={t("result.removePhoto")} onClick={() => setPhoto("")}><CloseIcon size={11} /></button>
          </span>
        )}
        <button className="ask-icon" type="button" aria-label={t("result.attachPhoto")} onClick={() => photoInputRef.current?.click()} disabled={Boolean(pending)}><GalleryIcon size={19} /></button>
        <input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder={dictation.listeningLanguage ? t("common.listening") : photo ? t("result.askPhoto") : t("result.askAnything")} aria-label={t("result.askAria")} />
        <button className={`ask-icon ${dictation.listeningLanguage ? "active" : ""}`} type="button" aria-label={dictation.listeningLanguage ? t("dictation.stop") : t("result.dictate")} onClick={() => (dictation.listeningLanguage ? dictation.stop() : dictation.start(nativeLanguage))} disabled={Boolean(pending)}><MicIcon size={19} /></button>
        <button className="ask-send" type="submit" aria-label={t("result.ask")} disabled={(!question.trim() && !photo) || Boolean(pending)}>↑</button>
        <input ref={photoInputRef} type="file" accept="image/*" hidden onChange={attachPhoto} />
      </form>
    </section>
  );
}
