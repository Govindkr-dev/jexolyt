import { formatINR, loadPricingCatalog, submitPricingRequest } from "./pricing-client.js";

const byId = id => document.getElementById(id);
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);
const planOrder = ["basic", "standard", "premium"];
const comparisonRows = [
  ["Health monitoring", "Monthly", "Weekly", "Daily"],
  ["Bug fixing", "Basic", "Advanced", "Priority"],
  ["Website backup", "Monthly", "Weekly", "Daily*"],
  ["Security checks", "Basic", "Advanced", "Advanced"],
  ["Speed optimization", "Basic", "Advanced", "Advanced"],
  ["Content updates", "Up to 5", "Up to 10", "Up to 20"],
  ["UI/UX improvements", "—", "Minor", "Monthly"],
  ["Technical SEO", "—", "Basic", "Advanced"],
  ["Performance report", "—", "Monthly", "Monthly"],
  ["Support priority", "Normal", "Priority", "Dedicated"],
  ["Included work time", "2 hours", "5 hours", "10 hours"]
];
const terms = [
  "Plans are billed monthly or annually in advance. Annual plans are paid upfront.",
  "Unused maintenance hours do not carry forward to the next billing period.",
  "Major redesigns and new feature development are quoted separately.",
  "Hosting, domain and third-party subscription charges are not included.",
  "Work starts after website access is arranged securely. Do not send passwords in this form.",
  "Response targets are not guaranteed resolution times.",
  "Emergency support depends on plan availability and the issue.",
  "The client must maintain valid domain and hosting subscriptions.",
  "Work beyond included hours requires approval and may incur extra charges.",
  "Maintenance cannot guarantee zero downtime or complete protection from cyberattacks."
];

let maintenanceService;
let planById = {};

function priceText(amount, billing = "") {
  if (!Number.isSafeInteger(amount) || amount < 0) return "Custom quote";
  return `${formatINR(amount)}${billing === "monthly" ? "/month" : ""}`;
}

function renderPlans(service) {
  planById = Object.fromEntries(planOrder.map(id => [id, service.packages?.[id]]));
  byId("maintenancePlans").innerHTML = planOrder.map((id, index) => {
    const plan = planById[id];
    if (!plan) return "";
    const isPopular = id === "standard";
    const features = (plan.features || []).map(feature => `<li><i class="fa-solid fa-check" aria-hidden="true"></i>${escapeHTML(feature)}</li>`).join("");
    const annualText = Number.isSafeInteger(plan.annualPrice)
      ? `${priceText(plan.annualPrice)} / year`
      : "Annual price confirmed after review";
    return `<article class="maintenance-plan-card${isPopular ? " maintenance-plan-card--popular" : ""}">
      <div class="maintenance-plan-topline"><span>0${index + 1} / CARE PLAN</span>${isPopular ? '<span class="maintenance-plan-badge">MOST POPULAR</span>' : ""}</div>
      <h3>${escapeHTML(plan.name)}</h3>
      <p class="maintenance-plan-fit">${escapeHTML(["For portfolios and small business websites.", "For growing business and professional websites.", "For e-commerce sites, portals and web applications."][index])}</p>
      <div class="maintenance-plan-price">${priceText(plan.price)}<span>/month</span></div>
      <p class="maintenance-annual-price">${escapeHTML(annualText)}</p>
      <ul class="maintenance-plan-features">${features}</ul>
      <div class="maintenance-plan-meta"><span><i class="fa-regular fa-clock" aria-hidden="true"></i> ${escapeHTML(plan.revisions)}</span><span><i class="fa-regular fa-life-ring" aria-hidden="true"></i> ${escapeHTML(plan.support)}</span></div>
      <a class="maintenance-plan-cta${isPopular ? " maintenance-plan-cta--gold" : ""}" href="#inquiry" data-plan="${escapeHTML(id)}">Choose ${escapeHTML(plan.name)} <span aria-hidden="true">→</span></a>
    </article>`;
  }).join("");

  byId("maintenancePlan").innerHTML = '<option value="">Choose a plan</option>' +
    planOrder.map(id => {
      const plan = planById[id];
      return plan ? `<option value="${escapeHTML(id)}">${escapeHTML(plan.name)} — ${escapeHTML(priceText(plan.price, "monthly"))}</option>` : "";
    }).join("");
}

function renderComparison() {
  byId("maintenanceComparison").innerHTML = comparisonRows.map(([label, ...values]) =>
    `<tr><th scope="row">${escapeHTML(label)}</th>${values.map(value => `<td>${escapeHTML(value)}</td>`).join("")}</tr>`
  ).join("");
}

function renderAddons(service) {
  const addons = service.addons || [];
  byId("maintenanceAddons").innerHTML = addons.map((addon, index) => `
    <article class="maintenance-addon-card">
      <span class="maintenance-addon-index">${String(index + 1).padStart(2, "0")}</span>
      <h3>${escapeHTML(addon.name)}</h3>
      <p>${escapeHTML(addon.description)}</p>
      <strong>From ${priceText(addon.startingPrice)}</strong>
      <button type="button" class="maintenance-addon-link" data-addon="${escapeHTML(addon.id)}">Add to inquiry <span aria-hidden="true">↗</span></button>
    </article>`).join("");

  byId("maintenanceAddonOptions").innerHTML = addons.map(addon => `
    <label class="maintenance-addon-option">
      <input type="checkbox" name="addons" value="${escapeHTML(addon.id)}">
      <span>${escapeHTML(addon.name)}</span><strong>From ${priceText(addon.startingPrice)}</strong>
    </label>`).join("");
}

function renderTerms() {
  byId("maintenanceTerms").innerHTML = terms.map((term, index) =>
    `<div class="maintenance-term"><span>${String(index + 1).padStart(2, "0")}</span><p>${escapeHTML(term)}</p></div>`
  ).join("");
}

function updateEstimate() {
  const plan = planById[byId("maintenancePlan").value];
  const billingPeriod = byId("maintenanceBilling").value;
  const selectedPrice = billingPeriod === "annual" ? plan?.annualPrice : plan?.price;
  const selectedAddons = [...document.querySelectorAll('input[name="addons"]:checked')];
  const addonTotal = selectedAddons.reduce((total, input) => {
    const addon = maintenanceService.addons.find(item => item.id === input.value);
    return total + (Number.isSafeInteger(addon?.startingPrice) ? addon.startingPrice : 0);
  }, 0);
  const hasUnpricedAddon = selectedAddons.some(input =>
    !Number.isSafeInteger(maintenanceService.addons.find(item => item.id === input.value)?.startingPrice)
  );
  const estimate = byId("maintenanceEstimate");

  if (!plan) {
    estimate.textContent = "Choose a plan to view its starting price.";
    return;
  }
  if (!Number.isSafeInteger(selectedPrice)) {
    estimate.textContent = "Annual price needs confirmation. We’ll provide a scoped quote.";
    return;
  }
  const total = selectedPrice + addonTotal;
  const period = billingPeriod === "annual" ? "year, paid upfront" : "month";
  estimate.textContent = `Starting estimate: ${priceText(total)} per ${period}${hasUnpricedAddon ? " + selected services quoted after review" : ""}.`;
}

function normalizePhone(value) {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.startsWith("91") && digits.length === 12) return `+${digits}`;
  return `+${digits}`;
}

function bindControls() {
  document.addEventListener("click", event => {
    const planLink = event.target.closest("[data-plan]");
    if (planLink) {
      byId("maintenancePlan").value = planLink.dataset.plan;
      updateEstimate();
    }
    const addonButton = event.target.closest("[data-addon]");
    if (addonButton) {
      const checkbox = [...document.querySelectorAll('input[name="addons"]')]
        .find(input => input.value === addonButton.dataset.addon);
      if (checkbox) {
        checkbox.checked = true;
        updateEstimate();
      }
      byId("inquiry").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
  byId("maintenancePlan").addEventListener("change", updateEstimate);
  byId("maintenanceBilling").addEventListener("change", updateEstimate);
  byId("maintenanceAddonOptions").addEventListener("change", updateEstimate);
  byId("maintenanceForm").addEventListener("submit", submitInquiry);
}

async function submitInquiry(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const status = form.querySelector(".maintenance-status");
  const submit = form.querySelector('[type="submit"]');
  const data = new FormData(form);
  const planId = String(data.get("plan") || "");
  const plan = planById[planId];

  if (!plan) {
    status.textContent = "Choose a maintenance plan before sending your inquiry.";
    status.classList.add("maintenance-status--error");
    return;
  }
  const phone = normalizePhone(String(data.get("phone") || ""));
  if (!/^\+[1-9]\d{9,14}$/.test(phone)) {
    status.textContent = "Enter a valid phone number with country code, such as +91 98765 43210.";
    status.classList.add("maintenance-status--error");
    return;
  }

  const selectedAddonIds = [...document.querySelectorAll('input[name="addons"]:checked')].map(input => input.value);
  const website = String(data.get("website") || "").trim();
  const brief = String(data.get("brief") || "").trim();
  const requirements = [website ? `Website URL: ${website}` : "", brief].filter(Boolean).join("\n\n");
  const payload = {
    name: String(data.get("name") || "").trim(),
    email: String(data.get("email") || "").trim(),
    phone,
    serviceId: maintenanceService.id,
    packageId: planId,
    billingPeriod: String(data.get("billingPeriod") || "monthly"),
    featureIds: selectedAddonIds,
    additionalServiceIds: [],
    deliveryPreference: "standard",
    requirements
  };
  const selectedAddons = selectedAddonIds.map(id => maintenanceService.addons.find(addon => addon.id === id));
  const estimatedPlanPrice = payload.billingPeriod === "annual" ? plan.annualPrice : plan.price;
  const oneTimeTotal = payload.billingPeriod === "annual" && Number.isSafeInteger(estimatedPlanPrice)
    ? estimatedPlanPrice + selectedAddons.reduce((sum, addon) => sum + (addon?.startingPrice || 0), 0)
    : selectedAddons.reduce((sum, addon) => sum + (addon?.startingPrice || 0), 0);
  const monthlyTotal = payload.billingPeriod === "monthly" && Number.isSafeInteger(estimatedPlanPrice)
    ? estimatedPlanPrice
    : 0;

  status.classList.remove("maintenance-status--error", "maintenance-status--success");
  status.textContent = "Sending your inquiry…";
  submit.disabled = true;
  try {
    const result = await submitPricingRequest(payload, {
      serviceName: maintenanceService.name,
      packageName: plan.name,
      featureNames: selectedAddons.map(addon => addon?.name || ""),
      additionalServiceNames: [],
      oneTimeTotal,
      monthlyTotal
    });
    status.textContent = result.message || "Your inquiry has been received. We’ll review your requirements and confirm the scope.";
    status.classList.add("maintenance-status--success");
    form.reset();
    updateEstimate();
  } catch (error) {
    console.error("Could not submit website maintenance inquiry:", error);
    status.textContent = error.message || "We couldn’t send your inquiry. Please try again.";
    status.classList.add("maintenance-status--error");
  } finally {
    submit.disabled = false;
  }
}

async function initialize() {
  const catalog = await loadPricingCatalog("../pricing-catalog.json");
  maintenanceService = catalog.services.find(service => service.id === "maintenance");
  if (!maintenanceService) {
    byId("maintenancePlans").innerHTML = '<p class="maintenance-load-error">Maintenance pricing is temporarily unavailable. Please contact our team.</p>';
    console.error("The pricing catalog does not include the website maintenance service.");
    return;
  }

  renderPlans(maintenanceService);
  renderComparison();
  renderAddons(maintenanceService);
  renderTerms();
  bindControls();
  if (catalog.warning) console.warn("Using the website pricing fallback:", catalog.warning);
}

initialize();
