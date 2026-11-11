import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy · Language Companion" };

// A short, plain statement of what the app stores and who processes it.
export default function PrivacyPage() {
  return (
    <main className="app-shell">
      <div className="phone-frame">
        <header className="topbar"><a className="brand" href="/">Language Companion</a></header>
        <article className="content privacy-page">
          <p className="eyebrow">PRIVACY</p>
          <h2>What we store and why</h2>
          <p>Language Companion is a student project of National Taiwan University. To use it you sign in with your Google account; the app receives your name, email address and profile picture from Google and uses only the email address, to identify your account.</p>
          <h3>What is saved to your account</h3>
          <ul>
            <li>Your profile settings (languages, destination, level and the optional personal details you enter).</li>
            <li>Your encounters: translated texts and photos, the follow-up questions you asked, and Talk conversations.</li>
            <li>Your learning cards and how you marked them.</li>
            <li>How many AI requests you made each day, to keep the service within its limits.</li>
          </ul>
          <p>A copy of the same data is kept in your browser, so the app opens quickly and works with a weak connection. Signing out removes it from the browser.</p>
          <h3>Who processes it</h3>
          <ul>
            <li><strong>Google</strong> confirms who you are when you sign in.</li>
            <li><strong>Supabase</strong> stores the account, the data and the photos.</li>
            <li><strong>OpenAI</strong> receives the text, photos and profile details of each request to produce the translation, answer or cards. It is not used to identify you.</li>
            <li><strong>Vercel</strong> hosts the app.</li>
          </ul>
          <p>Photos may show other people or personal documents: please take photos only of what you are allowed to share.</p>
          <h3>Your choices</h3>
          <p>You can delete single encounters and cards at any time. <strong>Profile → Account → Delete account and data</strong> removes your account, all your data and all your photos permanently.</p>
          <p><a href="/">← Back to the app</a></p>
        </article>
      </div>
    </main>
  );
}
