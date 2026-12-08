function safeButtonUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const trimmed = value.trim();
  if (trimmed.startsWith("#") || trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  try {
    const url = new URL(trimmed);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function renderHeadline(element, value) {
  const lines = value.split(/\r?\n/).slice(0, 5);
  element.replaceChildren();
  lines.forEach((line, index) => {
    if (index) element.append(document.createElement("br"));
    const content = document.createTextNode(line);
    if (index === lines.length - 1 && lines.length > 1) {
      const emphasis = document.createElement("em");
      emphasis.append(content);
      element.append(emphasis);
    } else {
      element.append(content);
    }
  });
}

async function loadHomepageContent() {
  const apiBase = document.querySelector('meta[name="jexolyt-api-url"]')?.content.trim() || "";
  const response = await fetch(`${apiBase}/api/public/content`, { cache: "no-store" });
  if (!response.ok || !(response.headers.get("content-type") || "").includes("application/json")) return;
  const result = await response.json();
  const content = result.content || {};
  const title = document.getElementById("homepageHeroTitle");
  const description = document.getElementById("homepageHeroDescription");
  const button = document.getElementById("homepageHeroButton");
  if (title && typeof content.heroTitle === "string" && content.heroTitle.trim()) {
    renderHeadline(title, content.heroTitle.trim());
  }
  if (description && typeof content.heroDescription === "string" && content.heroDescription.trim()) {
    description.textContent = content.heroDescription;
  }
  if (button && typeof content.buttonLabel === "string" && content.buttonLabel.trim()) {
    button.textContent = `${content.buttonLabel.trim()} →`;
  }
  const buttonUrl = safeButtonUrl(content.buttonUrl);
  if (button && buttonUrl) button.href = buttonUrl;
  window.dispatchEvent(new CustomEvent("jexolyt:homepage-content-updated", {
    detail: {
      heroTitle: content.heroTitle,
      heroDescription: content.heroDescription,
      buttonLabel: content.buttonLabel,
      buttonUrl
    }
  }));
}

loadHomepageContent().catch(error => {
  console.error("Could not load JEXOLYT homepage content:", error.message);
});
