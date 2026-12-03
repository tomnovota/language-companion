"use strict";

// Study runner for the Language Companion vs ChatGPT user study (see ../protocol.md).
// One page, no build step. The whole session is one JSON object; every change is sent to the
// local server at once (autosave), which also rebuilds data/*.csv.

// ---------------------------------------------------------------------------------------------
// Study configuration
// ---------------------------------------------------------------------------------------------

// The two blocks of a session for each counterbalancing combination (protocol.md, section 2).
const COMBOS = {
  1: [["LC", "A"], ["ChatGPT", "B"]],
  2: [["ChatGPT", "A"], ["LC", "B"]],
  3: [["LC", "B"], ["ChatGPT", "A"]],
  4: [["ChatGPT", "B"], ["LC", "A"]]
};
// P1 → 1, P2 → 2, P3 → 3, P4 → 4, P5 → 1, P6 → 2 … (the table in protocol.md).
const defaultCombo = (n) => ((Math.max(1, n) - 1) % 4) + 1;

const TOOL_NAME = { LC: "Language Companion", ChatGPT: "ChatGPT" };

// The persona note the facilitator enters in Language Companion before the LC block, so that LC
// "remembers" the situation on the task cards (protocol.md: controlled factors).
const LC_NOTE = {
  A: "Lactose intolerant. Rides a scooter to campus every day.",
  B: "Allergic to peanuts."
};

// ---------------------------------------------------------------------------------------------
// Texts (English and Czech). Facilitator screens use the session language as well.
// ---------------------------------------------------------------------------------------------

const TEXT = {
  en: {
    facilitator: "Facilitator",
    next: "Continue",
    back: "Back",
    exit: "Sessions",
    exitConfirm: "Leave this session? Everything is saved; you can open it again from the list.",
    saved: "Saved",
    saving: "Saving…",
    saveFailed: "NOT SAVED – check that the server is running",
    step: "Step {k} of {n}",
    fillAll: "Please answer all questions marked in red.",
    pilot: "pilot",

    // Checklist
    checklistTitle: "Before the participant starts",
    plan: "Order for this participant",
    block: "Block {n}",
    tool: "Tool",
    set: "Task set",
    prepLc: "Language Companion",
    prepLcItems: [
      "Signed in with a fresh study account (no history).",
      "Welcome / profile: native language <b>{native}</b>, learning <b>Traditional Chinese</b>, place <b>Taiwan</b>, <b>exchange student</b>, level <b>Beginner</b>.",
      "Note in the profile (\"What the app knows about you\"): <b>{note}</b>",
      "Prompt mode left at the default (<i>What should I do?</i>)."
    ],
    prepGpt: "ChatGPT",
    prepGptItems: [
      "Free ChatGPT, signed in with the study account, in a <b>temporary chat</b> (no memory, no custom instructions).",
      "The model the app shows:"
    ],
    prepPhone: "Phone and room",
    prepPhoneItems: [
      "Screen recording is on (only if the participant agrees).",
      "Phone charged, on the same network; the other apps closed."
    ],
    readAloud: "Read aloud",
    script: "Thank you for helping us. We are testing two tools that help newcomers in Taiwan with Chinese text. We are testing the tools, not you; there are no wrong answers about your experience. You will play a person with a small dietary or practical situation, use one tool for two short tasks, answer a few questions, and then do the same with the other tool. Please think aloud while you work. You can stop at any time.",
    handOver: "Hand the laptop to the participant",

    // Consent
    consentTitle: "Consent form",
    consentBody: [
      "<b>Study:</b> Comparing two tools that help newcomers with Chinese text<br><b>Course:</b> Human-AI Interaction & Collaboration 2026, National Taiwan University, group 7",
      "<b>What you will do.</b> You will use two phone apps (our prototype <i>Language Companion</i> and ChatGPT) to complete four short tasks with Chinese menus and labels, practise briefly, answer questionnaires and a short quiz, and tell us what you think. It takes about 55 minutes.",
      "<b>What we record.</b> Your answers to the tasks, the time you need, the number of requests you make, your questionnaire and quiz answers, and notes of what you say. With your permission we also record the phone screen (not your face or voice) to check times; this recording is deleted after the analysis.",
      "<b>What we do not record.</b> Your name is not stored with the data; you get an ID such as P3. We ask only for an age range, months in Taiwan, your Chinese level and how often you use AI and translation apps. Please do not type personal information into the apps; you will play a fictional person.",
      "<b>How data is used.</b> Anonymised data is analysed for a course report and may appear in a course submission (tables, quotes without names). Only the project group and the course staff see it.",
      "<b>Voluntary.</b> You can stop at any time without giving a reason, and ask us to delete your data until 20 December 2026.",
      "<b>Risks.</b> None beyond normal phone use. The apps are not used for real medical or financial decisions here.",
      "<b>Contact:</b> the group members running the session."
    ],
    agree: "I agree to take part.",
    agreeRecording: "I agree to the screen recording. (optional)",
    mustAgree: "You can continue only if you agree to take part.",

    // Background
    backgroundTitle: "About you",
    backgroundIntro: "A few questions about you. We do not ask for your name.",
    bg_age: "Age range",
    bg_months: "How many months have you been in Taiwan?",
    bg_monthsHint: "A number; 0.5 for two weeks.",
    bg_chinese: "How well do you read Chinese?",
    bg_chatgpt: "How often do you use ChatGPT or another AI chatbot?",
    bg_translate: "How often do you use a translation app abroad?",
    opt: {
      none: "not at all", "a few characters": "a few characters", basic: "basic",
      never: "never", monthly: "monthly", weekly: "weekly", daily: "daily"
    },

    // Placeholder
    todoTitle: "Not built yet",
    todoBody: "The tasks, questionnaires and quiz come in the next development step."
  },

  cs: {
    facilitator: "Vedoucí",
    next: "Pokračovat",
    back: "Zpět",
    exit: "Sessions",
    exitConfirm: "Opustit tuto session? Vše je uložené, z přehledu ji můžete znovu otevřít.",
    saved: "Uloženo",
    saving: "Ukládám…",
    saveFailed: "NEULOŽENO – zkontrolujte, že běží server",
    step: "Krok {k} z {n}",
    fillAll: "Odpovězte prosím na všechny otázky označené červeně.",
    pilot: "pilot",

    checklistTitle: "Než účastník začne",
    plan: "Pořadí pro tohoto účastníka",
    block: "Blok {n}",
    tool: "Nástroj",
    set: "Sada úkolů",
    prepLc: "Language Companion",
    prepLcItems: [
      "Přihlášený čistý studijní účet (bez historie).",
      "Uvítání / profil: mateřský jazyk <b>{native}</b>, učí se <b>tradiční čínštinu</b>, místo <b>Tchaj-wan</b>, <b>výměnný student</b>, úroveň <b>začátečník</b>.",
      "Poznámka v profilu („Co o vás appka ví“): <b>{note}</b>",
      "Režim promptu ponechaný na výchozím (<i>Co mám dělat?</i>)."
    ],
    prepGpt: "ChatGPT",
    prepGptItems: [
      "ChatGPT zdarma, přihlášený studijním účtem, v <b>dočasném chatu</b> (bez paměti, bez vlastních instrukcí).",
      "Model, který appka ukazuje:"
    ],
    prepPhone: "Telefon a místnost",
    prepPhoneItems: [
      "Nahrávání obrazovky je zapnuté (jen pokud účastník souhlasí).",
      "Telefon nabitý, na stejné síti; ostatní aplikace zavřené."
    ],
    readAloud: "Přečtěte nahlas",
    script: "Děkujeme, že nám pomáháte. Testujeme dva nástroje, které pomáhají nováčkům na Tchaj-wanu s čínským textem. Testujeme nástroje, ne vás; o vašem dojmu neexistují špatné odpovědi. Budete hrát člověka s malou stravovací nebo praktickou situací, s jedním nástrojem uděláte dva krátké úkoly, odpovíte na pár otázek a pak totéž s druhým nástrojem. Během práce prosím říkejte nahlas, co si myslíte. Kdykoli můžete skončit.",
    handOver: "Předejte notebook účastníkovi",

    consentTitle: "Souhlas s účastí",
    consentBody: [
      "<b>Studie:</b> Srovnání dvou nástrojů, které pomáhají nováčkům s čínským textem<br><b>Předmět:</b> Human-AI Interaction & Collaboration 2026, National Taiwan University, skupina 7",
      "<b>Co budete dělat.</b> Pomocí dvou aplikací v telefonu (našeho prototypu <i>Language Companion</i> a ChatGPT) splníte čtyři krátké úkoly s čínskými menu a štítky, krátce si procvičíte, vyplníte dotazníky a krátký kvíz a řeknete nám, co si myslíte. Trvá to asi 55 minut.",
      "<b>Co zaznamenáváme.</b> Vaše odpovědi v úkolech, čas, který potřebujete, počet dotazů, které položíte, odpovědi v dotaznících a v kvízu a poznámky z toho, co říkáte. S vaším svolením nahráváme i obrazovku telefonu (ne váš obličej ani hlas), abychom mohli ověřit časy; záznam po vyhodnocení smažeme.",
      "<b>Co nezaznamenáváme.</b> Vaše jméno se k datům neukládá; dostanete označení, např. P3. Ptáme se jen na věkovou skupinu, počet měsíců na Tchaj-wanu, úroveň čínštiny a na to, jak často používáte AI a překladače. Do aplikací prosím nezadávejte osobní údaje; budete hrát smyšlenou osobu.",
      "<b>Jak data použijeme.</b> Anonymizovaná data vyhodnotíme pro zprávu do předmětu a mohou se objevit v odevzdaných materiálech (tabulky, citace bez jmen). Vidí je jen členové projektové skupiny a vyučující.",
      "<b>Dobrovolnost.</b> Kdykoli můžete bez udání důvodu skončit a do 20. prosince 2026 nás požádat o smazání svých dat.",
      "<b>Rizika.</b> Žádná nad rámec běžného používání telefonu. Aplikace se zde nepoužívají pro skutečná zdravotní ani finanční rozhodnutí.",
      "<b>Kontakt:</b> členové skupiny, kteří tuto session vedou."
    ],
    agree: "Souhlasím s účastí ve studii.",
    agreeRecording: "Souhlasím s nahráváním obrazovky telefonu. (nepovinné)",
    mustAgree: "Pokračovat můžete, jen pokud souhlasíte s účastí.",

    backgroundTitle: "O vás",
    backgroundIntro: "Pár otázek o vás. Na jméno se neptáme.",
    bg_age: "Věková skupina",
    bg_months: "Kolik měsíců jste na Tchaj-wanu?",
    bg_monthsHint: "Číslo; 0,5 pro dva týdny.",
    bg_chinese: "Jak dobře čtete čínsky?",
    bg_chatgpt: "Jak často používáte ChatGPT nebo jiného AI chatbota?",
    bg_translate: "Jak často v zahraničí používáte překladač?",
    opt: {
      none: "vůbec", "a few characters": "pár znaků", basic: "základy",
      never: "nikdy", monthly: "měsíčně", weekly: "týdně", daily: "denně"
    },

    todoTitle: "Zatím není hotové",
    todoBody: "Úkoly, dotazníky a kvíz přibudou v dalším kroku vývoje."
  }
};

const NATIVE_LANGUAGE = { en: { en: "English", cs: "angličtina" }, cs: { en: "Czech", cs: "čeština" } };

function t(key, vars = {}) {
  const lang = session?.lang || "en";
  const value = TEXT[lang]?.[key] ?? TEXT.en[key] ?? key;
  if (typeof value !== "string") return value;
  return value.replace(/\{(\w+)\}/g, (_, name) => (vars[name] ?? `{${name}}`));
}
const opt = (code) => t("opt")[code] ?? code;

// ---------------------------------------------------------------------------------------------
// Session state and autosave
// ---------------------------------------------------------------------------------------------

let session = null;
let saveStatus = "ok"; // ok | saving | bad
let saveTimer = null;
let dirty = false;

const app = document.getElementById("app");
const bar = document.getElementById("bar");

const escapeHtml = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function getPath(object, path) {
  return path.split(".").reduce((value, key) => (value == null ? undefined : value[key]), object);
}
function setPath(object, path, value) {
  const keys = path.split(".");
  let target = object;
  for (const key of keys.slice(0, -1)) target = target[key] ??= {};
  target[keys.at(-1)] = value;
}

function blocks() {
  return COMBOS[session.combo].map(([tool, set]) => ({ tool, set }));
}
const lcSet = () => blocks().find((b) => b.tool === "LC").set;

/** Marks the session as changed and saves it shortly (typing does not send every key). */
function changed() {
  dirty = true;
  setSaveStatus("saving");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 300);
}

async function save() {
  clearTimeout(saveTimer);
  if (!session) return;
  const body = JSON.stringify(session);
  dirty = false;
  try {
    const response = await fetch(`/api/session/${session.pid}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body });
    if (!response.ok) throw new Error(await response.text());
    const result = await response.json();
    session.updated = result.updated;
    if (!dirty) setSaveStatus("ok");
  } catch (error) {
    console.error("Save failed", error);
    dirty = true;
    setSaveStatus("bad");
    saveTimer = setTimeout(save, 2000); // keep trying
  }
}

// When the tab is closed, send the last change without waiting for the answer.
window.addEventListener("pagehide", () => {
  if (session && dirty) navigator.sendBeacon(`/api/session/${session.pid}`, new Blob([JSON.stringify(session)], { type: "application/json" }));
});

function setSaveStatus(status) {
  saveStatus = status;
  const element = bar.querySelector(".save");
  if (!element) return;
  element.className = `save ${status === "ok" ? "ok" : status === "bad" ? "bad" : ""}`;
  element.textContent = status === "ok" ? `✓ ${t("saved")}` : status === "bad" ? `⚠ ${t("saveFailed")}` : t("saving");
}

// ---------------------------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------------------------

/**
 * Every screen of a session, in order. `facilitator` screens are for the person running the
 * session; `required` lists the answers that must be given before Continue works.
 */
const STEPS = {
  checklist: { facilitator: true, render: renderChecklist },
  consent: { render: renderConsent, validate: () => (session.consent?.participate ? null : t("mustAgree")) },
  background: { render: renderBackground, required: ["background.bg_age", "background.bg_months", "background.bg_chinese", "background.bg_chatgpt", "background.bg_translate"] },
  todo: { render: renderTodo }
};

function stepIds() {
  return ["checklist", "consent", "background", "todo"];
}

function currentIndex() {
  const ids = stepIds();
  const index = ids.indexOf(session.stepId);
  return index === -1 ? 0 : index;
}

function goTo(index) {
  const ids = stepIds();
  session.stepId = ids[Math.max(0, Math.min(ids.length - 1, index))];
  changed();
  save();
  render();
  window.scrollTo(0, 0);
}

function next() {
  const step = STEPS[session.stepId];
  app.querySelectorAll(".missing").forEach((element) => element.classList.remove("missing"));
  const missing = (step.required || []).filter((path) => {
    const value = getPath(session, path);
    return value === undefined || value === null || value === "";
  });
  missing.forEach((path) => app.querySelector(`[data-field="${path}"]`)?.classList.add("missing"));
  const message = missing.length ? t("fillAll") : step.validate?.();
  const error = app.querySelector(".nav .error");
  if (message) {
    if (error) error.textContent = message;
    return;
  }
  goTo(currentIndex() + 1);
}

// ---------------------------------------------------------------------------------------------
// Rendering helpers
// ---------------------------------------------------------------------------------------------

function render() {
  if (!session) return renderHome();
  renderBar();
  const step = STEPS[session.stepId] || STEPS.checklist;
  const body = step.render();
  app.className = step.facilitator ? "facilitator" : "";
  app.innerHTML = `${step.facilitator ? `<div class="fac-banner">${t("facilitator")}</div>` : ""}${body}${navHtml()}`;
  bindInputs(app);
  app.querySelector("[data-action=next]")?.addEventListener("click", next);
  app.querySelector("[data-action=back]")?.addEventListener("click", () => goTo(currentIndex() - 1));
}

function navHtml() {
  const index = currentIndex();
  const last = index === stepIds().length - 1;
  const step = STEPS[session.stepId];
  return `<div class="nav">
      <div>${index > 0 && !step.noBack ? `<button data-action="back">← ${t("back")}</button>` : ""}</div>
      <div>${last ? "" : `<button class="primary" data-action="next">${step.nextLabel ? step.nextLabel() : t("next")} →</button>`}</div>
    </div><div class="nav"><span></span><span class="error"></span></div>`;
}

function renderBar() {
  bar.innerHTML = `
    <span class="pid">${escapeHtml(session.pid)}${session.pilot ? ` <span class="muted">(${t("pilot")})</span>` : ""}</span>
    <span class="progress">${t("step", { k: currentIndex() + 1, n: stepIds().length })}</span>
    <span class="spacer"></span>
    <span class="save"></span>
    <button data-action="exit">${t("exit")}</button>`;
  setSaveStatus(saveStatus);
  bar.querySelector("[data-action=exit]").addEventListener("click", async () => {
    if (!confirm(t("exitConfirm"))) return;
    await save();
    session = null;
    location.hash = "";
    render();
  });
}

/** Connects inputs with data-bind="path" to the session: shows the saved value, saves changes. */
function bindInputs(root) {
  root.querySelectorAll("[data-bind]").forEach((input) => {
    const path = input.dataset.bind;
    const value = getPath(session, path);
    if (input.type === "radio") input.checked = value === input.value;
    else if (input.type === "checkbox") input.checked = Boolean(value);
    else if (value !== undefined) input.value = value;

    const update = () => {
      let newValue;
      if (input.type === "checkbox") newValue = input.checked;
      else if (input.type === "number") newValue = input.value === "" ? "" : Number(input.value);
      else newValue = input.value;
      setPath(session, path, newValue);
      input.closest(".missing")?.classList.remove("missing");
      changed();
    };
    input.addEventListener(input.type === "radio" || input.type === "checkbox" ? "change" : "input", update);
  });
}

function radioField(path, question, codes, label = opt) {
  return `<div class="field" data-field="${path}">
      <div class="q">${question}</div>
      <div class="options">${codes.map((code) => `<label><input type="radio" name="${path}" value="${escapeHtml(code)}" data-bind="${path}">${escapeHtml(label(code))}</label>`).join("")}</div>
    </div>`;
}

const checkbox = (path, html) => `<label class="check"><input type="checkbox" data-bind="${path}"><span>${html}</span></label>`;

// ---------------------------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------------------------

function renderChecklist() {
  const lang = session.lang;
  const native = NATIVE_LANGUAGE[lang][lang];
  const [lcIntro, lcProfile, lcNote, lcMode] = t("prepLcItems");
  const [gptChat, gptModel] = t("prepGptItems");
  const plan = blocks().map((b, i) => `<tr><td>${t("block", { n: i + 1 })}</td><td><b>${TOOL_NAME[b.tool]}</b></td><td>${b.set}</td></tr>`).join("");
  return `
    <h1>${t("checklistTitle")}</h1>
    <div class="card">
      <h2 style="margin-top:0">${t("plan")}</h2>
      <table><tr><th></th><th>${t("tool")}</th><th>${t("set")}</th></tr>${plan}</table>
    </div>
    <div class="card">
      <h2 style="margin-top:0">${t("prepLc")}</h2>
      ${checkbox("prep.lcAccount", lcIntro)}
      ${checkbox("prep.lcProfile", lcProfile.replace("{native}", escapeHtml(native)))}
      ${checkbox("prep.lcNote", lcNote.replace("{note}", escapeHtml(LC_NOTE[lcSet()])))}
      ${checkbox("prep.lcMode", lcMode)}
    </div>
    <div class="card">
      <h2 style="margin-top:0">${t("prepGpt")}</h2>
      ${checkbox("prep.gptChat", gptChat)}
      <div class="field"><div class="q" style="font-weight:400">${gptModel}</div><input type="text" data-bind="chatgpt_model" placeholder="e.g. GPT-5.x"></div>
    </div>
    <div class="card">
      <h2 style="margin-top:0">${t("prepPhone")}</h2>
      ${t("prepPhoneItems").map((item, i) => checkbox(`prep.phone${i}`, item)).join("")}
    </div>
    <div class="card">
      <h2 style="margin-top:0">${t("readAloud")}</h2>
      <p>${t("script")}</p>
    </div>
    <p class="muted">${t("handOver")}.</p>`;
}

function renderConsent() {
  return `
    <h1>${t("consentTitle")}</h1>
    <div class="card">${t("consentBody").map((p) => `<p>${p}</p>`).join("")}</div>
    <div class="card">
      ${checkbox("consent.participate", t("agree"))}
      ${checkbox("consent.recording", t("agreeRecording"))}
    </div>`;
}

function renderBackground() {
  return `
    <h1>${t("backgroundTitle")}</h1>
    <p class="muted">${t("backgroundIntro")}</p>
    <div class="card">
      ${radioField("background.bg_age", t("bg_age"), ["18-22", "23-27", "28-35", "36+"], (code) => code)}
      <div class="field" data-field="background.bg_months">
        <div class="q">${t("bg_months")}</div>
        <input type="number" min="0" step="0.5" data-bind="background.bg_months"> <span class="muted small">${t("bg_monthsHint")}</span>
      </div>
      ${radioField("background.bg_chinese", t("bg_chinese"), ["none", "a few characters", "basic"])}
      ${radioField("background.bg_chatgpt", t("bg_chatgpt"), ["never", "monthly", "weekly", "daily"])}
      ${radioField("background.bg_translate", t("bg_translate"), ["never", "monthly", "weekly", "daily"])}
    </div>`;
}

function renderTodo() {
  return `<h1>${t("todoTitle")}</h1><p>${t("todoBody")}</p>`;
}

// ---------------------------------------------------------------------------------------------
// Home: list of sessions and a new session (always in English: it is for the team)
// ---------------------------------------------------------------------------------------------

async function renderHome() {
  bar.innerHTML = `<span class="pid">Language Companion user study</span><span class="spacer"></span><span class="muted small">study runner</span>`;
  app.className = "facilitator";
  let sessions = [];
  try {
    sessions = await (await fetch("/api/sessions")).json();
  } catch {
    app.innerHTML = `<p class="error">The server is not reachable. Start it with <code>python3 milestone4/user_study/runner/server.py</code>.</p>`;
    return;
  }
  const used = new Set(sessions.map((s) => s.pid));
  let suggestion = 1;
  while (used.has(`P${suggestion}`)) suggestion += 1;

  const rows = sessions.map((s) => `<tr>
      <td><b>${escapeHtml(s.pid)}</b>${s.pilot ? ' <span class="muted">(pilot)</span>' : ""}</td>
      <td>${s.combo}</td><td>${COMBOS[s.combo]?.map(([tool, set]) => `${tool} ${set}`).join(" → ") ?? ""}</td>
      <td>${escapeHtml(s.lang)}</td><td>${s.finished ? "✓ finished" : escapeHtml(s.stepId || "")}</td>
      <td class="muted small">${escapeHtml((s.updated || "").replace("T", " "))}</td>
      <td><button data-open="${escapeHtml(s.pid)}">Open</button></td></tr>`).join("");

  app.innerHTML = `
    <div class="fac-banner">Facilitator</div>
    <h1>Sessions</h1>
    <div class="card">${sessions.length
      ? `<table><tr><th>ID</th><th>Combo</th><th>Order</th><th>Lang</th><th>Where</th><th>Last saved</th><th></th></tr>${rows}</table>`
      : `<p class="muted">No sessions yet.</p>`}</div>

    <h2>New session</h2>
    <div class="card">
      <div class="grid2">
        <div class="field"><div class="q">Participant ID</div><input type="text" id="new-pid" value="P${suggestion}"></div>
        <div class="field"><div class="q">Combination (protocol.md)</div>
          <select id="new-combo">${Object.entries(COMBOS).map(([n, b]) => `<option value="${n}">${n}: ${b.map(([tool, set]) => `${tool} ${set}`).join(" → ")}</option>`).join("")}</select></div>
        <div class="field"><div class="q">Language of the session</div>
          <div class="options"><label><input type="radio" name="new-lang" value="en" checked>English</label><label><input type="radio" name="new-lang" value="cs">Čeština</label></div></div>
        <div class="field"><div class="q">Pilot</div>
          <label class="check"><input type="checkbox" id="new-pilot"><span>Pilot session (saved, but never exported to data/)</span></label></div>
      </div>
      <button class="primary" id="create">Start session →</button>
      <p class="error" id="new-error"></p>
    </div>`;

  const pidInput = app.querySelector("#new-pid");
  const combo = app.querySelector("#new-combo");
  const pilot = app.querySelector("#new-pilot");
  const syncCombo = () => {
    const n = Number(pidInput.value.replace(/\D/g, "")) || 1;
    combo.value = String(defaultCombo(n));
  };
  syncCombo();
  pidInput.addEventListener("input", syncCombo);
  pilot.addEventListener("change", () => {
    if (pilot.checked && !pidInput.value.toUpperCase().startsWith("PILOT")) pidInput.value = "PILOT1";
    if (!pilot.checked && pidInput.value.toUpperCase().startsWith("PILOT")) pidInput.value = `P${suggestion}`;
    syncCombo();
  });

  app.querySelectorAll("[data-open]").forEach((button) => button.addEventListener("click", () => openSession(button.dataset.open)));
  app.querySelector("#create").addEventListener("click", async () => {
    const pid = pidInput.value.trim().toUpperCase();
    const error = app.querySelector("#new-error");
    if (!/^(P[1-9][0-9]?|PILOT[0-9]?)$/.test(pid)) return (error.textContent = "The ID must be P1, P2 … (or PILOT, PILOT1 … for a pilot).");
    if (used.has(pid)) return (error.textContent = `${pid} already exists. Open it from the list above.`);
    session = {
      pid,
      pilot: pid.startsWith("PILOT"),
      combo: Number(combo.value),
      lang: app.querySelector("input[name=new-lang]:checked").value,
      chatgpt_model: "",
      created: new Date().toISOString(),
      stepId: "checklist"
    };
    location.hash = pid;
    await save();
    render();
  });
}

async function openSession(pid) {
  try {
    const response = await fetch(`/api/session/${encodeURIComponent(pid)}`);
    if (!response.ok) throw new Error("not found");
    session = await response.json();
    location.hash = session.pid;
  } catch {
    session = null;
    location.hash = "";
  }
  render();
}

// Reopening the page (or a refresh) continues the session in the address bar.
if (location.hash.length > 1) openSession(location.hash.slice(1));
else render();
