import type { Metadata } from "next";
import { translate, translateParts, type MessageKey } from "../i18n";
import { requestLocale } from "../i18n/server";

export const metadata: Metadata = { title: "Privacy · Language Companion" };

// A short, plain statement of what the app stores and who processes it, in the interface language.
export default function PrivacyPage() {
  const locale = requestLocale();
  const t = (key: MessageKey) => translate(locale, key);
  // A processor's sentence with its name in bold.
  const processor = (key: MessageKey, name: string) => translateParts(locale, key, { name: <strong key="name">{name}</strong> });
  const deletePath = <strong key="path">{`${t("profile.title")} → ${t("profile.account")} → ${t("profile.deleteAccount")}`}</strong>;
  return (
    <main className="app-shell">
      <div className="phone-frame">
        <header className="topbar"><a className="brand" href="/">{t("app.name")}</a></header>
        <article className="content privacy-page">
          <p className="eyebrow">{t("privacy.eyebrow").toLocaleUpperCase(locale)}</p>
          <h2>{t("privacy.title")}</h2>
          <p>{t("privacy.intro")}</p>
          <h3>{t("privacy.savedTitle")}</h3>
          <ul>
            <li>{t("privacy.saved1")}</li>
            <li>{t("privacy.saved2")}</li>
            <li>{t("privacy.saved3")}</li>
            <li>{t("privacy.saved4")}</li>
          </ul>
          <p>{t("privacy.browserCopy")}</p>
          <h3>{t("privacy.processorsTitle")}</h3>
          <ul>
            <li>{processor("privacy.google", "Google")}</li>
            <li>{processor("privacy.supabase", "Supabase")}</li>
            <li>{processor("privacy.openai", "OpenAI")}</li>
            <li>{processor("privacy.vercel", "Vercel")}</li>
          </ul>
          <p>{t("privacy.photos")}</p>
          <h3>{t("privacy.choicesTitle")}</h3>
          <p>{translateParts(locale, "privacy.choices", { path: deletePath })}</p>
          <p><a href="/">{t("privacy.back")}</a></p>
        </article>
      </div>
    </main>
  );
}
