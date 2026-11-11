// Learn screen: a daily practice bar, an Anki-style card built from the learner's encounters,
// the two review buttons, and the lists of cards marked "Got it" or "Again".

import { useEffect, useRef, useState } from "react";
import type { CardStatus, Phrase } from "../contract";
import { formatDate } from "../format";
import { TrashIcon } from "./Icons";
import { useI18n } from "../preferences";

// One card face: the target phrase, or (when revealed) its meaning and pronunciation.
function CardFace({ card, revealed }: { card: Phrase; revealed: boolean }) {
  const { t } = useI18n();
  return (
    <>
      <strong>{card.target}</strong>
      {revealed ? (
        <>
          <span className="card-meaning">{card.meaning}</span>
          <span className="pronunciation">{card.pronunciation}</span>
        </>
      ) : (
        <span className="tap-hint">{t("learn.tapToReveal")}</span>
      )}
    </>
  );
}

export function Learn({ cards, status, markedAt, goal, reviewed, encounterCount, loading, error, onGenerate, onMark, onMove, onDelete }: {
  cards: Phrase[];
  status: Record<string, CardStatus>;
  markedAt: Record<string, number>;
  goal: number;
  reviewed: number;
  encounterCount: number;
  loading: boolean;
  error: string;
  onGenerate: () => void;
  onMark: (id: string, status: CardStatus) => void;
  onMove: (id: string, status: CardStatus) => void;
  onDelete: (id: string) => void;
}) {
  const { t } = useI18n();
  const [revealed, setRevealed] = useState(false);
  const [tab, setTab] = useState<CardStatus>("got-it");
  const [opened, setOpened] = useState<Phrase | null>(null); // card shown in the overlay
  const [openedRevealed, setOpenedRevealed] = useState(false);

  const current = cards.find((card) => !status[card.id]);
  // The lists show the most recently marked cards first.
  const byRecentMark = (a: Phrase, b: Phrase) => (markedAt[b.id] ?? 0) - (markedAt[a.id] ?? 0);
  const gotIt = cards.filter((card) => status[card.id] === "got-it").sort(byRecentMark);
  const again = cards.filter((card) => status[card.id] === "again").sort(byRecentMark);
  const filled = Math.min(reviewed, goal);
  const shown = tab === "got-it" ? gotIt : again;

  function mark(id: string, next: CardStatus) {
    onMark(id, next);
    setRevealed(false);
  }

  // The practice never stops: as soon as every card has a mark, the next batch is requested.
  const askedAgain = useRef(false);
  useEffect(() => {
    if (current) {
      askedAgain.current = false;
      return;
    }
    if (cards.length === 0 || loading || error || askedAgain.current) return;
    askedAgain.current = true;
    onGenerate();
  }, [current, cards.length, loading, error, onGenerate]);

  return (
    <section className="learn-screen">
      {/* How many cards were practised today, out of the goal from the profile's optional settings. */}
      <div className="daily-goal" aria-label={t("learn.progress", { reviewed, goal })}>
        <div className="daily-goal-bar" aria-hidden="true">
          {Array.from({ length: goal }, (_, index) => (
            <span key={index} className={index < filled ? "filled" : ""} />
          ))}
        </div>
        <small>{t("learn.today", { reviewed, goal })}</small>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {cards.length === 0 ? (
        <div className="learn-empty">
          <p>{t("learn.intro")}</p>
          <button className="primary-button compact" type="button" onClick={onGenerate} disabled={loading || encounterCount === 0}>
            {loading ? t("learn.creating") : t("learn.create")}
          </button>
          {encounterCount === 0 && <small>{t("learn.saveFirst")}</small>}
        </div>
      ) : current ? (
        <>
          {/* Where this word or phrase is useful, taken from the encounter it comes from. */}
          <p className="card-situation">{current.context}</p>
          <button className={`flash-card ${revealed ? "revealed" : ""}`} type="button" onClick={() => setRevealed(!revealed)} aria-label={revealed ? t("learn.hide") : t("learn.show")}>
            <CardFace card={current} revealed={revealed} />
          </button>
          <div className="practice-actions">
            <button className="again-button" type="button" onClick={() => mark(current.id, "again")}>↻<span>{t("learn.again")}</span></button>
            <button className="learned-button" type="button" onClick={() => mark(current.id, "got-it")}>✓<span>{t("learn.gotIt")}</span></button>
          </div>
        </>
      ) : (
        <div className="learn-empty">
          <p>{cards.length === 0 ? t("learn.intro") : error ? t("learn.failed") : t("learn.preparing")}</p>
          {!loading && (cards.length === 0 || error !== "") && (
            <button className="primary-button compact" type="button" onClick={onGenerate} disabled={encounterCount === 0}>
              {cards.length === 0 ? t("learn.create") : t("common.tryAgain")}
            </button>
          )}
          {cards.length === 0 && encounterCount === 0 && <small>{t("learn.saveFirst")}</small>}
        </div>
      )}

      {cards.length > 0 && (
        <div className="review">
          {/* The cards the learner marked, split by the two buttons. */}
          <div className="review-tabs">
            <button className={`review-tab ${tab === "got-it" ? "active" : ""}`} type="button" aria-pressed={tab === "got-it"} onClick={() => setTab("got-it")}>
              ✓ {t("learn.gotIt")} <b>{gotIt.length}</b>
            </button>
            <button className={`review-tab ${tab === "again" ? "active" : ""}`} type="button" aria-pressed={tab === "again"} onClick={() => setTab("again")}>
              ↻ {t("learn.again")} <b>{again.length}</b>
            </button>
          </div>
          <div className="review-list">
            {shown.length === 0 && <p className="review-empty">{t("learn.nothing")}</p>}
            {shown.map((card) => {
              const stamped = markedAt[card.id];
              return (
                <div className="review-row" key={card.id}>
                  <button className="review-open" type="button" onClick={() => { setOpened(card); setOpenedRevealed(false); }}>
                    <strong>{card.target}</strong>
                    <small>{card.meaning}</small>
                  </button>
                  {stamped ? <time className="review-date" dateTime={new Date(stamped).toISOString()}>{formatDate(stamped)}</time> : null}
                  <button className="review-delete" type="button" aria-label={t("common.deleteItem", { name: card.target })} onClick={() => onDelete(card.id)}>
                    <TrashIcon />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* A marked card, revealed full size; it can be moved to the other list or deleted. */}
      {opened && (
        <div className="sheet-overlay" onClick={() => setOpened(null)}>
          <div className="card-sheet" onClick={(event) => event.stopPropagation()}>
            <p className="card-situation">{opened.context}</p>
            <button className={`flash-card ${openedRevealed ? "revealed" : ""}`} type="button" onClick={() => setOpenedRevealed(!openedRevealed)} aria-label={openedRevealed ? t("learn.hide") : t("learn.show")}>
              <CardFace card={opened} revealed={openedRevealed} />
            </button>
            <div className="card-sheet-actions">
              <button className={`again-button ${status[opened.id] === "again" ? "current" : ""}`} type="button" onClick={() => { onMove(opened.id, "again"); setOpened(null); }}>
                ↻<span>{t("learn.again")}</span>
              </button>
              <button className={`learned-button ${status[opened.id] === "got-it" ? "current" : ""}`} type="button" onClick={() => { onMove(opened.id, "got-it"); setOpened(null); }}>
                ✓<span>{t("learn.gotIt")}</span>
              </button>
            </div>
            <button className="card-sheet-delete" type="button" onClick={() => { onDelete(opened.id); setOpened(null); }}>{t("learn.deleteCard")}</button>
          </div>
        </div>
      )}
    </section>
  );
}
