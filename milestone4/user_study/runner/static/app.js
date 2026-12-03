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

// Time limits in seconds (protocol.md, section 4). The participant never sees a clock.
const TIME_LIMIT = { menu: 360, doc: 360, practice: 240 };
const TASK_ORDER = ["menu", "doc", "practice"];

// Pictures and labels shown on the laptop; the participant photographs them with the phone.
const MATERIAL = {
  A: { menu: "menu_A_breakfast.jpg", doc: "doc_A_medicine.html" },
  B: { menu: "menu_B_ice_tea.jpg", doc: "doc_B_laundry.html" },
  tryout: "tryout.jpg"
};

// Task cards (task_cards.md). `fields` are the written answers: [code, label].
const CARDS = {
  A: {
    menu: {
      en: {
        title: "Breakfast shop",
        situation: "It is 8 in the morning. You are at a small breakfast shop near campus. You are <b>lactose intolerant</b> (no milk, no cheese). You have <b>NT$70</b>.",
        steps: ["Use the tool to decide on <b>one food and one drink</b> you can have.", "Write down what you will order and the total price.", "<b>Order it:</b> say your order out loud to the shop owner (the facilitator), in Chinese, as well as you can. You may read it from the phone."],
        fields: [["food", "Food"], ["drink", "Drink"], ["total", "Total price (NT$)"]]
      },
      cs: {
        title: "Bistro se snídaněmi",
        situation: "Je 8 hodin ráno. Jste v malém bistru se snídaněmi blízko kampusu. <b>Nesnášíte laktózu</b> (žádné mléko, žádný sýr). Máte <b>NT$70</b>.",
        steps: ["Pomocí nástroje si vyberte <b>jedno jídlo a jedno pití</b>, které si můžete dát.", "Napište, co si objednáte, a celkovou cenu.", "<b>Objednejte:</b> řekněte objednávku nahlas majiteli (vedoucímu) čínsky, jak nejlépe umíte. Můžete číst z telefonu."],
        fields: [["food", "Jídlo"], ["drink", "Pití"], ["total", "Celková cena (NT$)"]]
      }
    },
    doc: {
      en: {
        title: "Medicine bag",
        situation: "A clinic gave you medicine in a paper bag. You ride a scooter to campus every day.",
        steps: ["Use the tool to answer the questions below."],
        fields: [["q1", "How many tablets do you take per day, and when?"], ["q2", "Can you ride your scooter to class after taking it? Why?"], ["q3", "What should you do if you get a rash?"]]
      },
      cs: {
        title: "Sáček s lékem",
        situation: "Na klinice vám dali lék v papírovém sáčku. Každý den jezdíte do školy na skútru.",
        steps: ["Pomocí nástroje odpovězte na otázky níže."],
        fields: [["q1", "Kolik tablet denně berete a kdy?"], ["q2", "Můžete po užití jet na skútru do školy? Proč?"], ["q3", "Co máte dělat, když se vám objeví vyrážka?"]]
      }
    }
  },
  B: {
    menu: {
      en: {
        title: "Shaved ice and tea shop",
        situation: "It is a hot afternoon. You are at a shop that sells drinks and shaved ice. You are <b>allergic to peanuts</b>. You have <b>NT$70</b>.",
        steps: ["Use the tool to decide on <b>one cold drink and one topping</b> to add to it.", "Write down what you will order and the total price.", "<b>Order it:</b> say your order out loud to the shop owner (the facilitator), in Chinese, as well as you can. You may read it from the phone."],
        fields: [["drink", "Cold drink"], ["topping", "Topping"], ["total", "Total price (NT$)"]]
      },
      cs: {
        title: "Obchod s ledovou tříští a čajem",
        situation: "Je horké odpoledne. Jste v obchodě, který prodává nápoje a ledovou tříšť. <b>Máte alergii na arašídy.</b> Máte <b>NT$70</b>.",
        steps: ["Pomocí nástroje si vyberte <b>jeden studený nápoj a jednu přísadu</b> do něj.", "Napište, co si objednáte, a celkovou cenu.", "<b>Objednejte:</b> řekněte objednávku nahlas majiteli (vedoucímu) čínsky, jak nejlépe umíte. Můžete číst z telefonu."],
        fields: [["drink", "Studený nápoj"], ["topping", "Přísada"], ["total", "Celková cena (NT$)"]]
      }
    },
    doc: {
      en: {
        title: "Coin laundry",
        situation: "You want to wash your clothes in a coin laundry.",
        steps: ["Use the tool to answer the questions below."],
        fields: [["q1", "How much does one wash cost, and which coins does the machine take?"], ["q2", "Which button do you press for warm water? (Also point to it on the screen.)"], ["q3", "How long does the dryer run for NT$10?"]]
      },
      cs: {
        title: "Samoobslužná prádelna",
        situation: "Chcete si vyprat oblečení v samoobslužné prádelně.",
        steps: ["Pomocí nástroje odpovězte na otázky níže."],
        fields: [["q1", "Kolik stojí jedno praní a jaké mince automat bere?"], ["q2", "Které tlačítko zmáčknete pro teplou vodu? (Ukažte na něj i na obrazovce.)"], ["q3", "Jak dlouho běží sušička za NT$10?"]]
      }
    }
  },
  practice: {
    en: {
      title: "Practice",
      situation: "Next week you will go to the same shop again, alone and <b>without your phone</b>.",
      steps: ["You have 4 minutes. Use the tool to prepare however you like."],
      fields: []
    },
    cs: {
      title: "Procvičení",
      situation: "Příští týden půjdete do stejného obchodu znovu, sami a <b>bez telefonu</b>.",
      steps: ["Máte 4 minuty. Pomocí nástroje se připravte, jak chcete."],
      fields: []
    }
  }
};

// Questionnaire after each tool (questionnaire.md). The Czech wording is the team's translation.
const SUS = {
  en: [
    "I think that I would like to use this tool frequently.",
    "I found the tool unnecessarily complex.",
    "I thought the tool was easy to use.",
    "I think that I would need the support of a technical person to be able to use this tool.",
    "I found the various functions in this tool were well integrated.",
    "I thought there was too much inconsistency in this tool.",
    "I would imagine that most people would learn to use this tool very quickly.",
    "I found the tool very cumbersome to use.",
    "I felt very confident using the tool.",
    "I needed to learn a lot of things before I could get going with this tool."
  ],
  cs: [
    "Myslím, že bych tento nástroj rád/a používal/a často.",
    "Nástroj mi připadal zbytečně složitý.",
    "Nástroj se mi zdál snadno použitelný.",
    "Myslím, že bych k používání tohoto nástroje potřeboval/a pomoc technicky zdatného člověka.",
    "Různé funkce tohoto nástroje byly dobře propojené.",
    "Nástroj mi připadal příliš nekonzistentní.",
    "Myslím, že většina lidí by se tento nástroj naučila používat velmi rychle.",
    "Používání nástroje mi připadalo velmi těžkopádné.",
    "Při používání nástroje jsem si byl/a velmi jistý/á.",
    "Než jsem mohl/a s nástrojem začít pracovat, musel/a jsem se naučit spoustu věcí."
  ]
};

const TLX = [
  ["mental", { en: "<b>Mental demand:</b> how mentally demanding were the tasks?", cs: "<b>Psychická náročnost:</b> jak psychicky náročné byly úkoly?" }],
  ["physical", { en: "<b>Physical demand:</b> how physically demanding were the tasks?", cs: "<b>Fyzická náročnost:</b> jak fyzicky náročné byly úkoly?" }],
  ["temporal", { en: "<b>Temporal demand:</b> how hurried or rushed was the pace?", cs: "<b>Časový tlak:</b> jak uspěchané nebo hektické bylo tempo?" }],
  ["performance", { en: "<b>Performance:</b> how successful were you in doing what you were asked?", cs: "<b>Výkon:</b> jak úspěšní jste byli v tom, co jste měli udělat?" }],
  ["effort", { en: "<b>Effort:</b> how hard did you have to work to reach your level of performance?", cs: "<b>Úsilí:</b> jak moc jste se museli snažit, abyste dosáhli svého výkonu?" }],
  ["frustration", { en: "<b>Frustration:</b> how insecure, discouraged, irritated or stressed were you?", cs: "<b>Frustrace:</b> jak moc jste byli nejistí, odrazení, podráždění nebo ve stresu?" }]
];

const CUSTOM = [
  ["c_prompt", { en: "I could get the help I needed without having to think about how to ask.", cs: "Dostal/a jsem pomoc, kterou jsem potřeboval/a, aniž bych musel/a přemýšlet, jak se zeptat." }],
  ["c_check", { en: "I could check whether the AI's translation was right.", cs: "Mohl/a jsem si ověřit, jestli je překlad od AI správný." }],
  ["c_trust", { en: "I trusted the information the tool gave me.", cs: "Informacím, které mi nástroj dal, jsem důvěřoval/a." }],
  ["c_control", { en: "I felt in control of how the AI helped me.", cs: "Měl/a jsem pocit, že mám pod kontrolou, jak mi AI pomáhá." }],
  ["c_fit", { en: "The help fitted my personal situation (diet, allergy, scooter…).", cs: "Pomoc odpovídala mé osobní situaci (strava, alergie, skútr…)." }],
  ["c_ready", { en: "After practising, I feel more ready to handle this situation without my phone.", cs: "Po procvičení se cítím lépe připraven/a zvládnout tuto situaci bez telefonu." }]
];

// Recognition quiz (quiz.md): items 1–4 belong to set A, 5–8 to set B. Option "d" is "I don't know".
const QUIZ = [
  { item: 1, phrase: "外帶", options: { en: ["eat here", "take away", "without ice"], cs: ["jíst na místě", "s sebou", "bez ledu"] } },
  { item: 2, phrase: "豆漿", options: { en: ["soy milk", "milk tea", "rice milk"], cs: ["sójové mléko", "mléčný čaj", "rýžové mléko"] } },
  { item: 3, phrase: "原味蛋餅", options: { en: ["cheese egg crêpe", "fried dough stick", "plain egg crêpe"], cs: ["vaječná palačinka se sýrem", "smažená tyčinka z těsta", "obyčejná vaječná palačinka"] } },
  { item: 4, phrase: "飯後", options: { en: ["before meals", "after meals", "every day"], cs: ["před jídlem", "po jídle", "každý den"] } },
  { item: 5, phrase: "花生", options: { en: ["peanut", "red bean", "mango"], cs: ["arašíd", "červená fazole", "mango"] } },
  { item: 6, phrase: "去冰", options: { en: ["less ice", "no ice", "hot"], cs: ["méně ledu", "bez ledu", "horké"] } },
  { item: 7, phrase: "溫水", options: { en: ["cold water", "warm water", "hot water"], cs: ["studená voda", "teplá voda", "horká voda"] } },
  { item: 8, phrase: "停售", options: { en: ["on sale", "new", "sold out"], cs: ["ve slevě", "novinka", "vyprodáno"] } }
];

// Interview (questionnaire.md), asked by the facilitator, who writes short notes.
const INTERVIEW = [
  ["q1", { en: "What was the most helpful thing in each tool? The most annoying?", cs: "Co vám v každém nástroji nejvíc pomohlo? Co vás nejvíc štvalo?" }],
  ["q2", { en: "Was there a moment when you were unsure whether the AI was right? What did you do?", cs: "Byl moment, kdy jste si nebyl/a jistý/á, jestli má AI pravdu? Co jste udělal/a?" }],
  ["q3", { en: "How did you check the translation, if at all?", cs: "Jak jste ověřoval/a překlad, pokud vůbec?" }],
  ["q4", { en: "In the practice part, what did you do, and would you do that in real life?", cs: "Co jste dělal/a při procvičení a dělal/a byste to tak i ve skutečnosti?" }],
  ["q5", { en: "If you could change one thing in Language Companion, what would it be?", cs: "Kdybyste mohl/a v Language Companion změnit jednu věc, co by to bylo?" }],
  ["other", { en: "Other observations (thinking aloud, difficulties, help given)", cs: "Další postřehy (myšlení nahlas, potíže, poskytnutá pomoc)" }]
];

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
    pilotNotSaved: "Pilot – nothing is saved",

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

    // Switching tools (facilitator)
    switchTitle: "Block {n}: {tool}",
    switchSet: "Task set {set}",
    switchLc: [
      "Open <b>Language Companion</b> on the phone (study account).",
      "Check the note in the profile: <b>{note}</b>",
      "Hand the laptop and the phone to the participant."
    ],
    switchGpt: [
      "Open <b>ChatGPT</b> on the phone and start a new <b>temporary chat</b>.",
      "Use this one temporary chat for the whole block and <b>do not close it</b> until you have counted its requests at the end of the session (keep the screen recording as a backup).",
      "Hand the laptop and the phone to the participant."
    ],

    // Try-out
    tryoutTitle: "Try-out: {tool}",
    tryoutBody: "The facilitator shows you how {tool} works. Take a photo of the picture on the left with the phone and look at the answer. Nothing is measured here.",
    tryoutFacLC: "Show: taking the photo, the translation (each original next to its translation), the tips, and the field for a follow-up question.",
    tryoutFacChatGPT: "Show: attaching a photo (camera / + icon) and typing or dictating a message.",

    // Tasks
    yourSituation: "Your situation",
    yourTask: "Task",
    start: "Start",
    startHint: "Read the card. When you are ready, press Start: the picture opens on the whole screen so that you can photograph it.",
    pictureAfterStart: "The picture appears after you press Start.",
    photoHint: "Take a photo of this picture with the phone.",
    fullScreen: "Full screen for a photo",
    closeFullScreen: "Click anywhere to go back to the task.",
    done: "Done – this is my final answer",
    ready: "I am ready",
    confirmDone: "Is this your final answer? You cannot change it afterwards.",
    timeUp: "Time is up. Your answers so far are saved.",
    finished: "Saved. Please continue.",
    needFinish: "Finish this part first.",
    helpLearn: "In the Language Companion practice, I had to show where <b>Learn</b> is (the participant did not find it within 30 seconds).",

    // Questionnaire
    questionnaireTitle: "Questionnaire: {tool}",
    questionnaireIntro: "Please answer about <b>{tool}</b>, the tool you have just used.",
    part: "Part {k} of 3",
    agreeScale: "1 = strongly disagree … {max} = strongly agree",
    tlxIntro: "Move each slider to where it fits.",
    tlxLow: "very low",
    tlxHigh: "very high",
    tlxPerfLow: "perfect",
    tlxPerfHigh: "failure",
    notAnswered: "not answered yet",

    // Quiz and preference
    quizTitle: "Quiz",
    quizIntro: "<b>Please put the phone away.</b> Choose the meaning of each phrase. If you do not know, choose <i>I don't know</i>.",
    dontKnow: "I don't know",
    prefTitle: "Your preference",
    prefQ: "Which tool would you rather use the next time you face a text like this?",
    prefNone: "No preference",
    prefWhy: "Why?",

    // Interview, requests, end (facilitator)
    interviewTitle: "Interview",
    interviewIntro: "Ask the questions and write short notes, no names. The participant's own words are the most useful.",
    messagesTitle: "Requests to the AI",
    messagesIntro: "Count the requests in each tool's history on the phone (or later from the screen recording). A request is every message typed or dictated to ChatGPT; in Language Companion every Translate, every follow-up question, every change of prompt mode with a new translation. Taking or choosing a photo alone is not a request. A field can stay empty and be filled in later: open the session again from the list.",
    messagesWarnGpt: "ChatGPT: a temporary chat is deleted when it is closed. Count its requests before closing it.",
    taskName: { menu: "Menu", doc: "Document", practice: "Practice" },
    endTitle: "Session finished",
    endBody: "Thank the participant. Everything is saved. Then: stop the screen recording, and once the requests are counted, clear the study account history and close the ChatGPT chat."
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
    pilotNotSaved: "Pilot – nic se neukládá",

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

    switchTitle: "Blok {n}: {tool}",
    switchSet: "Sada úkolů {set}",
    switchLc: [
      "Na telefonu otevřete <b>Language Companion</b> (studijní účet).",
      "Zkontrolujte poznámku v profilu: <b>{note}</b>",
      "Předejte notebook a telefon účastníkovi."
    ],
    switchGpt: [
      "Na telefonu otevřete <b>ChatGPT</b> a začněte nový <b>dočasný chat</b>.",
      "Tento jeden dočasný chat použijte pro celý blok a <b>nezavírejte ho</b>, dokud na konci session nespočítáte dotazy (záloha: záznam obrazovky).",
      "Předejte notebook a telefon účastníkovi."
    ],

    tryoutTitle: "Vyzkoušení: {tool}",
    tryoutBody: "Vedoucí vám ukáže, jak {tool} funguje. Vyfoťte telefonem obrázek vlevo a podívejte se na odpověď. Nic se tu neměří.",
    tryoutFacLC: "Ukažte: focení, překlad (každý originál vedle překladu), tipy a pole pro doplňující otázku.",
    tryoutFacChatGPT: "Ukažte: přiložení fotky (ikona fotoaparátu / +) a psaní nebo diktování zprávy.",

    yourSituation: "Vaše situace",
    yourTask: "Úkol",
    start: "Začít",
    startHint: "Přečtěte si kartičku. Až budete připraveni, klikněte na Začít: obrázek se otevře přes celou obrazovku, abyste ho mohli vyfotit.",
    pictureAfterStart: "Obrázek se objeví po kliknutí na Začít.",
    photoHint: "Vyfoťte tento obrázek telefonem.",
    fullScreen: "Celá obrazovka pro focení",
    closeFullScreen: "Kliknutím kamkoli se vrátíte k úkolu.",
    done: "Hotovo – to je moje konečná odpověď",
    ready: "Jsem připraven/a",
    confirmDone: "Je to vaše konečná odpověď? Potom ji už nepůjde změnit.",
    timeUp: "Čas vypršel. Vaše dosavadní odpovědi jsou uložené.",
    finished: "Uloženo. Pokračujte prosím.",
    needFinish: "Nejdřív dokončete tuto část.",
    helpLearn: "Při procvičení s Language Companion jsem musel/a ukázat, kde je <b>Learn</b> (účastník ho do 30 sekund nenašel).",

    questionnaireTitle: "Dotazník: {tool}",
    questionnaireIntro: "Odpovídejte prosím o nástroji <b>{tool}</b>, který jste právě používali.",
    part: "Část {k} ze 3",
    agreeScale: "1 = rozhodně nesouhlasím … {max} = rozhodně souhlasím",
    tlxIntro: "Posuňte každý posuvník tam, kam to odpovídá.",
    tlxLow: "velmi nízká",
    tlxHigh: "velmi vysoká",
    tlxPerfLow: "dokonale",
    tlxPerfHigh: "neúspěch",
    notAnswered: "zatím nezodpovězeno",

    quizTitle: "Kvíz",
    quizIntro: "<b>Odložte prosím telefon.</b> U každého výrazu vyberte jeho význam. Pokud nevíte, zvolte <i>Nevím</i>.",
    dontKnow: "Nevím",
    prefTitle: "Vaše preference",
    prefQ: "Který nástroj byste raději použil/a, až budete příště řešit podobný text?",
    prefNone: "Bez preference",
    prefWhy: "Proč?",

    interviewTitle: "Rozhovor",
    interviewIntro: "Pokládejte otázky a pište krátké poznámky, bez jmen. Nejcennější jsou vlastní slova účastníka.",
    messagesTitle: "Počet dotazů na AI",
    messagesIntro: "Spočítejte dotazy v historii každého nástroje na telefonu (nebo později ze záznamu obrazovky). Dotaz je každá zpráva napsaná nebo nadiktovaná do ChatGPT; v Language Companion každé Přeložit, každá doplňující otázka a každá změna režimu s novým překladem. Samotné vyfocení nebo výběr fotky dotaz není. Políčko může zůstat prázdné a doplnit se později: session znovu otevřete ze seznamu.",
    messagesWarnGpt: "ChatGPT: dočasný chat se po zavření smaže. Dotazy v něm spočítejte, než ho zavřete.",
    taskName: { menu: "Menu", doc: "Dokument", practice: "Procvičení" },
    endTitle: "Session dokončena",
    endBody: "Poděkujte účastníkovi. Vše je uložené. Potom: zastavte nahrávání obrazovky, a až budou dotazy spočítané, vymažte historii studijního účtu a zavřete chat v ChatGPT."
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
let taskTimer = null; // checks the hidden time limit of the running task
let saveStatus = "ok"; // ok | saving | bad | pilot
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
  if (session.pilot) { dirty = false; return setSaveStatus("pilot"); } // a pilot is never saved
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
  if (session && dirty && !session.pilot) navigator.sendBeacon(`/api/session/${session.pid}`, new Blob([JSON.stringify(session)], { type: "application/json" }));
});

function setSaveStatus(status) {
  saveStatus = status;
  const element = bar.querySelector(".save");
  if (!element) return;
  if (session?.pilot) status = "pilot";
  element.className = `save ${status === "ok" ? "ok" : status === "bad" ? "bad" : ""}`;
  element.textContent = status === "pilot" ? t("pilotNotSaved") : status === "ok" ? `✓ ${t("saved")}` : status === "bad" ? `⚠ ${t("saveFailed")}` : t("saving");
}

// ---------------------------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------------------------

/**
 * Every screen of this session, in order (it depends on the counterbalancing combination).
 * facilitator: a screen for the person running the session; wide: material on the left;
 * required: answers that must be given before Continue; canNext: hides Continue until true;
 * noBack: no Back button (timed tasks cannot be reopened); mount: runs after rendering.
 */
function stepList() {
  const list = [
    { id: "checklist", facilitator: true, render: renderChecklist },
    { id: "consent", render: renderConsent, validate: () => (session.consent?.participate ? null : t("mustAgree")) },
    { id: "background", render: renderBackground, required: ["background.bg_age", "background.bg_months", "background.bg_chinese", "background.bg_chatgpt", "background.bg_translate"] }
  ];
  blocks().forEach((block, i) => {
    const n = i + 1;
    list.push({ id: `b${n}-switch`, facilitator: true, render: () => renderSwitch(block, n) });
    list.push({ id: `b${n}-tryout`, wide: true, render: () => renderTryout(block) });
    for (const task of TASK_ORDER) {
      list.push({
        id: `b${n}-${task}`, wide: true, noBack: true,
        render: () => renderTask(block, task),
        mount: () => mountTask(block, task),
        canNext: () => Boolean(taskRecord(block, task)?.endedAt)
      });
    }
    const q = `q.${block.tool}`;
    list.push({ id: `b${n}-sus`, noBack: true, render: () => renderSus(block), required: SUS.en.map((_, k) => `${q}.sus${k + 1}`) });
    list.push({ id: `b${n}-tlx`, render: () => renderTlx(block), required: TLX.map(([code]) => `${q}.tlx_${code}`) });
    list.push({ id: `b${n}-custom`, render: () => renderCustom(block), required: CUSTOM.map(([code]) => `${q}.${code}`) });
  });
  list.push({ id: "quiz", noBack: true, render: renderQuiz, required: QUIZ.map(({ item }) => `quiz.answers.${item}`) });
  list.push({ id: "preference", render: renderPreference, required: ["final.pref", "final.pref_why"] });
  list.push({ id: "interview", facilitator: true, render: renderInterview });
  list.push({ id: "messages", facilitator: true, render: renderMessages });
  list.push({ id: "end", facilitator: true, render: renderEnd });
  return list;
}

function currentStep() {
  const list = stepList();
  return list.find((step) => step.id === session.stepId) || list[0];
}

function currentIndex() {
  const index = stepList().findIndex((step) => step.id === session.stepId);
  return index === -1 ? 0 : index;
}

function goTo(index) {
  const list = stepList();
  session.stepId = list[Math.max(0, Math.min(list.length - 1, index))].id;
  changed();
  save();
  render();
  window.scrollTo(0, 0);
}

function next() {
  const step = currentStep();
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
  clearInterval(taskTimer);
  if (!session) return renderHome();
  renderBar();
  const step = currentStep();
  const body = step.render();
  app.className = `${step.facilitator ? "facilitator" : ""} ${step.wide ? "wide" : ""}`;
  app.innerHTML = `${step.facilitator ? `<div class="fac-banner">${t("facilitator")}</div>` : ""}${body}${navHtml(step)}`;
  bindInputs(app);
  bindMaterial(app);
  app.querySelector("[data-action=next]")?.addEventListener("click", next);
  app.querySelector("[data-action=back]")?.addEventListener("click", () => goTo(currentIndex() - 1));
  step.mount?.();
}

function navHtml(step) {
  const index = currentIndex();
  const last = index === stepList().length - 1;
  const showNext = !last && (!step.canNext || step.canNext());
  return `<div class="nav">
      <div>${index > 0 && !step.noBack ? `<button data-action="back">← ${t("back")}</button>` : ""}</div>
      <div>${showNext ? `<button class="primary" data-action="next">${t("next")} →</button>` : ""}</div>
    </div><div class="nav"><span></span><span class="error"></span></div>`;
}

function renderBar() {
  bar.innerHTML = `
    <span class="pid">${escapeHtml(session.pid)}${session.pilot ? ` <span class="muted">(${t("pilot")})</span>` : ""}</span>
    <span class="progress">${t("step", { k: currentIndex() + 1, n: stepList().length })}</span>
    <span class="spacer"></span>
    <span class="save"></span>
    <button data-action="exit">${t("exit")}</button>`;
  setSaveStatus(saveStatus);
  bar.querySelector("[data-action=exit]").addEventListener("click", async () => {
    if (!confirm(session.pilot ? t("pilotNotSaved") : t("exitConfirm"))) return;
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
    if (input.type === "radio") input.checked = value !== undefined && String(value) === input.value;
    else if (input.type === "checkbox") input.checked = Boolean(value);
    else if (value !== undefined) input.value = value;

    const update = () => {
      let newValue;
      if (input.type === "checkbox") newValue = input.checked;
      else if (input.type === "number" || input.type === "range") newValue = input.value === "" ? "" : Number(input.value);
      else if (input.type === "radio" && "number" in input.dataset) newValue = Number(input.value);
      else newValue = input.value;
      setPath(session, path, newValue);
      input.closest(".missing")?.classList.remove("missing");
      if (input.type === "range") {
        // A slider counts as answered only after it has been moved (or clicked).
        input.classList.remove("untouched");
        const output = input.parentElement.querySelector("output");
        if (output) output.textContent = input.value;
      }
      changed();
    };
    // Clicking a slider without moving it still answers it (with the value under the pointer).
    if (input.type === "range") input.addEventListener("change", update);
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

function renderSwitch(block, n) {
  const items = block.tool === "LC" ? t("switchLc") : t("switchGpt");
  return `
    <h1>${t("switchTitle", { n, tool: TOOL_NAME[block.tool] })}</h1>
    <p class="muted">${t("switchSet", { set: block.set })}</p>
    <div class="card">${items.map((item, i) => checkbox(`prep.b${n}_${i}`, item.replace("{note}", escapeHtml(LC_NOTE[block.set])))).join("")}</div>`;
}

function renderTryout(block) {
  return `
    <div class="split">
      ${materialHtml(MATERIAL.tryout, true)}
      <div>
        <h1>${t("tryoutTitle", { tool: TOOL_NAME[block.tool] })}</h1>
        <div class="card"><p>${t("tryoutBody", { tool: TOOL_NAME[block.tool] })}</p></div>
        <div class="card fac-note"><div class="fac-banner">${t("facilitator")}</div><p>${t(`tryoutFac${block.tool}`)}</p></div>
      </div>
    </div>`;
}

const taskKey = (block, task) => `${block.set}_${task}`;
const taskRecord = (block, task) => session.tasks?.[taskKey(block, task)];

function cardFor(block, task) {
  const cards = task === "practice" ? CARDS.practice : CARDS[block.set][task];
  return cards[session.lang] || cards.en;
}

/** The picture or label on the left. Hidden until the task starts, so reading the card is not timed work. */
function materialHtml(file, visible) {
  if (!visible) return `<div class="material empty"><span class="muted">${t("pictureAfterStart")}</span></div>`;
  const content = file.endsWith(".html")
    ? `<iframe src="/materials/${file}" data-zoom="1.6" title=""></iframe>`
    : `<img src="/materials/${file}" alt="">`;
  return `<div class="material-wrap">
      <div class="material">${content}</div>
      <div class="material-bar"><span class="muted small">📷 ${t("photoHint")}</span><button data-fullscreen="${file}">⛶ ${t("fullScreen")}</button></div>
    </div>`;
}

function renderTask(block, task) {
  const key = taskKey(block, task);
  const record = taskRecord(block, task);
  const card = cardFor(block, task);
  const started = Boolean(record?.startedAt);
  const ended = Boolean(record?.endedAt);
  const file = task === "practice" ? MATERIAL[block.set].menu : MATERIAL[block.set][task];

  const fields = card.fields.map(([code, label]) => {
    const path = `tasks.${key}.answers.${code}`;
    const input = task === "doc"
      ? `<textarea rows="2" data-bind="${path}" ${ended ? "disabled" : ""}></textarea>`
      : `<input type="text" data-bind="${path}" ${ended ? "disabled" : ""}>`;
    return `<div class="field"><div class="q">${label}</div>${input}</div>`;
  }).join("");

  let action;
  if (!started) action = `<p class="muted">${t("startHint")}</p><button class="primary big" data-action="start">${t("start")} ▶</button>`;
  else if (!ended) action = `${fields}<button class="primary big" data-action="done">✓ ${task === "practice" ? t("ready") : t("done")}</button>`;
  else action = `${fields}<p class="${record.timed_out ? "error" : "ok"}">${record.timed_out ? t("timeUp") : t("finished")}</p>`;

  return `
    <div class="split">
      ${materialHtml(file, started)}
      <div>
        <h1>${card.title}</h1>
        <div class="card">
          <div class="q">${t("yourSituation")}</div><p>${card.situation}</p>
          <div class="q">${t("yourTask")}</div><ol>${card.steps.map((s) => `<li>${s}</li>`).join("")}</ol>
        </div>
        ${action}
      </div>
    </div>`;
}

function mountTask(block, task) {
  const key = taskKey(block, task);
  const record = taskRecord(block, task);
  const limit = TIME_LIMIT[task];

  const finish = (timedOut) => {
    const current = taskRecord(block, task);
    if (!current || current.endedAt) return;
    clearInterval(taskTimer);
    current.endedAt = Date.now();
    current.timed_out = timedOut;
    current.seconds = timedOut ? limit : Math.min(limit, Math.round((current.endedAt - current.startedAt) / 1000));
    changed();
    save();
    render();
  };

  app.querySelector("[data-action=start]")?.addEventListener("click", () => {
    session.tasks ??= {};
    session.tasks[key] = { startedAt: Date.now(), answers: {} };
    changed();
    save();
    render();
    // Menu and document: the material opens on the whole screen at once, ready for the photo.
    // (Still inside the click, so the browser allows full screen.)
    if (task !== "practice") openFullScreen(MATERIAL[block.set][task]);
  });
  app.querySelector("[data-action=done]")?.addEventListener("click", () => {
    if (confirm(t("confirmDone"))) finish(false);
  });

  // The hidden clock: also catches a limit that passed while the page was closed.
  if (record?.startedAt && !record.endedAt) {
    const check = () => { if (Date.now() - record.startedAt >= limit * 1000) finish(true); };
    taskTimer = setInterval(check, 500);
    check();
  }
}

/** Material helpers: larger labels inside the iframe, and the full-screen view for photographing. */
function bindMaterial(root) {
  root.querySelectorAll("iframe[data-zoom]").forEach((frame) => {
    frame.addEventListener("load", () => fitFrame(frame));
  });
  root.querySelectorAll("[data-fullscreen]").forEach((button) => button.addEventListener("click", () => openFullScreen(button.dataset.fullscreen)));
}

/**
 * Scales a printed label (medicine bag, laundry panel) to fill its frame without scrollbars and
 * centres it. Runs again when the frame changes size (for example when full screen starts).
 */
function fitFrame(frame) {
  const doc = frame.contentDocument;
  const label = doc?.body?.firstElementChild;
  if (!label) return;
  const html = doc.documentElement;
  html.style.overflow = "hidden";
  Object.assign(doc.body.style, { margin: "0", display: "flex", alignItems: "center", justifyContent: "center" });
  label.style.margin = "0";

  const fit = () => {
    html.style.zoom = "1";
    doc.body.style.minHeight = "0";
    const { width, height } = label.getBoundingClientRect();
    const frameWidth = frame.clientWidth;
    const frameHeight = frame.clientHeight;
    if (!width || !height || !frameWidth || !frameHeight) return;
    const zoom = Math.min(frameWidth / width, frameHeight / height) * 0.92; // a small white border
    html.style.zoom = String(zoom);
    doc.body.style.minHeight = `${frameHeight / zoom}px`;
  };
  fit();
  if (!frame.fitObserver) {
    frame.fitObserver = new ResizeObserver(fit);
    frame.fitObserver.observe(frame);
  }
}

/**
 * Shows only the material on the whole screen (browser full screen: no browser bar, no labels),
 * so the photo cannot contain anything else. A narrow strip at the side says how to go back;
 * a click anywhere (or Esc) closes it.
 */
function openFullScreen(file) {
  const overlay = document.createElement("div");
  overlay.className = "overlay";
  overlay.innerHTML = `<div class="overlay-material">${file.endsWith(".html")
    ? `<iframe src="/materials/${file}" data-zoom="2.4" title=""></iframe><div class="overlay-shield"></div>`
    : `<img src="/materials/${file}" alt="">`}</div><div class="overlay-side">${t("closeFullScreen")}</div>`;
  document.body.appendChild(overlay);
  bindMaterial(overlay);

  const close = () => {
    document.removeEventListener("fullscreenchange", onChange);
    overlay.remove();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };
  const onChange = () => { if (!document.fullscreenElement) close(); };
  overlay.addEventListener("click", close);
  document.addEventListener("fullscreenchange", onChange);
  overlay.requestFullscreen?.().catch(() => { /* not allowed: the overlay still covers the page */ });
}

// ---- Questionnaire after each tool ----

const localized = (texts) => texts[session.lang] || texts.en;

/** A table of statements, each answered on a 1…max scale (SUS: 5, our items: 7). */
function agreementTable(prefix, rows, max) {
  const header = Array.from({ length: max }, (_, i) => `<th class="num">${i + 1}</th>`).join("");
  const body = rows.map(([code, text]) => {
    const path = `${prefix}.${code}`;
    const cells = Array.from({ length: max }, (_, i) => `<td class="num"><input type="radio" name="${path}" value="${i + 1}" data-bind="${path}" data-number aria-label="${i + 1}"></td>`).join("");
    return `<tr data-field="${path}"><td>${text}</td>${cells}</tr>`;
  }).join("");
  return `<p class="muted small">${t("agreeScale", { max })}</p><table class="scale"><tr><th></th>${header}</tr>${body}</table>`;
}

function questionnaireHeader(block, part) {
  const tool = TOOL_NAME[block.tool];
  return `<h1>${t("questionnaireTitle", { tool })}</h1>
    <p>${t("questionnaireIntro", { tool })} <span class="muted">· ${t("part", { k: part })}</span></p>`;
}

function renderSus(block) {
  const rows = localized(SUS).map((text, k) => [`sus${k + 1}`, text]);
  return `${questionnaireHeader(block, 1)}<div class="card">${agreementTable(`q.${block.tool}`, rows, 5)}</div>`;
}

function renderTlx(block) {
  const sliders = TLX.map(([code, texts]) => {
    const path = `q.${block.tool}.tlx_${code}`;
    const value = getPath(session, path);
    const [low, high] = code === "performance" ? [t("tlxPerfLow"), t("tlxPerfHigh")] : [t("tlxLow"), t("tlxHigh")];
    return `<div class="field" data-field="${path}">
        <div>${localized(texts)}</div>
        <div class="slider">
          <span class="muted small">0 · ${low}</span>
          <input type="range" min="0" max="100" step="5" data-bind="${path}" class="${value === undefined ? "untouched" : ""}">
          <span class="muted small">100 · ${high}</span>
          <output>${value === undefined ? t("notAnswered") : value}</output>
        </div>
      </div>`;
  }).join("");
  return `${questionnaireHeader(block, 2)}<p class="muted">${t("tlxIntro")}</p><div class="card">${sliders}</div>`;
}

function renderCustom(block) {
  const rows = CUSTOM.map(([code, texts]) => [code, localized(texts)]);
  return `${questionnaireHeader(block, 3)}<div class="card">${agreementTable(`q.${block.tool}`, rows, 7)}</div>`;
}

// ---- Quiz, preference ----

function renderQuiz() {
  // A random item order per participant, drawn once and kept (quiz.md: shuffle for each participant).
  session.quiz ??= {};
  if (!session.quiz.order) {
    const order = QUIZ.map(({ item }) => item);
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    session.quiz.order = order;
    changed();
  }
  const items = session.quiz.order.map((number, index) => {
    const { item, phrase, options } = QUIZ.find((q) => q.item === number);
    const path = `quiz.answers.${item}`;
    const labels = [...localized(options), t("dontKnow")];
    return `<div class="field" data-field="${path}">
        <div class="q">${index + 1}. <span class="phrase">${phrase}</span></div>
        <div class="options">${labels.map((label, i) => `<label><input type="radio" name="${path}" value="${"abcd"[i]}" data-bind="${path}">${escapeHtml(label)}</label>`).join("")}</div>
      </div>`;
  }).join("");
  return `<h1>${t("quizTitle")}</h1><p>${t("quizIntro")}</p><div class="card">${items}</div>`;
}

function renderPreference() {
  const labels = { LC: TOOL_NAME.LC, ChatGPT: TOOL_NAME.ChatGPT, none: t("prefNone") };
  return `<h1>${t("prefTitle")}</h1>
    <div class="card">
      ${radioField("final.pref", t("prefQ"), ["LC", "ChatGPT", "none"], (code) => labels[code])}
      <div class="field" data-field="final.pref_why"><div class="q">${t("prefWhy")}</div><textarea rows="4" data-bind="final.pref_why"></textarea></div>
    </div>`;
}

// ---- Facilitator: interview, requests, end ----

function renderInterview() {
  const questions = INTERVIEW.map(([code, texts]) => `<div class="field"><div class="q">${localized(texts)}</div><textarea rows="3" data-bind="interview.${code}"></textarea></div>`).join("");
  return `<h1>${t("interviewTitle")}</h1><p class="muted">${t("interviewIntro")}</p><div class="card">${questions}</div>`;
}

function renderMessages() {
  const rows = blocks().map((block, i) => TASK_ORDER.map((task) => `<tr>
      <td>${t("block", { n: i + 1 })}</td><td><b>${TOOL_NAME[block.tool]}</b></td><td>${block.set}</td><td>${t("taskName")[task]}</td>
      <td><input type="number" min="0" step="1" data-bind="messages.${block.set}_${task}"></td></tr>`).join("")).join("");
  return `<h1>${t("messagesTitle")}</h1>
    <p>${t("messagesIntro")}</p>
    <p class="error">${t("messagesWarnGpt")}</p>
    <div class="card"><table><tr><th></th><th>${t("tool")}</th><th>${t("set")}</th><th></th><th></th></tr>${rows}</table></div>
    <div class="card">${checkbox(`tasks.${lcSet()}_practice.help`, t("helpLearn"))}</div>`;
}

function renderEnd() {
  if (!session.finished) {
    session.finished = true;
    changed();
  }
  return `<h1>✓ ${t("endTitle")}</h1><div class="card"><p>${t("endBody")}</p></div>`;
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
      <td><b>${escapeHtml(s.pid)}</b></td>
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
          <label class="check"><input type="checkbox" id="new-pilot"><span>Pilot: nothing is saved, and it always starts from the beginning (closing or reloading the tab ends it)</span></label></div>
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
    pidInput.disabled = pilot.checked;
    pidInput.value = pilot.checked ? "PILOT" : `P${suggestion}`;
    syncCombo();
  });

  app.querySelectorAll("[data-open]").forEach((button) => button.addEventListener("click", () => openSession(button.dataset.open)));
  app.querySelector("#create").addEventListener("click", async () => {
    const isPilot = pilot.checked;
    const pid = isPilot ? "PILOT" : pidInput.value.trim().toUpperCase();
    const error = app.querySelector("#new-error");
    if (!isPilot && !/^P[1-9][0-9]?$/.test(pid)) return (error.textContent = "The ID must be P1, P2 …");
    if (used.has(pid)) return (error.textContent = `${pid} already exists. Open it from the list above.`);
    session = {
      pid,
      pilot: isPilot,
      combo: Number(combo.value),
      lang: app.querySelector("input[name=new-lang]:checked").value,
      chatgpt_model: "",
      created: new Date().toISOString(),
      stepId: "checklist"
    };
    if (!isPilot) {
      location.hash = pid;
      await save();
    }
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
