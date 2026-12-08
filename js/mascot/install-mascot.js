const widgetMarkup = `
  <aside class="mascot-widget" id="jexolyt-mascot" aria-label="JEXOLYT website assistant">
    <div class="mascot-launcher">
      <button class="mascot-open-button" id="mascotOpenButton" type="button" aria-expanded="false" aria-controls="mascotPanel" aria-label="Open JEXOLYT assistant">
        <img src="${new URL("../../assets/jexolyt-assistant-icon.png", import.meta.url).href}" alt="">
      </button>
    </div>
    <section class="mascot-panel" id="mascotPanel" aria-label="Ask the JEXOLYT assistant" hidden>
      <aside class="mascot-sidebar">
        <a class="mascot-sidebar-brand" data-site-path="index.html#home" href="#" aria-label="JEXOLYT home">
          <img src="${new URL("../../assets/jexolyt-icon-red.png", import.meta.url).href}" alt="">
          <strong>JEXOLYT</strong>
        </a>
        <nav class="mascot-navigation" aria-label="JEXOLYT website navigation">
          <a class="is-current" href="#assistant" aria-current="page"><span>▣</span>AI Assistant</a>
          <a data-site-path="services.html" href="#"><span>♧</span>Services</a>
          <a data-site-path="pages/service-pricing.html" href="#"><span>◇</span>Packages</a>
          <a data-site-path="index.html#home" href="#"><span>▧</span>Portfolio</a>
          <a data-site-path="pages/project-planner.html" href="#"><span>☑</span>Ask for Quote</a>
          <a data-site-path="pages/client-account.html" href="#"><span>▤</span>Orders</a>
          <a data-site-path="index.html#contact" href="#"><span>ⓘ</span>Support</a>
        </nav>
        <div class="mascot-sidebar-help">
          <strong>Need Help?</strong>
          <span>Talk to our team</span>
          <a data-site-path="index.html#contact" href="#">Contact Support ↗</a>
        </div>
      </aside>
      <main class="mascot-main" id="assistant">
        <header class="mascot-panel-header">
          <div class="mascot-panel-brand"><span class="mascot-header-sparkle">✦</span><span><strong>JEXOLYT AI</strong><small>Your Smart Business &amp; Tech Assistant</small></span></div>
          <div class="mascot-panel-controls">
            <div class="mascot-language-switch" role="group" aria-label="Assistant language">
              <button type="button" data-mascot-language="en" aria-pressed="false">EN</button>
              <button type="button" data-mascot-language="hi" aria-pressed="true">HN</button>
            </div>
            <button type="button" class="mascot-control-button mascot-theme-button" id="mascotMuteButton" aria-label="Mute voice replies" aria-pressed="true" title="Mute voice replies">◖</button>
            <button type="button" class="mascot-control-button" id="mascotMinimizeButton" aria-label="Minimize assistant" title="Minimize assistant">⌗</button>
            <button type="button" class="mascot-control-button" id="mascotCloseButton" aria-label="Close assistant">×</button>
          </div>
        </header>
        <section class="mascot-welcome" aria-label="JEXOLYT AI introduction">
          <div class="mascot-voice-stage" aria-hidden="true">
            <div class="mascot-visualizer">
              <i class="mascot-visualizer-particle"></i><i class="mascot-visualizer-particle"></i>
              <i class="mascot-visualizer-particle"></i><i class="mascot-visualizer-particle"></i>
              <i class="mascot-visualizer-particle"></i><i class="mascot-visualizer-particle"></i>
              <div class="mascot-voice-orb">
                <span class="mascot-orb-ring mascot-orb-ring--outer"></span>
                <span class="mascot-orb-ring mascot-orb-ring--middle"></span>
                <span class="mascot-orb-ring mascot-orb-ring--inner"></span>
                <span class="mascot-orb-core"><i></i><i></i><i></i><i></i><i></i></span>
              </div>
            </div>
          </div>
          <h1>Hi! I'm <span>JEXOLYT AI</span></h1>
          <p>Your personal guide to explore services, get quotes, and grow your business with JEXOLYT.</p>
          <p class="mascot-voice-label" id="mascotVoiceLabel">JEXOLYT guide is ready</p>
          <div class="mascot-suggestions" id="mascotSuggestions" aria-label="Quick actions">
            <button type="button" data-mascot-prompt="Show me all services">▦ &nbsp;Explore Services</button>
            <button type="button" data-mascot-prompt="I want to request a quote">◇ &nbsp;Get a Quote</button>
            <button type="button" data-mascot-prompt="Show me your portfolio">▧ &nbsp;View Portfolio</button>
            <button type="button" data-mascot-prompt="Show me all services">▱ &nbsp;Pricing &amp; Packages</button>
            <button type="button" data-mascot-prompt="I want to contact your team">♧ &nbsp;Talk to Support</button>
          </div>
        </section>
        <p class="mascot-voice-status" id="mascotVoiceStatus" role="status" aria-live="polite"></p>
        <p class="mascot-voice-status" id="mascotCatalogStatus" role="status"></p>
        <div class="mascot-conversation" id="mascotConversation" role="log" aria-live="polite" aria-relevant="additions text">
          <p class="mascot-message mascot-message--assistant">Hi! Ask about JEXOLYT services, published prices, or where to go next.</p>
        </div>
        <form class="mascot-chat-form" id="mascotChatForm">
          <label class="sr-only" for="mascotChatInput">Ask JEXOLYT about services or website navigation</label>
          <span class="mascot-composer-sparkle" aria-hidden="true">✦</span>
          <input id="mascotChatInput" type="text" maxlength="500" autocomplete="off" placeholder="Ask about services or prices…" required>
          <button type="button" class="mascot-mic-button" id="mascotMicButton" aria-label="Start voice input" title="Start voice input"><span aria-hidden="true"></span></button>
          <button type="submit" class="mascot-send-button" aria-label="Send message">➤</button>
        </form>
        <p class="mascot-guide-disclaimer">ⓘ &nbsp;Voice input and replies are processed in your browser. You can mute voice replies any time.</p>
      </main>
    </section>
  </aside>`;

if (!document.getElementById("jexolyt-mascot")) {
  document.body.insertAdjacentHTML("beforeend", widgetMarkup);
}

function initializeAssistant() {
  import("./mascot.js").catch(error => {
    console.error("The JEXOLYT assistant could not be initialized.", error);
  });
}

const stylesheet = document.createElement("link");
stylesheet.rel = "stylesheet";
stylesheet.href = new URL("../../css/mascot-widget.css", import.meta.url).href;
stylesheet.addEventListener("load", initializeAssistant, { once: true });
stylesheet.addEventListener("error", () => {
  console.error("The JEXOLYT assistant styles could not be loaded.");
  initializeAssistant();
}, { once: true });
document.head.append(stylesheet);
