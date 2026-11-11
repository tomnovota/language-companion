"use client";

// A profile field that opens a searchable list in a bottom sheet: the language and country
// pickers of the profile. Each option has a flag, and can also be found by its extra search
// terms (a language's own name, a country's code).

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SearchIcon } from "./Icons";
import { useI18n } from "../preferences";

export type SelectOption = { value: string; label: string; flag: string; detail?: string; keywords?: string };

// allowCustom: a search with no match offers to use the typed text as the value (e.g. a country
// that is not in the list). Off for fixed choices such as the app language.
export function SelectField({ label, value, options, onChange, placeholder, pinned = [], allowCustom = true, hint }: { label: string; value: string; options: SelectOption[]; onChange: (value: string) => void; placeholder: string; pinned?: string[]; allowCustom?: boolean; hint?: string }) {
  const [open, setOpen] = useState(false);
  const current = options.find((option) => option.value === value);
  return (
    <div className="select-field">
      <span className="select-field-label">{label}</span>
      <button className="select-field-button" type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span className="select-flag" aria-hidden="true">{current?.flag ?? (value ? "🌐" : "")}</span>
        <span className={`select-value ${value ? "" : "empty"}`}>{current?.label ?? (value || placeholder)}</span>
        <span className="select-chevron" aria-hidden="true">›</span>
      </button>
      {hint && <span className="level-hint">{hint}</span>}
      {open && <SelectSheet title={label} value={value} options={options} pinned={pinned} allowCustom={allowCustom} onChoose={(chosen) => { onChange(chosen); setOpen(false); }} onClose={() => setOpen(false)} />}
    </div>
  );
}

function SelectSheet({ title, value, options, pinned, allowCustom, onChoose, onClose }: { title: string; value: string; options: SelectOption[]; pinned: string[]; allowCustom: boolean; onChoose: (value: string) => void; onClose: () => void }) {
  const { t, upper } = useI18n();

  // Escape closes the sheet; the page behind it does not scroll while it is open.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  // Rendered into <body>, so the styles of the form around the field do not reach the sheet.
  return createPortal(
    <div className="select-sheet-layer" onClick={onClose}>
      <div className="select-sheet" role="dialog" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <div className="select-sheet-head">
          <span className="language-picker-title">{upper(title)}</span>
          <button className="select-sheet-close" type="button" aria-label={t("common.close")} onClick={onClose}>✕</button>
        </div>
        <SelectList title={title} value={value} options={options} pinned={pinned} allowCustom={allowCustom} onChoose={onChoose} />
      </div>
    </div>,
    document.body
  );
}

/**
 * The search field and the list of options, with the pinned options suggested on top. Used by
 * the sheet above and, inline, by the welcome screen. The chosen option is scrolled into view
 * when the list opens.
 */
export function SelectList({ title, value, options, pinned = [], allowCustom = true, onChoose, className = "" }: { title: string; value: string; options: SelectOption[]; pinned?: string[]; allowCustom?: boolean; onChoose: (value: string) => void; className?: string }) {
  const { t, upper } = useI18n();
  const [query, setQuery] = useState("");
  const selectedRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Only the list scrolls to the chosen option, not the page around it (the list can be inline).
  useEffect(() => {
    const list = listRef.current;
    const selected = selectedRef.current;
    if (!list || !selected) return;
    const offset = selected.getBoundingClientRect().top - list.getBoundingClientRect().top;
    list.scrollTop += offset - (list.clientHeight - selected.offsetHeight) / 2;
  }, []);

  const search = query.trim().toLowerCase();
  const matches = (option: SelectOption) => !search || `${option.label} ${option.detail ?? ""} ${option.keywords ?? ""}`.toLowerCase().includes(search);
  const filtered = options.filter(matches);
  const suggested = search ? [] : pinned.map((item) => options.find((option) => option.value === item)).filter((option): option is SelectOption => Boolean(option));
  // A value typed by hand in an older version stays selectable even though it is not in the list.
  const custom = value && !options.some((option) => option.value === value) ? { value, label: value, flag: "🌐" } : null;

  const row = (option: SelectOption, key: string) => (
    <button key={key} ref={option.value === value && !key.startsWith("pinned") ? selectedRef : undefined} className={`language-row ${option.value === value ? "selected" : ""}`} type="button" onClick={() => onChoose(option.value)}>
      <span className="select-row-flag" aria-hidden="true">{option.flag}</span>
      <span className="language-name">
        {option.label}
        {option.detail && <small className="select-row-detail">{option.detail}</small>}
      </span>
      {option.value === value && <span className="mode-option-check">✓</span>}
    </button>
  );

  return (
    <>
      <label className="language-search">
        <SearchIcon />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("select.search")} aria-label={t("select.searchIn", { title })} />
      </label>
      <div ref={listRef} className={`language-list select-sheet-list ${className}`}>
        {custom && !search && row(custom, "custom")}
        {suggested.length > 0 && (
          <>
            <div className="language-section">{upper(t("select.suggested"))}</div>
            {suggested.map((option) => row(option, `pinned-${option.value}`))}
            <div className="language-section">{upper(t("select.all"))}</div>
          </>
        )}
        {filtered.map((option) => row(option, option.value))}
        {filtered.length === 0 && (
          query.trim() && allowCustom
            ? <button className="language-row" type="button" onClick={() => onChoose(query.trim())}><span className="select-row-flag" aria-hidden="true">🌐</span><span className="language-name">{t("select.use", { value: query.trim() })}</span></button>
            : <p className="language-empty">{t("select.none")}</p>
        )}
      </div>
    </>
  );
}
