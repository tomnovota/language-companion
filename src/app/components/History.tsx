"use client";

// Saved screen: the encounters, filtered by category. An encounter has no category until the
// learner puts it into "Favorites" (starred) or a category of their own. Each row has a category
// button next to delete. The chips on top stay the same however many categories there are:
// All, Favorites, More (the learner's own categories, in a dialog) and New.

import { useState } from "react";
import { createPortal } from "react-dom";
import { favoritesCategory, uncategorized, type Encounter } from "../contract";
import { formatDateTime } from "../format";
import { CloseIcon, FolderIcon, PlusIcon, StarIcon, TrashIcon } from "./Icons";
import { scenarioDetails, scenarioLabel } from "./TranslateHome";
import { useI18n, type I18n } from "../preferences";

const allFilter = "All";

// Colour of each category: text/icon colour and a light background for tags. Favorites is always
// orange; a custom category gets a colour from its name, so it keeps it when others are added or deleted.
const palette = [
  { color: "#3d6fb6", soft: "#e3ecf8" },
  { color: "#7a55b0", soft: "#eee6f7" },
  { color: "#2f8a8a", soft: "#dcf1f0" },
  { color: "#b5476b", soft: "#f8e3ea" },
  { color: "#a8701a", soft: "#f7ecd8" },
  { color: "#4b5bb5", soft: "#e5e8f8" },
  { color: "#6c7f2a", soft: "#edf1dc" },
  { color: "#8a5a3c", soft: "#f3e8e0" }
];
const favoritesColor = { color: "#d98a1f", soft: "#fdf0dc" };

function categoryColor(category: string) {
  if (category === favoritesCategory) return favoritesColor;
  let hash = 0;
  for (const char of category) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return palette[hash % palette.length];
}

/** CSS variables that colour an element after its category (see .cat-colored in globals.css). */
function colorStyle(category: string) {
  const { color, soft } = categoryColor(category);
  return { "--cat": color, "--cat-soft": soft } as React.CSSProperties;
}

/**
 * The name of a category in the interface language. The built-in ones are stored in English
 * ("Favorites", "Uncategorized") and translated here; the learner's own names stay as typed.
 */
function categoryName(category: string, t: I18n["t"]) {
  if (category === allFilter) return t("category.all");
  if (category === favoritesCategory) return t("category.favorites");
  if (category === uncategorized) return t("category.uncategorized");
  return category;
}

/** The category an encounter is shown under. */
export function categoryOf(item: Encounter) {
  return item.category || uncategorized;
}

// Centred dialog for choosing a category, or (with `onChoose` absent) only creating one.
function CategoryDialog({ title, current, categories, onChoose, onCreate, onDeleteCategory, onClose }: { title: string; current?: string; categories: string[]; onChoose?: (category: string) => void; onCreate: (name: string) => void; onDeleteCategory: (name: string) => void; onClose: () => void }) {
  const { t, upper } = useI18n();
  const [name, setName] = useState("");
  const [confirming, setConfirming] = useState(""); // custom category waiting for the delete confirmation
  const builtIn = [favoritesCategory];
  const trimmed = name.trim();
  const exists = [...builtIn, uncategorized, ...categories].some((item) => [item, categoryName(item, t)].some((known) => known.toLowerCase() === trimmed.toLowerCase()));

  function create() {
    if (!trimmed || exists) return;
    onCreate(trimmed);
    if (onChoose) onChoose(trimmed);
    else onClose();
  }

  const option = (category: string, custom: boolean) => (
    <div key={category} className={`category-option ${current === category ? "selected" : ""}`}>
      <button className="category-choose" type="button" onClick={() => onChoose?.(category)}>
        <span className="category-icon cat-colored" style={colorStyle(category)}>{category === favoritesCategory ? <StarIcon size={16} filled /> : <FolderIcon size={16} />}</span>
        <span className="category-name">{categoryName(category, t)}</span>
        {current === category && <span className="mode-option-check">✓</span>}
      </button>
      {custom && (confirming === category
        ? <button className="category-confirm" type="button" onClick={() => { onDeleteCategory(category); setConfirming(""); }}>{t("category.confirmDelete")}</button>
        : <button className="category-delete" type="button" aria-label={t("category.delete", { name: category })} onClick={() => setConfirming(category)}><TrashIcon size={15} /></button>)}
    </div>
  );

  return createPortal(
    <div className="select-sheet-layer" onClick={onClose}>
      <div className="category-dialog" role="dialog" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <div className="select-sheet-head">
          <span className="language-picker-title">{upper(title)}</span>
          <button className="select-sheet-close" type="button" aria-label={t("common.close")} onClick={onClose}>✕</button>
        </div>
        {onChoose && (
          <div className="category-list">
            {builtIn.map((category) => option(category, false))}
            {categories.map((category) => option(category, true))}
          </div>
        )}
        {onChoose && current && current !== uncategorized && (
          <button className="category-remove" type="button" onClick={() => onChoose(uncategorized)}><CloseIcon size={14} /> {t("category.removeFrom", { name: categoryName(current, t) })}</button>
        )}
        <form className="category-new" onSubmit={(event) => { event.preventDefault(); create(); }}>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder={t("category.newPlaceholder")} aria-label={t("category.newName")} maxLength={30} autoFocus={!onChoose} />
          <button type="submit" disabled={!trimmed || exists} aria-label={t("category.create")}><PlusIcon size={16} /></button>
        </form>
        {trimmed && exists && <small className="category-hint">{t("category.exists")}</small>}
      </div>
    </div>,
    document.body
  );
}

// Centred dialog listing the learner's own categories, to filter the list by one of them.
function MoreCategoriesDialog({ categories, active, count, onChoose, onCreate, onClose }: { categories: string[]; active: string; count: (category: string) => number; onChoose: (category: string) => void; onCreate: () => void; onClose: () => void }) {
  const { t, upper } = useI18n();
  return createPortal(
    <div className="select-sheet-layer" onClick={onClose}>
      <div className="category-dialog" role="dialog" aria-label={t("category.mine")} onClick={(event) => event.stopPropagation()}>
        <div className="select-sheet-head">
          <span className="language-picker-title">{upper(t("category.mine"))}</span>
          <button className="select-sheet-close" type="button" aria-label={t("common.close")} onClick={onClose}>✕</button>
        </div>
        <div className="category-list">
          {categories.map((category) => (
            <div key={category} className={`category-option ${active === category ? "selected" : ""}`}>
              <button className="category-choose" type="button" onClick={() => onChoose(category)}>
                <span className="category-icon cat-colored" style={colorStyle(category)}><FolderIcon size={16} /></span>
                <span className="category-name">{category}</span>
                <b className="category-count">{count(category)}</b>
                {active === category && <span className="mode-option-check">✓</span>}
              </button>
            </div>
          ))}
          {categories.length === 0 && <p className="history-empty">{t("category.mineEmpty")}</p>}
        </div>
        <button className="category-remove" type="button" onClick={onCreate}><PlusIcon size={14} /> {t("category.new")}</button>
      </div>
    </div>,
    document.body
  );
}

export function History({ encounters, categories, onOpen, onDelete, onSetCategory, onCreateCategory, onDeleteCategory }: { encounters: Encounter[]; categories: string[]; onOpen: (item: Encounter) => void; onDelete: (id: string) => void; onSetCategory: (id: string, category: string) => void; onCreateCategory: (name: string) => void; onDeleteCategory: (name: string) => void }) {
  const { t } = useI18n();
  const [filter, setFilter] = useState(allFilter);
  const [assigning, setAssigning] = useState<Encounter | null>(null); // the encounter whose category is being chosen
  const [creating, setCreating] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const filters = [allFilter, favoritesCategory, ...categories];
  const customActive = categories.includes(filter);
  const activeFilter = filters.includes(filter) ? filter : allFilter; // a deleted category falls back to All
  const shown = activeFilter === allFilter ? encounters : encounters.filter((item) => categoryOf(item) === activeFilter);
  const count = (category: string) => (category === allFilter ? encounters.length : encounters.filter((item) => categoryOf(item) === category).length);

  return (
    <section className="history-screen">
      <div className="category-chips" role="tablist" aria-label={t("history.categories")}>
        {[allFilter, favoritesCategory].map((category) => (
          <button key={category} className={`category-chip ${category === activeFilter ? "active" : ""}`} type="button" role="tab" aria-selected={category === activeFilter} onClick={() => setFilter(category)}>
            {category === favoritesCategory && <StarIcon size={13} filled />}
            {categoryName(category, t)}
            <b>{count(category)}</b>
          </button>
        ))}
        {/* The learner's own categories sit behind one chip, which shows the chosen one by name. */}
        {categories.length > 0 && (
          <button className={`category-chip more ${customActive ? "active cat-colored" : ""}`} style={customActive ? colorStyle(activeFilter) : undefined} type="button" role="tab" aria-selected={customActive} aria-haspopup="dialog" onClick={() => setMoreOpen(true)}>
            <span className="category-chip-name">{customActive ? activeFilter : t("category.more")}</span>
            {customActive ? <b>{count(activeFilter)}</b> : <b>{categories.length}</b>}
            <span aria-hidden="true">▾</span>
          </button>
        )}
        <button className="category-chip add" type="button" aria-label={t("category.new")} onClick={() => setCreating(true)}><PlusIcon size={14} /></button>
      </div>

      <div className="timeline">
        {shown.map((item) => {
          const category = categoryOf(item);
          return (
            <div className="history-row" key={item.id}>
              <button className="history-open" onClick={() => onOpen(item)}>
                {/* The icon shows which help mode the encounter came from; 💬 marks a spoken conversation. */}
                <span className="timeline-dot" title={item.dialogue ? t("history.conversation") : scenarioLabel(item.helpMode, t)}>{item.dialogue ? "💬" : scenarioDetails[item.helpMode]?.icon ?? "✦"}</span>
                <span className="history-copy">
                  <strong>{item.title}</strong>
                  <span className="history-meta">
                    <time className="history-date" dateTime={new Date(item.createdAt).toISOString()}>{formatDateTime(item.createdAt)}</time>
                    {activeFilter !== category && category !== uncategorized && category !== favoritesCategory && <span className="history-tag cat-colored" style={colorStyle(category)}>{category}</span>}
                    {item.pages.length > 1 && <span className="history-tag">{t("history.photos", { count: item.pages.length })}</span>}
                  </span>
                </span>
                <b>›</b>
              </button>
              <button className={`history-category ${category !== uncategorized ? "filed cat-colored" : ""}`} style={category !== uncategorized ? colorStyle(category) : undefined} type="button" aria-label={t("history.categoryOf", { title: item.title, category: categoryName(category, t) })} onClick={() => setAssigning(item)}>
                {category === favoritesCategory ? <StarIcon filled /> : <FolderIcon />}
              </button>
              <button className="history-delete" type="button" aria-label={t("common.deleteItem", { name: item.title })} onClick={() => onDelete(item.id)}>
                <TrashIcon />
              </button>
            </div>
          );
        })}
        {shown.length === 0 && (
          <p className="history-empty">
            {activeFilter === allFilter ? t("history.empty") : t("history.emptyCategory", { category: categoryName(activeFilter, t) })}
          </p>
        )}
      </div>

      {assigning && (
        <CategoryDialog
          title={t("category.title")}
          current={categoryOf(assigning)}
          categories={categories}
          onChoose={(category) => { onSetCategory(assigning.id, category); setAssigning(null); }}
          onCreate={onCreateCategory}
          onDeleteCategory={onDeleteCategory}
          onClose={() => setAssigning(null)}
        />
      )}
      {moreOpen && <MoreCategoriesDialog categories={categories} active={activeFilter} count={count} onChoose={(category) => { setFilter(category); setMoreOpen(false); }} onCreate={() => { setMoreOpen(false); setCreating(true); }} onClose={() => setMoreOpen(false)} />}
      {creating && <CategoryDialog title={t("category.new")} categories={categories} onCreate={onCreateCategory} onDeleteCategory={onDeleteCategory} onClose={() => setCreating(false)} />}
    </section>
  );
}
