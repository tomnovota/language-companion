// The text of one translated photo (or a conversation) as one integrated card laid out like the
// scene: each piece in its place and look (a title, a heading, a menu item with its price, a
// button, a warning…), shown in the learner's language. Tapping a piece reveals its original with
// the pronunciation and a button to hear it; "Show originals" reveals them all.

import { useState } from "react";
import { pieceRoles, type EncounterPage, type TextPiece } from "../contract";
import { canSpeak, speak, speechCode } from "../speech";
import { useI18n } from "../preferences";
import { SpeakerIcon } from "./Icons";
import { Markdown } from "./Markdown";

const knownRoles: readonly string[] = pieceRoles;

/** Consecutive pieces of the same group, which stand together in one area of the scene. */
function groupsOf(pieces: TextPiece[]) {
  const groups: { piece: TextPiece; index: number }[][] = [];
  pieces.forEach((piece, index) => {
    const last = groups[groups.length - 1];
    if (last && pieces[index - 1].group === piece.group) last.push({ piece, index });
    else groups.push([{ piece, index }]);
  });
  return groups;
}

function Piece({ piece, open, onToggle, language }: { piece: TextPiece; open: boolean; onToggle: () => void; language: string }) {
  const { t } = useI18n();
  const known = knownRoles.includes(piece.role);
  const shown = piece.translation.trim() || piece.original;
  // Nothing to reveal when the piece reads the same in both languages (a number, a brand name).
  const revealable = piece.original.trim() !== "" && piece.original.trim() !== piece.translation.trim();
  return (
    <div className={`piece piece-${known ? piece.role : "other"} align-${piece.align} ${open ? "open" : ""}`}>
      <button className="piece-main" type="button" aria-expanded={revealable ? open : undefined} disabled={!revealable} onClick={onToggle}>
        {!known && <span className="piece-tag">{piece.role}</span>}
        <span className="piece-text">{shown}</span>
        {piece.value && <span className="piece-value">{piece.value}</span>}
      </button>
      {open && revealable && (
        <div className="piece-original">
          <span className="piece-original-text">
            <span lang={speechCode(language)}>{piece.original}</span>
            {piece.pronunciation && <small>{piece.pronunciation}</small>}
          </span>
          {canSpeak() && (
            <button className="piece-speak" type="button" aria-label={t("scene.listen")} onClick={() => speak(piece.original, language)}>
              <SpeakerIcon size={17} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** language: the language of the originals, for reading them aloud. streaming: more pieces are still coming. */
export function SceneText({ page, language, streaming = false }: { page: EncounterPage; language: string; streaming?: boolean }) {
  const { t, upper } = useI18n();
  const pieces = page.pieces ?? [];
  const [open, setOpen] = useState<Set<number>>(() => new Set());
  const revealable = pieces.map((piece, index) => ({ piece, index })).filter(({ piece }) => piece.original.trim() && piece.original.trim() !== piece.translation.trim()).map(({ index }) => index);
  const allOpen = revealable.length > 0 && revealable.every((index) => open.has(index));

  // A page without pieces (no readable text) shows its plain text; while it is read, a placeholder.
  if (pieces.length === 0 && streaming) {
    return (
      <div className="scene-paper scene-empty">
        <span className="scene-writing" aria-label={t("camera.readingShort")}><i /><i /><i /></span>
      </div>
    );
  }
  if (pieces.length === 0) {
    return (
      <div className="scene-paper scene-empty">
        <Markdown text={page.translation.trim() || page.original} />
      </div>
    );
  }

  function toggle(index: number) {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }
  const chat = pieces.every((piece) => piece.role === "me" || piece.role === "them");

  return (
    <div className={`scene ${chat ? "scene-chat" : ""}`}>
      <div className="scene-bar">
        <span className="scene-layout">{page.layout ? upper(page.layout) : ""}</span>
        {revealable.length > 0 && (
          <button className="scene-reveal-all" type="button" onClick={() => setOpen(allOpen ? new Set() : new Set(revealable))}>
            {t(allOpen ? "scene.hideOriginals" : "scene.showOriginals")}
          </button>
        )}
      </div>
      <div className="scene-paper">
        {groupsOf(pieces).map((group) => (
          <div key={group[0].index} className="scene-group">
            {group.map(({ piece, index }) => (
              <Piece key={index} piece={piece} open={open.has(index)} onToggle={() => toggle(index)} language={language} />
            ))}
          </div>
        ))}
        {streaming && <span className="scene-writing" aria-label={t("camera.readingShort")}><i /><i /><i /></span>}
      </div>
      {open.size === 0 && revealable.length > 0 && <p className="scene-hint">{t("scene.tapHint")}</p>}
    </div>
  );
}
