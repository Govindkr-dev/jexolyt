import { loadPricingCatalog, formatINR, displayPrice } from "../pricing-client.js";
import { MASCOT_CONFIG } from "./mascot-config.js";

const SERVICE_ALIASES = Object.freeze({
  website: ["web site", "website", "web development", "web design", "business site", "website banana", "website banwani", "वेबसाइट", "वेब डेवलपमेंट"],
  webapp: ["web app", "webapp", "application", "portal", "app development", "full stack", "full-stack", "वेब ऐप", "एप्लिकेशन"],
  design: ["ui ux", "ui/ux", "user interface", "user experience", "figma", "यूआई", "यूएक्स", "डिजाइन"],
  database: ["database", "data base", "db design", "डेटाबेस"],
  maintenance: ["maintenance", "maintain", "website update", "bug fix", "मेंटेनेंस"],
  ai: ["ai integration", "artificial intelligence", "smart search", "ai feature", "एआई", "आर्टिफिशियल इंटेलिजेंस"],
  video: ["video editing", "video editor", "reel", "reels", "video edit", "वीडियो", "एडिटिंग"],
  marketing: ["digital marketing", "marketing", "google ads", "meta ads", "online grow", "मार्केटिंग"],
  graphics: ["graphic design", "graphics", "logo design", "social creative", "banner design", "ग्राफिक डिजाइन", "ग्राफिक्स"],
  documents: ["document service", "documents", "resume", "cv", "proposal formatting", "डॉक्यूमेंट", "रिज्यूमे"],
  social: ["social media management", "social media", "instagram management", "post scheduling", "सोशल मीडिया"],
  seo: ["seo", "content writing", "search engine", "blog writing", "एसईओ", "कंटेंट"]
});

const CURRENCY_LOCALE = "en-IN";
const SUGGESTION_COPY = Object.freeze({
  en: ["▦  Explore Services", "◇  Get a Quote", "▧  View Portfolio", "▱  Pricing & Packages", "♧  Talk to Support"],
  hi: ["▦  Services dekhein", "◇  Quote maangein", "▧  Portfolio dekhein", "▱  Packages dekhein", "♧  Support se baat karein"]
});
const CARD_ACTION_COPY = Object.freeze({
  en: ["Details", "Compare", "Get estimate", "Start request"],
  hi: ["Details dekhein", "Compare karein", "Estimate lein", "Request shuru karein"]
});
const ITEMIZED_SERVICE_PAGES = Object.freeze({
  website: { path: "pages/website-development.html", comparison: "packages" },
  webapp: { path: "pages/full-stack-web-apps.html", comparison: "packages" },
  graphics: { path: "pages/graphic-design.html", comparison: "tierGuide" },
  design: { path: "pages/uiux-design.html", comparison: "packages" },
  maintenance: { path: "pages/website-maintenance.html", comparison: "plans" }
});

export function normalizeGuideQuery(value) {
  return String(value || "")
    .normalize("NFKC")
    .toLocaleLowerCase(CURRENCY_LOCALE)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function matchGuideServices(query, services) {
  const normalized = normalizeGuideQuery(query);
  if (!normalized) return [];
  const queryWords = ` ${normalized} `;
  return services
    .map(service => {
      const terms = [service.name, service.id.replace(/-/g, " "), ...(SERVICE_ALIASES[service.id] || [])]
        .map(normalizeGuideQuery)
        .filter(Boolean);
      return {
        service,
        score: terms.reduce((best, term) => queryWords.includes(` ${term} `) ? Math.max(best, term.length) : best, 0)
      };
    })
    .filter(result => result.score > 0)
    .sort((first, second) => second.score - first.score)
    .map(result => result.service);
}

function isPriceQuestion(query) {
  return /\b(price|prices|cost|rate|pricing|starting|charge|kitna|kitne|kharcha|daam|rupaye|budget)\b/.test(query)
    || /कीमत|मूल्य|दाम|कितना|कितने|पैसा|रुपये|शुरुआती/.test(query);
}

function isComparison(query) {
  return /\b(compare|comparison|compare karo|difference|farak|compare packages|compare plans)\b/.test(query)
    || /तुलना|फर्क|अंतर/.test(query);
}

function hasAny(query, terms) {
  return terms.some(term => query.includes(term));
}

export function detectGuideIntent(value) {
  const query = normalizeGuideQuery(value);
  if (!query) return "empty";
  if (isPriceQuestion(query) && (/\b(no|not|never|dont|don t|do not|didnt|didn t|nhi|nahi|nahin|mat|without)\b/.test(query) || /नहीं|नही|मत/.test(query))) return "decline_price";
  if (isComparison(query)) return "compare";
  if (hasAny(query, ["delivery time", "delivery date", "timeline", "how long", "kitna time", "kab tak", "डिलीवरी कब", "कितने दिन", "कितना समय"])) return "timeline";
  if (hasAny(query, ["how it works", "process", "steps", "what happens next", "kaise kaam", "kaise shuru", "कैसे काम", "कैसे शुरू"])) return "process";
  if (hasAny(query, ["features", "feature", "deliverables", "benefits", "what is included", "include", "kya milega", "kya kya milega", "suvidha", "फीचर", "फायदे", "क्या मिलेगा"])) return "features";
  if (hasAny(query, ["packages", "package", "plans", "plan details", "package details", "पैकेज", "प्लान"])) return "packages";
  if (isPriceQuestion(query)) return "price";
  if (hasAny(query, ["vision", "mission", "company values", "दृष्टि", "मिशन"])) return "unknown";
  if (hasAny(query, ["order status", "track order", "my order", "existing order", "order kaha", "order kahan", "mera order", "ऑर्डर कहां", "मेरा ऑर्डर"])) return "orders";
  if (hasAny(query, ["buy", "buy now", "purchase", "place an order", "new order", "order this", "book this service", "खरीदना", "ऑर्डर करना"])) return "purchase";
  if (hasAny(query, ["payment", "pay", "checkout", "refund", "cancel", "cancellation", "terms", "privacy", "policy", "पेमेंट", "भुगतान", "रिफंड"])) return "policy";
  if (hasAny(query, ["contact", "human", "team", "person", "call me", "baat kar", "help chahiye", "support", "enquiry", "inquiry", "संपर्क", "बात करनी", "मदद"])) return "contact";
  if (hasAny(query, ["quote", "quotation", "estimate", "project plan", "start a project", "request a project", "get started", "kaam shuru", "कोटेशन", "अनुमान", "प्रोजेक्ट शुरू"])) return "quote";
  if (hasAny(query, ["portfolio", "project example", "work samples", "completed work", "projects", "पोर्टफोलियो", "प्रोजेक्ट दिखाएं"])) return "portfolio";
  if (hasAny(query, ["service", "services", "what do you do", "kya kya", "kya karte", "show all", "all service", "saari service", "sabhi service", "सेवाएं", "सर्विस", "क्या क्या"])) return "services";
  if (hasAny(query, ["about", "company", "jexolyt", "who are you", "aap kaun", "कंपनी", "जेक्सोलाइट"])) return "about";
  if (hasAny(query, ["login", "log in", "sign in", "register", "sign up", "account", "my account", "लॉगिन", "खाता"])) return "account";
  if (hasAny(query, ["freelancer", "join team", "careers", "job", "work with you", "फ्रीलांसर", "टीम से जुड़"])) return "join";
  if (hasAny(query, ["home", "homepage", "go back", "main page", "होम", "मुख्य पेज"])) return "home";
  return "unknown";
}

export function initializeMascotAssistant() {
  const widget = document.getElementById("jexolyt-mascot");
  const openButton = document.getElementById("mascotOpenButton");
  const closeButton = document.getElementById("mascotCloseButton");
  const minimizeButton = document.getElementById("mascotMinimizeButton");
  const muteButton = document.getElementById("mascotMuteButton");
  const micButton = document.getElementById("mascotMicButton");
  const panel = document.getElementById("mascotPanel");
  const conversation = document.getElementById("mascotConversation");
  const chatForm = document.getElementById("mascotChatForm");
  const chatInput = document.getElementById("mascotChatInput");
  const suggestions = document.getElementById("mascotSuggestions");
  const status = document.getElementById("mascotVoiceStatus");
  const catalogStatus = document.getElementById("mascotCatalogStatus");
  const voiceLabel = document.getElementById("mascotVoiceLabel");
  const languageButtons = panel.querySelectorAll("[data-mascot-language]");
  const siteRoot = new URL("../../", import.meta.url);
  const sessionKey = "jexolyt-guide-state";
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = SpeechRecognition ? new SpeechRecognition() : null;
  const speechSynthesis = window.speechSynthesis;
  let language = "hi";
  let selectedService = null;
  let assistantRevealed = false;
  let listening = false;
  let startingListening = false;
  let thinking = false;
  let speaking = false;
  let speechMuted = !speechSynthesis || !window.SpeechSynthesisUtterance;
  let hasGreeted = false;
  let microphoneStream = null;
  let audioContext = null;
  let audioAnalyser = null;
  let visualizerFrame = 0;
  let originalPageOverflow = null;
  let services = [];
  let catalogWarning = "";
  let catalogPromise = null;
  let catalogFetchedAt = 0;
  let conversationHistory = [];

  try {
    const savedState = JSON.parse(sessionStorage.getItem(sessionKey) || "null");
    if (savedState && Array.isArray(savedState.messages)) {
      conversationHistory = savedState.messages
        .filter(message => message && ["assistant", "user"].includes(message.sender) && typeof message.text === "string")
        .slice(-30);
      if (["en", "hi"].includes(savedState.language)) language = savedState.language;
      assistantRevealed = savedState.panelOpen === true;
      if (conversationHistory.length) conversation.replaceChildren();
      conversationHistory.forEach(({ text, sender }) => appendMessage(text, sender, null, false));
      widget.classList.toggle("has-conversation", conversationHistory.some(message => message.sender === "user"));
    }
  } catch (error) {
    console.warn("Could not restore the JEXOLYT guide conversation for this tab.", error);
  }

  function persistState() {
    try {
      sessionStorage.setItem(sessionKey, JSON.stringify({
        language,
        panelOpen: assistantRevealed,
        messages: conversationHistory.slice(-30)
      }));
    } catch (error) {
      console.warn("Could not save the JEXOLYT guide conversation for this tab.", error);
    }
  }

  function resolveSitePath(path) {
    return new URL(path.replace(/^\/+/, ""), siteRoot).href;
  }

  function getCurrentService() {
    const requestedId = new URLSearchParams(window.location.search).get("service");
    return services.find(service => service.id === requestedId && service.enabled !== false) || null;
  }

  function appendMessage(text, sender = "assistant", content = null, save = true) {
    const message = document.createElement("p");
    message.className = `mascot-message mascot-message--${sender}`;
    message.textContent = text;
    conversation.append(message);
    if (content) conversation.append(content);
    while (conversation.childElementCount > 30) conversation.firstElementChild.remove();
    conversation.scrollTop = conversation.scrollHeight;
    if (save && text.trim()) {
      conversationHistory.push({ text, sender });
      conversationHistory = conversationHistory.slice(-30);
      if (sender === "user") widget.classList.add("has-conversation");
      persistState();
      if (sender === "assistant") speakText(text);
    }
  }

  function setVisualizerState(state) {
    widget.classList.remove("is-idle", "is-listening", "is-thinking", "is-speaking");
    widget.classList.add(`is-${state}`);
    const labels = {
      idle: language === "hi" ? "JEXOLYT guide taiyaar hai" : "JEXOLYT guide is ready",
      listening: language === "hi" ? "Sunn raha hoon…" : "Listening…",
      thinking: language === "hi" ? "Jawaab dekh raha hoon…" : "Thinking…",
      speaking: language === "hi" ? "Bol raha hoon…" : "Speaking…"
    };
    voiceLabel.textContent = labels[state];
  }

  function stopMicrophoneVisualizer() {
    if (visualizerFrame) cancelAnimationFrame(visualizerFrame);
    visualizerFrame = 0;
    widget.style.removeProperty("--audio-level");
    widget.classList.remove("is-voice-active");
    microphoneStream?.getTracks().forEach(track => track.stop());
    microphoneStream = null;
    audioAnalyser = null;
    if (audioContext && audioContext.state !== "closed") {
      void audioContext.close().catch(error => {
        console.warn("The microphone audio visualizer could not close cleanly.", error);
      });
    }
    audioContext = null;
  }

  async function startMicrophoneVisualizer() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!navigator.mediaDevices?.getUserMedia || !AudioContextClass) return false;
    microphoneStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (!assistantRevealed || panel.hidden || !startingListening) {
      stopMicrophoneVisualizer();
      return false;
    }
    try {
      audioContext = new AudioContextClass();
      await audioContext.resume();
      if (!assistantRevealed || panel.hidden || !startingListening) {
        stopMicrophoneVisualizer();
        return false;
      }
      audioAnalyser = audioContext.createAnalyser();
      audioAnalyser.fftSize = 256;
      audioContext.createMediaStreamSource(microphoneStream).connect(audioAnalyser);
    } catch (error) {
      console.warn("Microphone audio visualization is unavailable; continuing with browser speech recognition.", error);
      stopMicrophoneVisualizer();
      return false;
    }
    const samples = new Uint8Array(audioAnalyser.fftSize);
    const updateAmplitude = () => {
      if (!listening || !audioAnalyser) return;
      audioAnalyser.getByteTimeDomainData(samples);
      let total = 0;
      for (const sample of samples) {
        const amplitude = (sample - 128) / 128;
        total += amplitude * amplitude;
      }
      const level = Math.min(1, Math.sqrt(total / samples.length) * 5);
      widget.style.setProperty("--audio-level", String(level));
      widget.classList.toggle("is-voice-active", level > .035);
      visualizerFrame = requestAnimationFrame(updateAmplitude);
    };
    visualizerFrame = requestAnimationFrame(updateAmplitude);
    return true;
  }

  function speakText(text) {
    if (speechMuted || !speechSynthesis || !window.SpeechSynthesisUtterance || !text.trim()) return;
    speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(text);
    const indianLocale = language === "hi" ? "hi-IN" : "en-IN";
    utterance.lang = indianLocale;
    utterance.rate = .94;
    utterance.pitch = 1;
    utterance.volume = 1;
    const voices = speechSynthesis.getVoices();
    const indianVoices = voices.filter(voice => voice.lang.toLowerCase() === indianLocale.toLowerCase());
    const preferredVoice = indianVoices.find(voice =>
      /\b(male|ravi|madhur|hemant|veer|arjun)\b/i.test(voice.name)
    ) || indianVoices[0];
    if (preferredVoice) utterance.voice = preferredVoice;
    utterance.onstart = () => {
      speaking = true;
      thinking = false;
      if (assistantRevealed && !panel.hidden && !listening) setVisualizerState("speaking");
    };
    utterance.onend = () => {
      speaking = false;
      if (assistantRevealed && !panel.hidden && !listening && !thinking) setVisualizerState("idle");
    };
    utterance.onerror = event => {
      speaking = false;
      if (assistantRevealed && !panel.hidden && !listening && !thinking) setVisualizerState("idle");
      if (event.error !== "canceled" && event.error !== "interrupted") {
        status.textContent = language === "hi"
          ? "Voice reply nahi chala. Aap text mein jawab padh sakte hain."
          : "Voice playback failed. You can still read the reply on screen.";
        console.error("Browser speech playback failed.", event.error);
      }
    };
    speechSynthesis.speak(utterance);
  }

  function updateMuteButton() {
    muteButton.disabled = !speechSynthesis || !window.SpeechSynthesisUtterance;
    muteButton.setAttribute("aria-pressed", String(!speechMuted));
    muteButton.setAttribute("aria-label", speechMuted
      ? language === "hi" ? "Voice replies on karein" : "Unmute voice replies"
      : language === "hi" ? "Voice replies mute karein" : "Mute voice replies");
    muteButton.title = muteButton.getAttribute("aria-label");
    muteButton.textContent = speechMuted ? "◌" : "◖";
  }

  function createActionLink(label, path, className = "mascot-card-action") {
    const link = document.createElement("a");
    link.className = className;
    link.href = resolveSitePath(path);
    link.textContent = label;
    return link;
  }

  function createServiceCard(service) {
    const article = document.createElement("article");
    article.className = "mascot-service-card";
    const heading = document.createElement("div");
    heading.className = "mascot-service-card-heading";
    const icon = document.createElement("span");
    icon.className = "mascot-service-card-icon";
    icon.setAttribute("aria-hidden", "true");
    if (service.iconUrl) {
      const image = document.createElement("img");
      image.src = service.iconUrl;
      image.alt = "";
      icon.append(image);
    } else {
      icon.textContent = service.icon || "✦";
    }
    const title = document.createElement("strong");
    title.textContent = service.name;
    heading.append(icon, title);
    const description = document.createElement("p");
    description.textContent = service.description;
    const price = document.createElement("p");
    price.className = "mascot-service-card-price";
    const itemizedPricing = ITEMIZED_SERVICE_PAGES[service.id];
    const formattedPrice = language === "hi"
      ? `${formatINR(service.price)}${service.billing === "monthly" ? "/mahina" : ""}`
      : displayPrice(service);
    price.textContent = itemizedPricing
      ? language === "hi"
        ? "Individual service rates details page par dekhein."
        : "Open the details page to see individual service rates."
      : `${language === "hi" ? "Starting price" : "Starting at"} ${formattedPrice}`;
    const packageCount = Object.values(service.packages || {}).filter(item =>
      item.approved === true && Number.isSafeInteger(item.price)
    ).length;
    const packageNote = document.createElement("small");
    packageNote.textContent = itemizedPricing
      ? language === "hi"
        ? "Service ko chunein aur Basic, Premium, Advanced rates dekhein"
        : "Select a service to view Basic, Premium and Advanced rates"
      : packageCount
      ? language === "hi"
        ? `${packageCount} approved ${packageCount === 1 ? "package" : "packages"}`
        : `${packageCount} approved ${packageCount === 1 ? "package" : "packages"}`
      : language === "hi"
        ? "Package options JEXOLYT se confirm karein"
        : "Ask JEXOLYT to confirm package options";
    const actions = document.createElement("div");
    actions.className = "mascot-service-card-actions";
    actions.append(
      createActionLink(CARD_ACTION_COPY[language][0], navigateToService(service)),
      createActionLink(CARD_ACTION_COPY[language][1], navigateToService(service, "comparisonHeading")),
      createActionLink(CARD_ACTION_COPY[language][2], `pages/project-planner.html?service=${encodeURIComponent(service.id)}`)
    );
    const orderLink = createActionLink(CARD_ACTION_COPY[language][3], `pages/client-account.html?service=${encodeURIComponent(service.id)}`);
    orderLink.classList.add("mascot-card-action--primary");
    actions.append(orderLink);
    article.append(heading, description, price, packageNote, actions);
    return article;
  }

  function showServiceCards(matches = services) {
    const grid = document.createElement("div");
    grid.className = "mascot-service-results";
    matches.filter(service => service.enabled !== false).forEach(service => grid.append(createServiceCard(service)));
    conversation.append(grid);
    conversation.scrollTop = conversation.scrollHeight;
  }

  function formatPriceAnswer(service) {
    if (ITEMIZED_SERVICE_PAGES[service.id]) {
      return language === "hi"
        ? `${service.name} ki har service ke Basic, Premium aur Advanced rates alag hain. Detailed rate dekhne ke liye service list kholein aur item select karein.`
        : `${service.name} has separate Basic, Premium, and Advanced rates for each service. Open the service list and select an item to view its prices.`;
    }
    const format = (amount, billing = service.billing) => language === "hi"
      ? `${formatINR(amount)}${billing === "monthly" ? "/mahina" : ""}`
      : displayPrice({ ...service, billing }, amount);
    return language === "hi"
      ? `${service.name} ki starting price ${format(service.price)} hai. Final quote aapke requirements review karne ke baad confirm hogi.`
      : `${service.name} starts at ${format(service.price)}. Your final quote is confirmed after the team reviews your requirements.`;
  }

  function addTypingIndicator() {
    const indicator = document.createElement("p");
    indicator.className = "mascot-message mascot-message--assistant mascot-typing";
    indicator.textContent = language === "hi" ? "JEXOLYT guide dekh raha hai…" : "Checking JEXOLYT website details…";
    conversation.append(indicator);
    conversation.scrollTop = conversation.scrollHeight;
    return indicator;
  }

  async function loadServices(refresh = false) {
    if (!catalogPromise || refresh && Date.now() - catalogFetchedAt > 60_000) {
      catalogFetchedAt = Date.now();
      catalogPromise = loadPricingCatalog(new URL("../../pricing-catalog.json", import.meta.url).href)
        .then(catalog => {
          services = catalog.services.filter(service => service.enabled !== false);
          catalogWarning = catalog.source === "live" ? "" : catalog.warning || "Live pricing is temporarily unavailable; showing the published website starting prices.";
          return services;
        })
        .catch(error => {
          catalogPromise = null;
          catalogFetchedAt = 0;
          console.error("Could not load verified JEXOLYT service data.", error);
          throw error;
        });
    }
    return catalogPromise;
  }

  function navigateToService(service, section = "") {
    const itemizedPage = ITEMIZED_SERVICE_PAGES[service.id];
    const path = itemizedPage
      ? itemizedPage.path
      : `pages/service-pricing.html?service=${encodeURIComponent(service.id)}`;
    const anchor = section
      ? `#${itemizedPage?.comparison || section}`
      : "";
    return `${path}${anchor}`;
  }

  function handleQuery(value) {
    const query = normalizeGuideQuery(value);
    const matches = matchGuideServices(value, services);
    const intent = detectGuideIntent(value);
    const isComparisonQuery = intent === "compare";
    const knownService = matches[0]
      || (["price", "timeline", "compare", "features", "packages", "process"].includes(intent) ? selectedService || getCurrentService() : null);
    if (matches[0] && ["price", "timeline", "compare", "features", "packages", "process"].includes(intent)) {
      selectedService = matches[0];
    }

    if (intent === "decline_price") {
      appendMessage(language === "hi"
        ? "Theek hai—price nahi. Aapko service ke features, process, delivery time, ya package ke baare mein kya jaanna hai?"
        : "Sure—no price. Would you like to know about the service features, process, delivery time, or packages?");
      return;
    }

    if (isComparisonQuery && matches.length > 1) {
      const selectedMatches = matches.slice(0, 2);
      const hasItemizedPricing = selectedMatches.some(service => ITEMIZED_SERVICE_PAGES[service.id]);
      appendMessage(language === "hi"
        ? hasItemizedPricing
          ? `${selectedMatches[0].name} aur ${selectedMatches[1].name} ki details dekhein. Itemized rates dedicated pages par milengi:`
          : `${selectedMatches[0].name} aur ${selectedMatches[1].name} ke verified starting prices aur details compare karein:`
        : hasItemizedPricing
          ? `Review ${selectedMatches[0].name} and ${selectedMatches[1].name}. Their itemized rates are on the dedicated pages:`
          : `Here are the verified starting prices and details for ${selectedMatches[0].name} and ${selectedMatches[1].name}:`);
      showServiceCards(selectedMatches);
      return;
    }
    if (isComparisonQuery && knownService) {
      const tiers = ITEMIZED_SERVICE_PAGES[knownService.id]
        ? language === "hi" ? "Basic, Premium aur Advanced" : "Basic, Premium, and Advanced"
        : language === "hi" ? "Basic, Standard aur Premium" : "Basic, Standard, and Premium";
      appendMessage(language === "hi"
        ? `${knownService.name} ke ${tiers} options dekhne ke liye package details khol raha hoon.`
        : `Open the package details to review ${knownService.name} ${tiers} options.`);
      window.location.assign(resolveSitePath(navigateToService(knownService, "comparisonHeading")));
      return;
    }
    if (isComparisonQuery) {
      appendMessage(language === "hi"
        ? "Kaun-si do services compare karni hain? Service names likhein, ya saari services dekh lein."
        : "Which services would you like to compare? Type their names, or browse all services.");
      showServiceCards();
      return;
    }
    if (intent === "timeline") {
      if (knownService) {
        const packages = Object.values(knownService.packages || {}).filter(item => item.approved === true);
        const delivery = packages.map(item => `${item.name}: ${item.deliveryTime}`).join(" · ");
        appendMessage(delivery
          ? `${knownService.name}: ${delivery}`
          : language === "hi"
            ? `${knownService.name} ka delivery time brief review ke baad confirm hota hai.`
            : `${knownService.name} delivery timing is confirmed after the project brief is reviewed.`);
        conversation.append(createActionLink(language === "hi" ? "Package details dekhein" : "View package details", navigateToService(knownService), "mascot-guide-action"));
      } else {
        appendMessage(language === "hi"
          ? "Kaunsi service ka delivery time jaan-na hai? Service ka naam likhein."
          : "Which service’s delivery time would you like to check? Type its name.");
      }
      return;
    }
    if (intent === "features" && knownService) {
      const details = [
        knownService.description,
        ...(knownService.benefits || []),
        ...(knownService.deliverables || [])
      ].filter(Boolean);
      appendMessage(`${knownService.name}: ${details.join(" ")}`);
      conversation.append(createActionLink(
        language === "hi" ? "Package details dekhein" : "View package details",
        navigateToService(knownService),
        "mascot-guide-action"
      ));
      return;
    }
    if (intent === "packages" && knownService) {
      appendMessage(language === "hi"
        ? `${knownService.name} ke available packages aur unke features yahan dekhein.`
        : `Review the available packages and included features for ${knownService.name}.`);
      conversation.append(createActionLink(
        language === "hi" ? "Packages dekhein" : "Explore packages",
        navigateToService(knownService),
        "mascot-guide-action"
      ));
      return;
    }
    if (intent === "packages") {
      appendMessage(language === "hi"
        ? "Kis service ke packages dekhne hain? Yahan se service chunein."
        : "Which service’s packages would you like to explore? Choose one below.");
      showServiceCards();
      return;
    }
    if (matches.length && intent === "unknown") {
      const service = matches[0];
      selectedService = service;
      appendMessage(language === "hi"
        ? `${service.name}: ${service.description} Aap features, process, timeline, ya package ke baare mein poochh sakte hain.`
        : `${service.name}: ${service.description} Ask about its features, process, timeline, or packages.`);
      conversation.append(createActionLink(
        language === "hi" ? "Service details dekhein" : "View service details",
        navigateToService(service),
        "mascot-guide-action"
      ));
      return;
    }
    if (intent === "price" && knownService) {
      appendMessage(formatPriceAnswer(knownService));
      conversation.append(createActionLink(
        language === "hi" ? "Package details dekhein" : "View package details",
        navigateToService(knownService),
        "mascot-guide-action"
      ));
      conversation.scrollTop = conversation.scrollHeight;
      return;
    }
    if (intent === "services") {
      appendMessage(language === "hi"
        ? `${services.length} enabled services JEXOLYT catalog se load ki hain. Website, web apps aur graphic design ke itemized rates unke dedicated pages par hain.`
        : `${services.length} enabled services are listed from the JEXOLYT catalog. Website, web app, and graphic design rates are itemized on their dedicated pages.`);
      showServiceCards();
      return;
    }
    if (intent === "price") {
      appendMessage(language === "hi"
        ? "Kis service ki starting price chahiye? Jaise Website Development, Video Editing, ya SEO & Content. Ek service ka naam bhejiye."
        : "Which service’s starting price would you like? For example, Website Development, Video Editing, or SEO & Content. Send me one service name.");
      return;
    }
    if (intent === "process") {
      appendMessage(language === "hi"
        ? "Service aur package chunein, apne requirements bhejein, phir JEXOLYT team scope aur final quotation confirm karegi. Request submit karne par charge nahi hota; payment accepted final quote ke baad hi ho sakti hai."
        : "Choose a service and package, submit your requirements, and the JEXOLYT team will review the scope and confirm a final quotation. Submitting a request does not charge you; payment may follow only after you accept the final quote.");
      conversation.append(createActionLink(language === "hi" ? "Service aur package chunein" : "Choose a service and package", knownService ? navigateToService(knownService) : "pages/service-pricing.html", "mascot-guide-action"));
      return;
    }
    if (intent === "quote") {
      const route = knownService
        ? `pages/project-planner.html?service=${encodeURIComponent(knownService.id)}`
        : "pages/project-planner.html";
      appendMessage(language === "hi"
        ? "Project planner verified starting estimate dikhata hai. Aapka brief aur contact details bhejne par team scope review karegi; final quote baad mein confirm hoga."
        : "The project planner shows an estimate using published starting prices. The JEXOLYT team reviews your brief before confirming a final quotation.");
      conversation.append(createActionLink(language === "hi" ? "Project planner kholein" : "Open project planner", route, "mascot-guide-action"));
      return;
    }
    if (intent === "orders") {
      appendMessage(language === "hi"
        ? "Order status private hai. Apne client account mein sign in karke requests, quotations aur available payment status check karein."
        : "Order details are private. Sign in to your client account to review requests, quotations, and available payment status.");
      conversation.append(createActionLink(language === "hi" ? "Client account kholein" : "Open client account", "pages/client-account.html", "mascot-guide-action"));
      return;
    }
    if (intent === "purchase") {
      appendMessage(language === "hi"
        ? "Pehle secure client account mein service request submit karein. Request submit karne par charge nahi hota; team final quotation bhejegi. Payment sirf quote accept karne ke baad available ho sakti hai."
        : "Start by submitting a service request in your secure client account. Submitting a request does not charge you; the team will send a final quotation. Payment may be available only after you accept it.");
      const accountPath = knownService
        ? `pages/client-account.html?service=${encodeURIComponent(knownService.id)}`
        : "pages/client-account.html";
      conversation.append(createActionLink(language === "hi" ? "Secure request shuru karein" : "Start a secure request", accountPath, "mascot-guide-action"));
      return;
    }
    if (intent === "policy") {
      appendMessage(language === "hi"
        ? "Is policy ke verified details website par nahi mile. Main guess nahi karunga—team se confirm karne ke liye contact form kholein. Project request submit karne par charge nahi hota; payment sirf accepted final quote ke baad ho sakti hai."
        : "I couldn’t find verified details for that policy on the website, so I won’t guess. Contact the team to confirm. Submitting a project request does not charge you; payment may be available only after a final quote is accepted.");
      conversation.append(createActionLink(language === "hi" ? "Team se poochhein" : "Ask the team", "index.html#contact", "mascot-guide-action"));
      return;
    }
    if (intent === "contact") {
      appendMessage(language === "hi"
        ? "Aap homepage ke contact form se JEXOLYT team ko message bhej sakte hain. Main message bhejne ka daava nahi karunga—form aap khud review karke submit karein."
        : "You can message the JEXOLYT team through the homepage contact form. I won’t claim to send it for you; please review and submit the form yourself.");
      conversation.append(createActionLink(language === "hi" ? "Contact form kholein" : "Open contact form", "index.html#contact", "mascot-guide-action"));
      return;
    }
    if (intent === "portfolio") {
      appendMessage(language === "hi"
        ? "Website par interactive homepage showcase hai, lekin mujhe verified completed-project portfolio directory nahi mili. Aap showcase dekh sakte hain ya team se samples maang sakte hain."
        : "The homepage has an interactive service showcase, but I couldn’t verify a completed-project portfolio directory. Browse the showcase or ask the team for relevant samples.");
      conversation.append(
        createActionLink(language === "hi" ? "Homepage showcase dekhein" : "View homepage showcase", "index.html#home", "mascot-guide-action"),
        createActionLink(language === "hi" ? "Team se samples poochhein" : "Ask the team for samples", "index.html#contact", "mascot-guide-action")
      );
      return;
    }
    const navigation = {
      account: ["pages/login.html", "Client sign in"],
      join: ["index.html#join", "Freelancer opportunities"],
      home: ["index.html#home", "Homepage"]
    };
    if (intent === "about") {
      appendMessage(language === "hi"
        ? "JEXOLYT growing businesses ke liye websites aur digital products plan, design aur build karta hai. Verified company details ke liye About section dekhein."
        : "JEXOLYT plans, designs, and builds websites and digital products for growing businesses. Visit the About section for the verified company overview.");
      conversation.append(createActionLink(language === "hi" ? "About JEXOLYT" : "About JEXOLYT", "index.html#about", "mascot-guide-action"));
      return;
    }
    if (intent === "unknown") {
      appendMessage(language === "hi"
        ? "Is baat ke verified details website par nahi mile, isliye main guess nahi karunga. JEXOLYT team se confirm kar sakte hain."
        : "I couldn’t find verified website details for that, so I won’t guess. You can confirm it with the JEXOLYT team.");
      conversation.append(createActionLink(language === "hi" ? "Team se poochhein" : "Ask the team", "index.html#contact", "mascot-guide-action"));
      return;
    }
    if (navigation[intent]) {
      const [path, label] = navigation[intent];
      appendMessage(language === "hi" ? `${label} section khol raha hoon.` : `Opening ${label}.`);
      window.location.assign(resolveSitePath(path));
      return;
    }
    if (hasAny(query, ["hello", "hi", "hii", "hey", "namaste", "salaam"])) {
      appendMessage(language === "hi"
        ? "Namaste! Main JEXOLYT ka website guide hoon. Services, verified starting prices, project planner, ya website navigation mein help kar sakta hoon."
        : "Hi! I’m the JEXOLYT website guide. I can help with services, published starting prices, the project planner, and website navigation.");
      return;
    }
    appendMessage(language === "hi"
      ? "Main AI chatbot nahi hoon; main website ke verified details aur fixed navigation options use karta hoon. Services, price, packages, project planner, order status ya contact ke baare mein poochhein."
      : "I’m a website guide, not an AI chatbot. I use verified site details and predefined navigation. Ask about services, prices, packages, the project planner, order status, or contacting the team.");
  }

  function renderLanguage() {
    const copy = MASCOT_CONFIG.languages[language];
    widget.setAttribute("aria-label", copy.widgetLabel);
    panel.setAttribute("aria-label", copy.panelLabel);
    panel.lang = copy.speechLanguage;
    panel.querySelector(".mascot-panel-brand small").textContent = language === "hi"
      ? "Aapka business aur tech assistant"
      : "Your Smart Business & Tech Assistant";
    openButton.setAttribute("aria-label", !panel.hidden ? copy.hideAssistant : copy.openAssistant);
    closeButton.setAttribute("aria-label", copy.closeAssistant);
    minimizeButton.setAttribute("aria-label", language === "hi" ? "Assistant minimize karein" : "Minimize assistant");
    chatInput.placeholder = language === "hi" ? "Service ya price ke baare mein poochhein…" : "Ask about services or prices…";
    setVisualizerState(listening ? "listening" : thinking ? "thinking" : speaking ? "speaking" : "idle");
    micButton.setAttribute("aria-label", listening
      ? language === "hi" ? "Voice input band karein" : "Stop voice input"
      : language === "hi" ? "Bolkar poochhein" : "Ask by voice");
    micButton.title = micButton.getAttribute("aria-label");
    suggestions.querySelectorAll("[data-mascot-prompt]").forEach((button, index) => {
      button.textContent = SUGGESTION_COPY[language][index];
    });
    panel.querySelector(".mascot-guide-disclaimer").textContent = language === "hi"
      ? "Voice input aur replies browser mein process hote hain. Voice ko kabhi bhi mute karein."
      : "Voice input and replies use your browser. Mute voice replies any time.";
    panel.querySelector(".mascot-navigation").setAttribute("aria-label", language === "hi" ? "JEXOLYT website dekhein" : "JEXOLYT website navigation");
    if (!recognition) {
      micButton.disabled = true;
      micButton.setAttribute("aria-label", language === "hi" ? "Voice input is browser mein available nahi hai" : "Voice input is unavailable in this browser");
      status.textContent = language === "hi"
        ? "Voice input supported browser par available hai. Aap yahan type karke poochh sakte hain."
        : "Voice input is unavailable in this browser. You can still type your question.";
    }
    updateMuteButton();
    const openingMessage = language === "hi"
      ? "Namaste! JEXOLYT services, published prices, ya website par kahan jaana hai—poochhein."
      : "Hi! Ask about JEXOLYT services, published prices, or where to go next.";
    if (!conversationHistory.length && conversation.firstElementChild) {
      conversation.firstElementChild.textContent = openingMessage;
    }
    languageButtons.forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.mascotLanguage === language));
      button.setAttribute("aria-label", button.dataset.mascotLanguage === "en" ? "Indian English" : "Hinglish");
      button.title = button.dataset.mascotLanguage === "en" ? "Indian English" : "Hinglish";
    });
  }

  function stopListening() {
    startingListening = false;
    stopMicrophoneVisualizer();
    if (!recognition || !listening) {
      listening = false;
      widget.classList.remove("is-listening");
      if (!thinking && !speaking) setVisualizerState("idle");
      renderLanguage();
      return;
    }
    try {
      recognition.stop();
    } catch (error) {
      console.warn("Voice input could not be stopped cleanly.", error);
      listening = false;
      widget.classList.remove("is-listening");
      if (!thinking && !speaking) setVisualizerState("idle");
      renderLanguage();
    }
  }

  async function startListening() {
    if (!recognition) return;
    if (listening) {
      stopListening();
      return;
    }
    if (startingListening) return;
    if (speaking) {
      speechSynthesis?.cancel();
      speaking = false;
    }
    startingListening = true;
    status.textContent = "";
    recognition.lang = language === "hi" ? "hi-IN" : "en-IN";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    try {
      await startMicrophoneVisualizer();
      if (!startingListening || !assistantRevealed || panel.hidden) return;
      recognition.start();
    } catch (error) {
      startingListening = false;
      stopMicrophoneVisualizer();
      console.error("Could not start browser voice input.", error);
      status.textContent = language === "hi"
        ? error.name === "NotAllowedError" || error.name === "SecurityError"
          ? "Mic permission nahi mili. Permission allow karein ya apna sawaal type karein."
          : "Mic start nahi hua. Browser microphone settings check karke phir try karein."
        : error.name === "NotAllowedError" || error.name === "SecurityError"
          ? "Microphone permission was denied. Allow access or type your question."
          : "The microphone could not start. Check browser microphone settings and try again.";
      if (!thinking && !speaking) setVisualizerState("idle");
    }
  }

  if (recognition) {
    recognition.onstart = () => {
      startingListening = false;
      listening = true;
      setVisualizerState("listening");
      renderLanguage();
      status.textContent = language === "hi"
        ? "Bolna shuru karein—transcribed text screen par dikhega."
        : "Go ahead—your spoken words will appear as text.";
    };
    recognition.onresult = event => {
      const transcripts = [];
      let finalTranscript = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const transcript = event.results[index][0]?.transcript?.trim() || "";
        if (!transcript) continue;
        transcripts.push(transcript);
        if (event.results[index].isFinal) finalTranscript += `${transcript} `;
      }
      if (transcripts.length) voiceLabel.textContent = transcripts.join(" ");
      const question = finalTranscript.trim();
      if (question) {
        chatInput.value = question.slice(0, 500);
        stopListening();
        void sendMessage(chatInput.value);
      }
    };
    recognition.onerror = event => {
      startingListening = false;
      listening = false;
      stopMicrophoneVisualizer();
      if (!thinking && !speaking) setVisualizerState("idle");
      renderLanguage();
      const messages = {
        "not-allowed": "Microphone permission was denied. Allow microphone access or type your question.",
        "service-not-allowed": "Voice recognition is blocked by this browser. You can type your question.",
        "no-speech": "No speech was detected. Tap the mic and try again.",
        network: "Voice recognition needs a network connection. You can type your question."
      };
      status.textContent = language === "hi"
        ? event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "Mic permission nahi mili. Permission allow karein ya apna sawaal type karein."
          : event.error === "no-speech"
            ? "Awaaz nahi mili. Mic dabakar dobara boliye."
            : "Voice input nahi chala. Dobara try karein ya type karein."
        : messages[event.error] || "Voice input failed. Please try again or type your question.";
    };
    recognition.onend = () => {
      startingListening = false;
      listening = false;
      stopMicrophoneVisualizer();
      if (!thinking && !speaking) setVisualizerState("idle");
      renderLanguage();
    };
  }

  async function sendMessage(value) {
    const text = value.trim();
    if (!text || text.length > 500) return;
    appendMessage(text, "user");
    chatInput.value = "";
    chatInput.disabled = true;
    const indicator = addTypingIndicator();
    thinking = true;
    setVisualizerState("thinking");
    try {
      await loadServices();
      indicator.remove();
      if (!assistantRevealed || panel.hidden) return;
      if (catalogWarning) catalogStatus.textContent = catalogWarning;
      handleQuery(text);
    } catch (error) {
      indicator.remove();
      console.error("JEXOLYT guide could not access the verified service catalog.", error);
      appendMessage(language === "hi"
        ? "Abhi service catalog load nahi ho raha. Dobara try karein ya JEXOLYT team se contact karein."
        : "The service catalog is unavailable right now. Please try again or contact the JEXOLYT team.");
    } finally {
      thinking = false;
      chatInput.disabled = false;
      if (!speaking && !listening && assistantRevealed && !panel.hidden) setVisualizerState("idle");
      if (assistantRevealed && !panel.hidden) chatInput.focus({ preventScroll: true });
    }
  }

  function setPanelOpen(isOpen) {
    panel.hidden = !isOpen;
    assistantRevealed = isOpen;
    openButton.setAttribute("aria-expanded", String(isOpen));
    widget.classList.toggle("is-open", isOpen);
    widget.classList.toggle("is-opening", isOpen);
    if (isOpen) {
      if (originalPageOverflow === null) originalPageOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = "hidden";
      window.setTimeout(() => widget.classList.remove("is-opening"), 1050);
    } else {
      widget.classList.remove("is-opening");
      if (originalPageOverflow !== null) {
        document.documentElement.style.overflow = originalPageOverflow;
        originalPageOverflow = null;
      }
    }
    persistState();
    if (isOpen) {
      if (speechMuted && !hasGreeted) {
        hasGreeted = true;
      } else if (!hasGreeted) {
        hasGreeted = true;
        speakText(language === "hi"
          ? "Namaste! JEXOLYT services aur website ke baare mein poochhein."
          : "Hi! Ask me about JEXOLYT services or the website.");
      }
      chatInput.focus({ preventScroll: true });
      void loadServices(true).then(() => {
        selectedService = getCurrentService();
        if (catalogWarning) catalogStatus.textContent = catalogWarning;
      }).catch(error => {
        catalogStatus.textContent = language === "hi" ? "Service list abhi unavailable hai." : "Service list is temporarily unavailable.";
        console.error("JEXOLYT service catalog could not be loaded.", error);
      });
    } else {
      if (listening || startingListening) stopListening();
      if (speaking) {
        speechSynthesis?.cancel();
        speaking = false;
      }
      thinking = false;
      widget.classList.remove("is-thinking", "is-speaking", "is-listening");
      setVisualizerState("idle");
      openButton.focus({ preventScroll: true });
    }
    openButton.setAttribute("aria-label", !panel.hidden
      ? MASCOT_CONFIG.languages[language].hideAssistant
      : MASCOT_CONFIG.languages[language].openAssistant);
  }

  openButton.addEventListener("click", () => setPanelOpen(panel.hidden));
  closeButton.addEventListener("click", () => setPanelOpen(false));
  minimizeButton.addEventListener("click", () => setPanelOpen(false));
  muteButton.addEventListener("click", () => {
    speechMuted = !speechMuted;
    if (speechMuted) {
      speechSynthesis?.cancel();
      speaking = false;
      if (!listening && !thinking) setVisualizerState("idle");
    }
    updateMuteButton();
  });
  micButton.addEventListener("click", startListening);
  languageButtons.forEach(button => {
    button.addEventListener("click", () => {
      if (listening) stopListening();
      language = button.dataset.mascotLanguage;
      persistState();
      renderLanguage();
    });
  });
  chatForm.addEventListener("submit", event => {
    event.preventDefault();
    void sendMessage(chatInput.value);
  });
  suggestions.addEventListener("click", event => {
    const button = event.target.closest("[data-mascot-prompt]");
    if (button) void sendMessage(button.dataset.mascotPrompt);
  });
  widget.addEventListener("keydown", event => {
    if (event.key === "Escape" && !panel.hidden) setPanelOpen(false);
  });
  widget.addEventListener("click", event => {
    if (event.target === widget && !panel.hidden) setPanelOpen(false);
  });
  widget.querySelectorAll("[data-site-path]").forEach(link => {
    link.href = resolveSitePath(link.dataset.sitePath);
  });
  renderLanguage();
  panel.hidden = !assistantRevealed;
  widget.classList.toggle("is-open", assistantRevealed);
  if (assistantRevealed) {
    originalPageOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
  }
  openButton.setAttribute("aria-expanded", String(assistantRevealed));
  openButton.setAttribute("aria-label", assistantRevealed
    ? MASCOT_CONFIG.languages[language].hideAssistant
    : MASCOT_CONFIG.languages[language].openAssistant);
  if (assistantRevealed) {
    void loadServices(true).catch(error => {
      console.error("JEXOLYT service catalog could not be restored.", error);
      catalogStatus.textContent = language === "hi" ? "Service list abhi unavailable hai." : "Service list is temporarily unavailable.";
    });
  }

  window.addEventListener("pagehide", stopListening);

  return { setPanelOpen };
}
