import { SERVICES } from "./service-catalog.js";

export function formatINR(amount) {
  return `₹${Number(amount).toLocaleString("en-IN")}`;
}

export function billingLabel(billing) {
  return billing === "monthly" ? "per month" : "one-time";
}

export function displayPrice(service, amount = service.price) {
  const formatted = formatINR(amount);
  return service.billing === "monthly" ? `${formatted}/month` : formatted;
}

function expandDefaultCatalog(source) {
  return source.services.map(service => ({
    ...service,
    minimumPrice: service.price,
    maximumPrice: null,
    billing: service.billing === "monthly" ? "monthly" : undefined,
    packages: Object.fromEntries(Object.entries(source.packageDefaults).map(([id, tier]) => {
      const configured = service.packages?.[id] || {};
      return [id, {
        ...tier,
        ...configured,
        price: configured.price ?? (id === "basic" ? service.price : null),
        billing: service.billing === "monthly" ? "monthly" : "once",
        approved: configured.approved ?? id === "basic"
      }];
    }))
  }));
}

export async function loadPricingCatalog(defaultPath) {
  const apiBase = (document.querySelector('meta[name="jexolyt-api-url"]')?.content || "")
    .trim().replace(/\/+$/, "");
  let apiError = null;
  if (apiBase) {
    try {
      const response = await fetch(`${apiBase}/api/public/pricing`, {
        cache: "no-store",
        signal: AbortSignal.timeout(8000)
      });
      if (!response.ok) throw new Error(`Pricing service returned ${response.status}.`);
      const result = await response.json();
      if (result.success && Array.isArray(result.services)) {
        return { services: result.services, source: "live" };
      }
      throw new Error("Pricing service returned an invalid catalog.");
    } catch (error) {
      apiError = error;
    }
  }

  try {
    const response = await fetch(defaultPath, { cache: "no-store" });
    if (!response.ok) throw new Error(`Default pricing catalog returned ${response.status}.`);
    const catalog = await response.json();
    return {
      services: expandDefaultCatalog(catalog),
      source: "static",
      warning: apiError?.message || ""
    };
  } catch (error) {
    console.error("Could not load JEXOLYT pricing:", apiError || error);
    return {
      services: SERVICES.map(service => ({
        ...service,
        billing: service.billing === "monthly" ? "monthly" : undefined,
        packages: {},
        addons: []
      })),
      source: "built-in",
      warning: "Live pricing is temporarily unavailable. Starting prices are shown from the website catalog."
    };
  }
}

export async function submitPricingRequest(payload, fallbackDetails = {}) {
  const apiBase = (document.querySelector('meta[name="jexolyt-api-url"]')?.content || location.origin)
    .trim().replace(/\/+$/, "");
  let response = await fetch(`${apiBase}/api/public/pricing/requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "omit",
    cache: "no-store",
    body: JSON.stringify(payload)
  });

  if (response.status === 404) {
    const serviceName = fallbackDetails.serviceName || payload.serviceId;
    const packageName = fallbackDetails.packageName || payload.packageId;
    const featureNames = fallbackDetails.featureNames || payload.featureIds;
    const additionalServiceNames = fallbackDetails.additionalServiceNames || payload.additionalServiceIds;
    const oneTimeTotal = fallbackDetails.oneTimeTotal ?? 0;
    const monthlyTotal = fallbackDetails.monthlyTotal ?? 0;
    const totalLabel = payload.billingPeriod === "annual" ? "Annual" : "One-time";
    const fullMessage = [
      "Custom service request",
      `Mobile: ${payload.phone}`,
      `Service: ${serviceName}`,
      `Package: ${packageName}`,
      `Billing period: ${payload.billingPeriod || "one-time"}`,
      `Selected features: ${featureNames.join(", ") || "None"}`,
      `Additional services: ${additionalServiceNames.join(", ") || "None"}`,
      `Preferred delivery: ${payload.deliveryPreference}`,
      `Estimated one-time total: ${formatINR(oneTimeTotal)}`,
      `Estimated monthly total: ${formatINR(monthlyTotal)}/month`,
      "",
      "Project requirements:",
      payload.requirements || "None provided"
    ].join("\n");
    const truncationNotice = "\n[Request details truncated to fit the 5000-character limit.]";
    const message = fullMessage.length > 5000
      ? `${fullMessage.slice(0, 5000 - truncationNotice.length)}${truncationNotice}`
      : fullMessage;
    response = await fetch(`${apiBase}/api/public/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "omit",
      cache: "no-store",
      body: JSON.stringify({
        name: payload.name,
        email: payload.email,
        service: serviceName.slice(0, 100),
        budget: `${totalLabel} ${formatINR(oneTimeTotal)}, monthly ${formatINR(monthlyTotal)}`,
        message
      })
    });
    const contactResult = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(contactResult?.message || `Request failed (${response.status}).`);
    }
    return {
      ...contactResult,
      message: "Your request has been received. The JEXOLYT team will review your project requirements and confirm a quotation."
    };
  }

  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.message || `Request failed (${response.status}).`);
  return result;
}
