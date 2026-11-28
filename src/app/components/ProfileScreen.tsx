"use client";

// Profile screen in groups: the main settings every answer depends on (the native language is
// also the language of the app, see page.tsx), the app's appearance, personal details that let
// the AI tailor its help, settings of the Learn screen and what the app remembers about the
// learner (AgentMemory).

import { useMemo, useState, type ReactNode } from "react";
import { SelectField, type SelectOption } from "./SelectSheet";
import { AgentMemory, type AgentRun } from "./AgentMemory";
import type { Profile } from "../contract";
import type { SyncStatus } from "../sync";
import { countryList, flagOf, languageLevels, languageList } from "../places";
import { locales, themePreferences } from "../i18n";
import { useI18n, usePreferences, type I18n } from "../preferences";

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
  const { t } = useI18n();
  const found = languageLevels.findIndex((level) => level.value === value);
  const index = found < 0 ? 1 : found; // an unknown level is shown as Beginner until changed
  const last = languageLevels.length - 1;
  const percent = (step: number) => `${(step / last) * 100}%`;
  const label = (step: number) => t(`level.${step}` as `level.${0 | 1 | 2 | 3}`);
  return (
    <div className="select-field">
      <span className="select-field-label">{t("profile.level")}</span>
      <div className="level-axis">
        <div className="level-track" aria-hidden="true">
          <div className="level-fill" style={{ width: percent(index) }} />
          {languageLevels.map((level, step) => <span key={level.value} className={`level-dot ${step <= index ? "reached" : ""} ${step === index ? "current" : ""}`} style={{ left: percent(step) }} />)}
        </div>
        <input className="level-range" type="range" min={0} max={last} step={1} value={index} onChange={(event) => onChange(languageLevels[Number(event.target.value)].value)} aria-label={t("profile.level")} aria-valuetext={label(index)} />
        <div className="level-labels">
          {languageLevels.map((level, step) => (
            <button key={level.value} className={`level-label ${step === index ? "current" : ""}`} type="button" tabIndex={-1} style={{ left: percent(step) }} onClick={() => onChange(level.value)}>{label(step)}</button>
          ))}
        </div>
      </div>
      <span className="level-hint">{t(`level.${index}.hint` as `level.${0 | 1 | 2 | 3}.hint`)}</span>
    </div>
  );
}

// Language and country options named in the interface language and sorted in its alphabetical
// order. The value stays the English name, which is what is stored and sent to the AI; the
// English name and the language's own name can be searched too.
export function useProfileOptions({ locale, languageName, countryName }: I18n) {
  return useMemo(() => {
    const collator = new Intl.Collator(locales[locale].tag);
    const byLabel = (a: SelectOption, b: SelectOption) => collator.compare(a.label, b.label);
    const languages: SelectOption[] = languageList.map((language) => {
      const label = languageName(language.name);
      return { value: language.name, label, flag: flagOf(language.flagCountry), detail: language.endonym !== label ? language.endonym : undefined, keywords: `${language.name} ${language.endonym} ${language.short}` };
    }).sort(byLabel);
    const countries: SelectOption[] = countryList.map((country) => ({ value: country.name, label: countryName(country.name), flag: flagOf(country.code), keywords: `${country.name} ${country.code}` })).sort(byLabel);
    return { languages, countries };
  }, [locale, languageName, countryName]);
}

// Light / dark / follow the phone, as three buttons side by side.
function ThemeSwitch() {
  const { t } = useI18n();
  const { theme, setTheme } = usePreferences();
  return (
    <div className="select-field">
      <span className="select-field-label">{t("profile.theme")}</span>
      <div className="segmented" role="radiogroup" aria-label={t("profile.theme")}>
        {themePreferences.map((item) => (
          <button key={item} className={`segmented-option ${theme === item ? "active" : ""}`} type="button" role="radio" aria-checked={theme === item} onClick={() => setTheme(item)}>
            <span aria-hidden="true">{item === "system" ? "◐" : item === "light" ? "☀" : "☾"}</span>
            {t(`theme.${item}`)}
          </button>
        ))}
      </div>
    </div>
  );
}

export type AccountActions = { email: string; syncStatus: SyncStatus; onSignOut: () => Promise<void>; onDeleteAccount: () => Promise<void> };

// Every change is stored right away (page.tsx keeps it on the phone and sends it to the account),
// so the screen has no save button.
export function ProfileScreen({ profile, setProfile, account, agentRuns }: { profile: Profile; setProfile: (profile: Profile) => void; account: AccountActions; agentRuns: AgentRun[] }) {
  const i18n = useI18n();
  const { t } = i18n;
  const options = useProfileOptions(i18n);
  const [busy, setBusy] = useState(false);
  // "What the app knows about you" opens as a screen of its own, with a way back here.
  const [memoryOpen, setMemoryOpen] = useState(false);
  const run = (action: () => Promise<void>) => {
    setBusy(true);
    void action().finally(() => setBusy(false));
  };
  const update = (key: keyof Profile, value: string) => setProfile({ ...profile, [key]: value });
  // The learner's two languages are suggested at the top of both language lists.
  const pinnedLanguages = [profile.learning, profile.native].filter(Boolean);

  if (memoryOpen) return <AgentMemory runs={agentRuns} onBack={() => setMemoryOpen(false)} />;

  return (
    <section className="profile-screen">
      <SettingsGroup title={t("profile.main")} hint={t("profile.mainHint")}>
        <SelectField label={t("profile.native")} value={profile.native} options={options.languages} pinned={pinnedLanguages} onChange={(value) => update("native", value)} placeholder={t("profile.chooseLanguage")} hint={t("profile.nativeHint")} />
        <SelectField label={t("profile.learning")} value={profile.learning} options={options.languages} pinned={pinnedLanguages} onChange={(value) => update("learning", value)} placeholder={t("profile.chooseLanguage")} />
        <SelectField label={t("profile.country")} value={profile.country} options={options.countries} onChange={(value) => update("country", value)} placeholder={t("profile.chooseCountry")} />
        <LevelAxis value={profile.level} onChange={(value) => update("level", value)} />
      </SettingsGroup>

      <SettingsGroup title={t("profile.app")} hint={t("profile.appHint")} collapsible>
        <ThemeSwitch />
      </SettingsGroup>

      <SettingsGroup title={t("profile.personal")} hint={t("profile.personalHint")} collapsible>
        <label>{t("profile.reason")}<input value={profile.reason} onChange={(event) => update("reason", event.target.value)} placeholder={t("profile.reasonPlaceholder")} /></label>
        <label>{t("profile.nationality")}<input value={profile.nationality} onChange={(event) => update("nationality", event.target.value)} /></label>
        <label>{t("profile.age")}<input value={profile.age} onChange={(event) => update("age", event.target.value)} inputMode="numeric" /></label>
        <label>{t("profile.occupation")}<input value={profile.occupation} onChange={(event) => update("occupation", event.target.value)} /></label>
        <label>{t("profile.note")}<textarea value={profile.note} onChange={(event) => update("note", event.target.value)} placeholder={t("profile.notePlaceholder")} rows={3} /></label>
        <label>{t("profile.feedback")}<textarea value={profile.feedback} onChange={(event) => update("feedback", event.target.value)} placeholder={t("profile.feedbackPlaceholder")} rows={3} /></label>
      </SettingsGroup>

      <SettingsGroup title={t("profile.learningGroup")} hint={t("profile.learningHint")} collapsible>
        <label>{t("profile.dailyGoal")}<input value={profile.dailyGoal} onChange={(event) => update("dailyGoal", event.target.value)} inputMode="numeric" placeholder="10" /></label>
      </SettingsGroup>

      <section className="settings-group">
        <button className="optional-toggle" type="button" onClick={() => setMemoryOpen(true)}>
          <span className="settings-group-title">{t("memory.group")}<small>{t("memory.hint")}</small></span>
          <span className="optional-toggle-icon" aria-hidden="true">›</span>
        </button>
      </section>

      <SettingsGroup title={t("profile.account")} hint={account.email} collapsible>
        <div className="account-actions">
          <button className="account-button" type="button" disabled={busy} onClick={() => run(account.onSignOut)}>{t("profile.signOut")}</button>
          <button className="account-button danger" type="button" disabled={busy} onClick={() => run(account.onDeleteAccount)}>{t("profile.deleteAccount")}</button>
          <a className="account-link" href="/privacy">{t("profile.privacy")}</a>
        </div>
      </SettingsGroup>

      <p className={`autosave-note ${account.syncStatus}`} role="status">{t(`sync.${account.syncStatus}`)}</p>
    </section>
  );
}
