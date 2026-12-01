// Result screen of Translate: back to History, the photos (the chosen one opens full screen) with
// the 💡 tips button beside them, the text of the chosen photo as one card laid out like the scene
// (SceneText: translation shown, original revealed on a tap), and a
// follow-up conversation that takes typed or spoken questions and an optional photo.

import { useEffect, useRef, useState } from "react";
import { detectLanguage, type Encounter } from "../contract";
import { readPhotoFile } from "../photos";
import { useDictation } from "../speech";
import { getSupabase, photoBucket } from "../supabaseClient";
import { BackIcon, CloseIcon, ExpandIcon, GalleryIcon, MicIcon, StarIcon } from "./Icons";
import { Markdown } from "./Markdown";
import { SceneText } from "./SceneText";
import { useI18n } from "../preferences";

// The messages of the current conversation. Assistant messages before the first question
// (the automatic intro line of older encounters) are not part of it.
function conversationOf(messages: Encounter["messages"]) {
  const firstQuestion = messages.findIndex((message) => message.role === "user");
  return firstQuestion === -1 ? [] : messages.slice(firstQuestion);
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

// A photo of the encounter shown whole, on black. The small preview shows at once; the full photo
// is fetched from storage (a short-lived signed link) and replaces it when it has loaded.
function PhotoViewer({ thumbnail, path, label, onClose }: { thumbnail?: string; path?: string; label: string; onClose: () => void }) {
  const { t } = useI18n();
  const [full, setFull] = useState("");

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    getSupabase().storage.from(photoBucket).createSignedUrl(path, 600).then(({ data }) => {
      if (!cancelled && data?.signedUrl) setFull(data.signedUrl);
    }, () => undefined);
    return () => { cancelled = true; };
  }, [path]);
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  return (
    <div className="result-photo-viewer" role="dialog" aria-modal="true" aria-label={label} onClick={onClose}>
      {thumbnail && <img className="result-photo blurry" src={thumbnail} alt={full ? "" : label} />}
      {full && <img className="result-photo" src={full} alt={label} />}
      <button className="photo-viewer-close" type="button" aria-label={t("result.closePhoto")} onClick={onClose}><CloseIcon size={20} /></button>
    </div>
  );
}

export function TranslateResult({ active, streaming, answerDraft, question, setQuestion, onAsk, onBack, onToggleSaved, error, nativeLanguage, learningLanguage }: { active: Encounter; streaming: boolean; answerDraft: string; question: string; setQuestion: (value: string) => void; onAsk: (photo?: string) => Promise<void>; onBack: () => void; onToggleSaved: (saved: boolean) => void; error: string; nativeLanguage: string; learningLanguage: string }) {
  const { t } = useI18n();
  const [pending, setPending] = useState<{ text: string; photo: string } | null>(null); // asked, waiting for the answer
  const [tipsOpen, setTipsOpen] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [viewing, setViewing] = useState(false); // the chosen photo is open full screen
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
  const hasPhotos = pages.some((item) => item.thumbnail || item.photo);
  const showTabs = pages.length > 1 || hasPhotos;
  const hasTips = Boolean(tips.trim());
  const dictation = useDictation(!pending, question, setQuestion);

  function ask() {
    if ((!question.trim() && !photo) || pending || streaming) return;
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
        {/* Saved = any category (the plain star or one of the learner's own); tapping a filled star removes it from Saved. */}
        <button className={`result-star ${active.category ? "starred" : ""}`} type="button" disabled={streaming} aria-pressed={Boolean(active.category)} aria-label={active.category ? t("category.unstar") : t("result.save")} onClick={() => onToggleSaved(!active.category)}>
          <StarIcon size={20} filled={Boolean(active.category)} />
        </button>
      </div>

      {/* One compact headline for the encounter */}
      <div className="result-heading">
        <h1 className={`page-title ${active.title || !streaming ? "" : "pending-title"}`}>{active.title || (streaming ? t("camera.readingShort") : t("history.photos", { count: active.pages.length }))}</h1>
      </div>

      {/* The photos in the order taken, and the 💡 tips button on the right. The chosen photo is
          larger and opens full screen when tapped again; another one is chosen with one tap. */}
      {(showTabs || hasTips) && (
        <div className="result-strip">
          {showTabs && (
            <div className="page-tabs" role="tablist" aria-label={t("result.photos")}>
              {pages.map((item, index) => {
                const selected = index === pageIndex;
                const openable = selected && Boolean(item.thumbnail || item.photo);
                return (
                  <button
                    key={index}
                    className={`page-tab ${selected ? "active" : ""}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-label={openable ? t("result.openPhoto", { n: index + 1 }) : t("photo.label", { n: index + 1 })}
                    onClick={() => (openable ? setViewing(true) : setPageIndex(index))}
                  >
                    {item.thumbnail ? <img src={item.thumbnail} alt="" /> : <b>{index + 1}</b>}
                    {openable && <span className="page-tab-open" aria-hidden="true"><ExpandIcon size={13} /></span>}
                  </button>
                );
              })}
            </div>
          )}
          {hasTips && (
            <button className={`tips-button ${tipsOpen ? "open" : ""}`} type="button" aria-label={t("result.whatToDo")} aria-expanded={tipsOpen} onClick={() => setTipsOpen((open) => !open)}>
              <span aria-hidden="true">💡</span>
              <span className="tips-chevron" aria-hidden="true">{tipsOpen ? "▴" : "▾"}</span>
            </button>
          )}
        </div>
      )}

      {/* The most useful tips for the chosen mode, at most three: page-wide, pushing the texts down. */}
      {hasTips && tipsOpen && (
        <div className="tips open">
          <div className="tips-panel">
            <Markdown text={tips} />
          </div>
        </div>
      )}

      {/* The text of the chosen photo, laid out like the scene. The key resets what is revealed for another encounter or page. */}
      <div className="page-pair" key={`${active.id}-${pageIndex}`} onTouchStart={(event) => { swipeStartX.current = insideScrollable(event.target) ? null : event.touches[0].clientX; }} onTouchEnd={handleSwipeEnd}>
        <SceneText page={page} streaming={streaming} language={active.languages.from && active.languages.from !== detectLanguage ? active.languages.from : learningLanguage} />
      </div>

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
              {answerDraft ? <div className="message ai"><Markdown text={answerDraft} /></div> : <div className="message ai thinking">{t("result.thinking")}</div>}
            </>
          )}
        </div>
      )}
      {viewing && <PhotoViewer key={pageIndex} thumbnail={page.thumbnail} path={page.photo} label={t("photo.label", { n: pageIndex + 1 })} onClose={() => setViewing(false)} />}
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
        <button className="ask-send" type="submit" aria-label={t("result.ask")} disabled={(!question.trim() && !photo) || Boolean(pending) || streaming}>↑</button>
        <input ref={photoInputRef} type="file" accept="image/*" hidden onChange={attachPhoto} />
      </form>
    </section>
  );
}
