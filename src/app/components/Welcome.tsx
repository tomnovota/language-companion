"use client";

// Welcome screen, shown once after the first sign-in: the learner chooses their native language.
// Choosing it switches the app to that language at once (page.tsx follows profile.native), so the
// screen itself already answers in the chosen language. Continue opens the profile.

import { ArrowIcon } from "./Icons";
import { SelectList } from "./SelectSheet";
import { useProfileOptions } from "./ProfileScreen";
import { localeCodes, locales } from "../i18n";
import { useI18n } from "../preferences";

// The languages the app itself is translated into are suggested first.
const suggested = localeCodes.map((code) => locales[code].language);

export function Welcome({ native, onChoose, onContinue }: { native: string; onChoose: (language: string) => void; onContinue: () => void }) {
  const i18n = useI18n();
  const { t, upper } = i18n;
  const { languages } = useProfileOptions(i18n);
  return (
    <section className="welcome-screen">
      <p className="eyebrow">{upper(t("welcome.title"))}</p>
      <h1 className="welcome-title">{t("welcome.question")}</h1>
      <p className="login-lead">{t("welcome.lead")}</p>
      <div className="welcome-picker">
        <SelectList title={t("profile.native")} value={native} options={languages} pinned={suggested} allowCustom={false} onChoose={onChoose} />
      </div>
      <button className="primary-button welcome-continue" type="button" onClick={onContinue} disabled={!native}>
        {t("welcome.continue")}<ArrowIcon size={18} />
      </button>
    </section>
  );
}
