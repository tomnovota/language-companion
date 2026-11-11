"use client";

// Profile screen in three groups: the main settings every answer depends on, personal details
// that let the AI tailor its help, and settings of the Learn screen.

import { useState, type ReactNode } from "react";
import { SelectField, type SelectOption } from "./SelectSheet";
import type { Profile } from "../contract";
import type { SyncStatus } from "../sync";
import { countryList, flagOf, languageLevels, languageList } from "../places";

const languageOptions: SelectOption[] = languageList.map((language) => ({ value: language.name, label: language.name, flag: flagOf(language.flagCountry), detail: language.endonym !== language.name ? language.endonym : undefined, keywords: `${language.endonym} ${language.short}` }));
const countryOptions: SelectOption[] = countryList.map((country) => ({ value: country.name, label: country.name, flag: flagOf(country.code), keywords: country.code }));

// A group of settings that can be folded away; the main group is always open.
function SettingsGroup({ title, hint, children, collapsible = false }: { title: string; hint: string; children: ReactNode; collapsible?: boolean }) {
  const [open, setOpen] = useState(!collapsible);
  return (
    <section className="settings-group">
      {collapsible
        ? <button className="optional-toggle" type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}><span className="settings-group-title">{title}<small>{hint}</small></span><span className="optional-toggle-icon">{open ? "−" : "+"}</span></button>
        : <div className="settings-label settings-group-title">{title}<small>{hint}</small></div>}
      {open && <div className="form-card">{children}</div>}
    </section>
  );
}

// Language level as an axis with one checkpoint per level, from no knowledge to advanced. The
// checkpoints can be tapped, and the range input underneath makes the axis draggable and
// keyboard-accessible.
function LevelAxis({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const found = languageLevels.findIndex((level) => level.value === value);
  const index = found < 0 ? 1 : found; // an unknown level is shown as Beginner until changed
  const last = languageLevels.length - 1;
  const percent = (step: number) => `${(step / last) * 100}%`;
  return (
    <div className="select-field">
      <span className="select-field-label">Language level</span>
      <div className="level-axis">
        <div className="level-track" aria-hidden="true">
          <div className="level-fill" style={{ width: percent(index) }} />
          {languageLevels.map((level, step) => <span key={level.value} className={`level-dot ${step <= index ? "reached" : ""} ${step === index ? "current" : ""}`} style={{ left: percent(step) }} />)}
        </div>
        <input className="level-range" type="range" min={0} max={last} step={1} value={index} onChange={(event) => onChange(languageLevels[Number(event.target.value)].value)} aria-label="Language level" aria-valuetext={languageLevels[index].label} />
        <div className="level-labels">
          {languageLevels.map((level, step) => (
            <button key={level.value} className={`level-label ${step === index ? "current" : ""}`} type="button" tabIndex={-1} style={{ left: percent(step) }} onClick={() => onChange(level.value)}>{level.label}</button>
          ))}
        </div>
      </div>
      <span className="level-hint">{languageLevels[index].hint}</span>
    </div>
  );
}

export type AccountActions = { email: string; syncStatus: SyncStatus; onSignOut: () => Promise<void>; onDeleteAccount: () => Promise<void> };

const syncNotes: Record<SyncStatus, string> = {
  saved: "Changes are saved to your account automatically.",
  saving: "Saving to your account…",
  offline: "Offline: changes are kept on this phone and saved to your account when you are back online."
};

// Every change is stored right away (page.tsx keeps it on the phone and sends it to the account),
// so the screen has no save button.
export function ProfileScreen({ profile, setProfile, account }: { profile: Profile; setProfile: (profile: Profile) => void; account: AccountActions }) {
  const [busy, setBusy] = useState(false);
  const run = (action: () => Promise<void>) => {
    setBusy(true);
    void action().finally(() => setBusy(false));
  };
  const update = (key: keyof Profile, value: string) => setProfile({ ...profile, [key]: value });
  // The learner's two languages are suggested at the top of both language lists.
  const pinnedLanguages = [profile.learning, profile.native].filter(Boolean);

  return (
    <section className="profile-screen">
      <SettingsGroup title="Main" hint="Used in every translation and card">
        <SelectField label="Native language" value={profile.native} options={languageOptions} pinned={pinnedLanguages} onChange={(value) => update("native", value)} placeholder="Choose a language" />
        <SelectField label="Language I'm learning" value={profile.learning} options={languageOptions} pinned={pinnedLanguages} onChange={(value) => update("learning", value)} placeholder="Choose a language" />
        <SelectField label="Destination country" value={profile.country} options={countryOptions} onChange={(value) => update("country", value)} placeholder="Choose a country" />
        <LevelAxis value={profile.level} onChange={(value) => update("level", value)} />
      </SettingsGroup>

      <SettingsGroup title="Personal" hint="Optional · helps the AI tailor its advice" collapsible>
        <label>Reason for travel<input value={profile.reason} onChange={(event) => update("reason", event.target.value)} placeholder="e.g. university exchange" /></label>
        <label>Nationality<input value={profile.nationality} onChange={(event) => update("nationality", event.target.value)} /></label>
        <label>Age<input value={profile.age} onChange={(event) => update("age", event.target.value)} inputMode="numeric" /></label>
        <label>Occupation<input value={profile.occupation} onChange={(event) => update("occupation", event.target.value)} /></label>
        <label>Personal note<textarea value={profile.note} onChange={(event) => update("note", event.target.value)} placeholder="Allergies, university, accessibility needs..." rows={3} /></label>
        <label>Personalize Language Companion<textarea value={profile.feedback} onChange={(event) => update("feedback", event.target.value)} placeholder="e.g. make learning cards only from things related to restaurants" rows={3} /></label>
      </SettingsGroup>

      <SettingsGroup title="Learning" hint="Settings of the Learn screen" collapsible>
        <label>Cards to practise per day<input value={profile.dailyGoal} onChange={(event) => update("dailyGoal", event.target.value)} inputMode="numeric" placeholder="10" /></label>
      </SettingsGroup>

      <SettingsGroup title="Account" hint={account.email} collapsible>
        <div className="account-actions">
          <button className="account-button" type="button" disabled={busy} onClick={() => run(account.onSignOut)}>Sign out</button>
          <button className="account-button danger" type="button" disabled={busy} onClick={() => run(account.onDeleteAccount)}>Delete account and data</button>
          <a className="account-link" href="/privacy">Privacy</a>
        </div>
      </SettingsGroup>

      <p className={`autosave-note ${account.syncStatus}`} role="status">{syncNotes[account.syncStatus]}</p>
    </section>
  );
}
