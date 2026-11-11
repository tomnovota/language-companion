"use client";

// A profile field that opens a searchable list in a bottom sheet: the language and country
// pickers of the profile. Each option has a flag, and can also be found by its extra search
// terms (a language's own name, a country's code).

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SearchIcon } from "./Icons";

export type SelectOption = { value: string; label: string; flag: string; detail?: string; keywords?: string };

export function SelectField({ label, value, options, onChange, placeholder, pinned = [] }: { label: string; value: string; options: SelectOption[]; onChange: (value: string) => void; placeholder: string; pinned?: string[] }) {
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
      {open && <SelectSheet title={label} value={value} options={options} pinned={pinned} onChoose={(chosen) => { onChange(chosen); setOpen(false); }} onClose={() => setOpen(false)} />}
    </div>
  );
}

function SelectSheet({ title, value, options, pinned, onChoose, onClose }: { title: string; value: string; options: SelectOption[]; pinned: string[]; onChoose: (value: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const selectedRef = useRef<HTMLButtonElement>(null);

  // Escape closes the sheet; the page behind it does not scroll while it is open.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    selectedRef.current?.scrollIntoView({ block: "center" });
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const search = query.trim().toLowerCase();
  const matches = (option: SelectOption) => !search || `${option.label} ${option.keywords ?? ""}`.toLowerCase().includes(search);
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

  // Rendered into <body>, so the styles of the form around the field do not reach the sheet.
  return createPortal(
    <div className="select-sheet-layer" onClick={onClose}>
      <div className="select-sheet" role="dialog" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <div className="select-sheet-head">
          <span className="language-picker-title">{title.toUpperCase()}</span>
          <button className="select-sheet-close" type="button" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        <label className="language-search">
          <SearchIcon />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search…" aria-label={`Search ${title.toLowerCase()}`} />
        </label>
        <div className="language-list select-sheet-list">
          {custom && !search && row(custom, "custom")}
          {suggested.length > 0 && (
            <>
              <div className="language-section">SUGGESTED</div>
              {suggested.map((option) => row(option, `pinned-${option.value}`))}
              <div className="language-section">ALL</div>
            </>
          )}
          {filtered.map((option) => row(option, option.value))}
          {filtered.length === 0 && (
            query.trim()
              ? <button className="language-row" type="button" onClick={() => onChoose(query.trim())}><span className="select-row-flag" aria-hidden="true">🌐</span><span className="language-name">Use “{query.trim()}”</span></button>
              : <p className="language-empty">Nothing found.</p>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
