const defaultPricing = require("../../../pricing-catalog.json");
const crypto = require("crypto");
const { getStorage } = require("firebase-admin/storage");
const { getFirebaseAdminApp } = require("../services/firebaseAdminApp");

const SERVICE_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,59}$/;
const MAX_PRICE = 10_000_000;
const EMAIL_PATTERN = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
const SERVICE_DEPARTMENT_IDS = new Set(["technology", "digital", "creativity", "advanced"]);
const CATEGORY_DEPARTMENTS = {
    "Web & Technology": "technology",
    "Marketing & Growth": "digital",
    "Design & Creative": "creativity",
    "Business Support": "advanced"
};
const SERVICE_DEPARTMENT_LABELS = {
    technology: "Technology",
    digital: "Digital",
    creativity: "Creativity",
    advanced: "Advanced"
};

function getServiceDepartmentId(service) {
    const department = service?.department || CATEGORY_DEPARTMENTS[service?.category];
    return SERVICE_DEPARTMENT_IDS.has(department) ? department : null;
}

function getServiceDepartmentName(departmentId) {
    const label = SERVICE_DEPARTMENT_LABELS[departmentId];
    return label ? `${label} Department` : null;
}

function isText(value, maxLength, allowEmpty = false) {
    return typeof value === "string" && value.length <= maxLength &&
        (allowEmpty || Boolean(value.trim()));
}

function cleanText(value) {
    return value.trim().replace(/[\r\n]+/g, " ");
}

function validPrice(value, allowNull = false) {
    return allowNull && value === null ||
        Number.isSafeInteger(value) && value >= 0 && value <= MAX_PRICE;
}

function hasOnlyKeys(value, allowed) {
    return Object.keys(value).every(key => allowed.includes(key));
}

function validateStringList(value, maxItems = 30, maxLength = 500) {
    return Array.isArray(value) && value.length <= maxItems &&
        value.every(item => isText(item, maxLength) && item.trim());
}

function normalizeCatalogDepartments(catalog) {
    return {
        ...catalog,
        services: catalog.services.map(service => ({
            ...service,
            department: service.department === undefined
                ? CATEGORY_DEPARTMENTS[service.category] ?? null
                : service.department
        }))
    };
}

function validIconUrl(value) {
    if (value === undefined || value === "") return true;
    if (!isText(value, 1000)) return false;
    try {
        const url = new URL(value);
        return url.protocol === "https:" &&
            url.hostname === "firebasestorage.googleapis.com" &&
            url.pathname.startsWith("/v0/b/") &&
            url.searchParams.get("alt") === "media" &&
            Boolean(url.searchParams.get("token"));
    } catch {
        return false;
    }
}

function buildDefaultCatalog(source = defaultPricing) {
    return {
        services: source.services.map(service => {
            const copy = structuredClone(service);
            return {
                ...copy,
                minimumPrice: service.price,
                maximumPrice: null,
                packages: Object.fromEntries(Object.entries(source.packageDefaults).map(([id, tier]) => {
                    const configured = service.packages?.[id] || {};
                    return [id, {
                        ...structuredClone(tier),
                        ...structuredClone(configured),
                        price: configured.price ?? (id === "basic" ? service.price : null),
                        billing: service.billing,
                        approved: configured.approved ?? id === "basic"
                    }];
                }))
            };
        })
    };
}

function validatePricingCatalog(input) {
    if (!input || typeof input !== "object" || Array.isArray(input) ||
        !hasOnlyKeys(input, ["services"]) ||
        !Array.isArray(input.services) || input.services.length > 100) return null;

    const ids = new Set();
    const services = [];
    for (const service of input.services) {
        if (!service || typeof service !== "object" || Array.isArray(service) ||
            !hasOnlyKeys(service, ["id", "name", "icon", "iconUrl", "category", "department", "description", "overview", "price", "minimumPrice", "maximumPrice", "billing", "enabled", "benefits", "deliverables", "technologies", "packages", "addons"]) ||
            !isText(service.id, 60) || !SERVICE_ID_PATTERN.test(service.id) || ids.has(service.id) ||
            !isText(service.name, 120) || !isText(service.icon, 100) ||
            !validIconUrl(service.iconUrl) ||
            !isText(service.category, 100) ||
            !SERVICE_DEPARTMENT_IDS.has(service.department === undefined
                ? CATEGORY_DEPARTMENTS[service.category]
                : service.department) ||
            !isText(service.description, 1000) ||
            !isText(service.overview, 2000) || !validPrice(service.price) ||
            !validPrice(service.minimumPrice) || service.minimumPrice > service.price ||
            !validPrice(service.maximumPrice, true) ||
            service.maximumPrice !== null && service.price > service.maximumPrice ||
            !["once", "monthly"].includes(service.billing) || typeof service.enabled !== "boolean" ||
            !validateStringList(service.benefits) || !validateStringList(service.deliverables) ||
            !validateStringList(service.technologies) ||
            !service.packages || typeof service.packages !== "object" || Array.isArray(service.packages) ||
            !Array.isArray(service.addons) || service.addons.length > 50) return null;
        ids.add(service.id);

        const packages = {};
        for (const id of ["basic", "standard", "premium"]) {
            const tier = service.packages[id];
            if (!tier || typeof tier !== "object" || Array.isArray(tier) ||
            !hasOnlyKeys(tier, ["name", "price", "annualPrice", "billing", "approved", "features", "revisions", "deliveryTime", "support", "limitations"]) ||
                !isText(tier.name, 40) || !validPrice(tier.price, id !== "basic") ||
                tier.annualPrice !== undefined && !validPrice(tier.annualPrice, true) ||
                tier.annualPrice !== undefined && tier.annualPrice !== null && tier.billing !== "monthly" ||
                !["once", "monthly"].includes(tier.billing) || tier.billing !== service.billing ||
                typeof tier.approved !== "boolean" ||
                !validateStringList(tier.features) || !validateStringList(tier.limitations) ||
                !isText(tier.revisions, 100) || !isText(tier.deliveryTime, 150) ||
                !isText(tier.support, 150) ||
                (id === "basic" && (tier.price !== service.price || !tier.approved)) ||
                (id !== "basic" && tier.approved && tier.price === null)) return null;
            packages[id] = {
                name: cleanText(tier.name),
                price: tier.price,
                ...(tier.annualPrice === undefined ? {} : { annualPrice: tier.annualPrice }),
                billing: tier.billing,
                approved: tier.approved,
                features: tier.features.map(cleanText),
                revisions: cleanText(tier.revisions),
                deliveryTime: cleanText(tier.deliveryTime),
                support: cleanText(tier.support),
                limitations: tier.limitations.map(cleanText)
            };
        }

        const addonIds = new Set();
        const addons = [];
        for (const addon of service.addons) {
            if (!addon || typeof addon !== "object" || Array.isArray(addon) ||
                !hasOnlyKeys(addon, ["id", "name", "description", "price", "startingPrice", "billing", "approved"]) ||
                !isText(addon.id, 60) || !SERVICE_ID_PATTERN.test(addon.id) || addonIds.has(addon.id) ||
                !isText(addon.name, 120) || !isText(addon.description, 500) ||
                !validPrice(addon.price, true) || !["once", "monthly"].includes(addon.billing) ||
                addon.startingPrice !== undefined && addon.startingPrice !== null && !validPrice(addon.startingPrice) ||
                typeof addon.approved !== "boolean" || (addon.approved && addon.price === null)) return null;
            addonIds.add(addon.id);
            addons.push({
                id: addon.id,
                name: cleanText(addon.name),
                description: cleanText(addon.description),
                price: addon.price,
                ...(addon.startingPrice === undefined ? {} : { startingPrice: addon.startingPrice }),
                billing: addon.billing,
                approved: addon.approved
            });
        }

        services.push({
            id: service.id,
            name: cleanText(service.name),
            icon: service.icon.trim(),
            ...(service.iconUrl ? { iconUrl: service.iconUrl } : {}),
            category: cleanText(service.category),
            department: service.department === undefined ? CATEGORY_DEPARTMENTS[service.category] : service.department,
            description: cleanText(service.description),
            overview: cleanText(service.overview),
            price: service.price,
            minimumPrice: service.minimumPrice,
            maximumPrice: service.maximumPrice,
            billing: service.billing,
            enabled: service.enabled,
            benefits: service.benefits.map(cleanText),
            deliverables: service.deliverables.map(cleanText),
            technologies: service.technologies.map(cleanText),
            packages,
            addons
        });
    }

    return { services };
}

function validatePricingRequest(input, catalog) {
    if (!input || typeof input !== "object" || Array.isArray(input)) return null;
    if (!hasOnlyKeys(input, ["name", "email", "phone", "serviceId", "packageId", "billingPeriod", "featureIds", "additionalServiceIds", "deliveryPreference", "requirements"])) return null;
    const { name, email, phone, serviceId, packageId, featureIds, additionalServiceIds, deliveryPreference, requirements } = input;
    if (!isText(name, 100) || !isText(email, 254) || !EMAIL_PATTERN.test(email.trim()) ||
        typeof phone !== "string" || !/^\+[1-9]\d{9,14}$/.test(phone) ||
        !isText(serviceId, 60) || !["basic", "standard", "premium", "custom"].includes(packageId) ||
        !Array.isArray(featureIds) || featureIds.length > 50 ||
        featureIds.some(id => !isText(id, 60) || !SERVICE_ID_PATTERN.test(id)) ||
        new Set(featureIds).size !== featureIds.length ||
        !Array.isArray(additionalServiceIds) || additionalServiceIds.length > 11 ||
        additionalServiceIds.some(id => !isText(id, 60) || !SERVICE_ID_PATTERN.test(id)) ||
        new Set(additionalServiceIds).size !== additionalServiceIds.length ||
        input.billingPeriod !== undefined && !["monthly", "annual"].includes(input.billingPeriod) ||
        !["standard", "priority", "flexible"].includes(deliveryPreference) ||
        !isText(requirements, 5000, true)) return null;

    const service = catalog.services.find(item => item.id === serviceId && item.enabled);
    if (!service || additionalServiceIds.includes(serviceId)) return null;
    const billingPeriod = input.billingPeriod || (service.billing === "monthly" ? "monthly" : "once");
    if (billingPeriod === "annual" && service.billing !== "monthly") return null;
    const selectedAddons = featureIds.map(id => service.addons.find(addon => addon.id === id));
    if (selectedAddons.some(addon => !addon)) return null;
    const additionalServices = additionalServiceIds.map(id => catalog.services.find(item => item.id === id && item.enabled));
    if (additionalServices.some(item => !item)) return null;

    const selectedPackage = packageId === "custom" ? null : service.packages[packageId];
    const packagePrice = billingPeriod === "annual" ? selectedPackage?.annualPrice : selectedPackage?.price;
    const usePackagePrice = selectedPackage?.approved === true && validPrice(packagePrice);
    let oneTimeTotal = 0;
    let monthlyTotal = 0;
    let quotationRequired = Boolean(selectedPackage && !usePackagePrice);
    const breakdown = [];
    const addLine = (label, price, billing, approved) => {
        if (!approved || !validPrice(price)) {
            quotationRequired = true;
            breakdown.push({ label, price: null, billing, quoteRequired: true });
            return;
        }
        if (billing === "monthly") monthlyTotal += price;
        else oneTimeTotal += price;
        breakdown.push({ label, price, billing, quoteRequired: false });
    };

    addLine(`${service.name} — ${selectedPackage?.name || "Custom"} package`,
        usePackagePrice ? packagePrice : billingPeriod === "annual" ? null : service.price,
        billingPeriod === "annual" ? "once" : service.billing,
        packageId === "custom" || !selectedPackage || usePackagePrice || packageId === "basic");
    for (const addon of selectedAddons) {
        addLine(addon.name, addon.price, addon.billing, addon.approved);
    }
    for (const additional of additionalServices) {
        addLine(additional.name, additional.price, additional.billing, true);
    }

    return {
        name: cleanText(name),
        email: email.trim().toLowerCase(),
        phone,
        service,
        packageId,
        billingPeriod,
        selectedPackage,
        selectedAddons,
        additionalServices,
        deliveryPreference,
        requirements: requirements.trim(),
        oneTimeTotal,
        monthlyTotal,
        quotationRequired,
        breakdown
    };
}

function createPricingHandlers({
    AdminRecord,
    AuditLog,
    fetchImpl = globalThis.fetch,
    env = process.env,
    canViewWebsiteInquiries = () => false
}) {
    async function getCatalog() {
        const record = await AdminRecord.findOne({
            module: "pricing",
            "data.type": "pricing-catalog",
            status: "published",
            deletedAt: null
        }).lean();
        return normalizeCatalogDepartments(record ? record.data.catalog : buildDefaultCatalog());
    }

    async function publicCatalog(req, res, next) {
        try {
            const catalog = await getCatalog();
            return res.json({ success: true, services: catalog.services.filter(service => service.enabled) });
        } catch (error) {
            return next(error);
        }
    }

    async function resolveService(serviceName) {
        const catalog = await getCatalog();
        const service = catalog.services.find(item =>
            item.enabled && item.name.toLowerCase() === serviceName.toLowerCase()
        );
        if (!service) return null;
        const departmentId = getServiceDepartmentId(service);
        return {
            id: service.id,
            name: service.name,
            departmentId,
            departmentName: getServiceDepartmentName(departmentId)
        };
    }

    async function adminCatalog(req, res, next) {
        try {
            const catalog = await getCatalog();
            return res.json({ success: true, services: catalog.services });
        } catch (error) {
            return next(error);
        }
    }

    async function submitRequest(req, res, next) {
        try {
            const catalog = await getCatalog();
            const request = validatePricingRequest(req.body, catalog);
            if (!request) {
                return res.status(400).json({ success: false, message: "Check your contact details and selected service options." });
            }
            const data = {
                type: "pricing-request",
                name: request.name,
                email: request.email,
                phone: request.phone,
                serviceId: request.service.id,
                serviceName: request.service.name,
                departmentId: getServiceDepartmentId(request.service),
                departmentIds: [getServiceDepartmentId(request.service)],
                departmentNames: [getServiceDepartmentName(getServiceDepartmentId(request.service))],
                packageId: request.packageId,
                packageName: request.selectedPackage?.name || "Custom",
                source: "service-pricing",
                sourceLabel: "Service pricing",
                billingPeriod: request.billingPeriod,
                selectedFeatures: request.selectedAddons.map(item => ({
                    id: item.id, name: item.name, price: item.approved ? item.price : null, billing: item.billing,
                    quoteRequired: !item.approved
                })),
                additionalServices: request.additionalServices.map(item => ({
                    id: item.id, name: item.name, price: item.price, billing: item.billing
                })),
                deliveryPreference: request.deliveryPreference,
                requirements: request.requirements,
                priceBreakdown: request.breakdown,
                estimatedOneTimeTotal: request.oneTimeTotal,
                estimatedMonthlyTotal: request.monthlyTotal,
                quotationRequired: request.quotationRequired,
                read: false
            };
            const record = await AdminRecord.create({
                module: "pricing",
                title: `${request.service.name} request from ${request.name}`,
                status: "new",
                data,
                createdBy: null,
                updatedBy: null
            });
            return res.status(201).json({
                success: true,
                message: "Your request has been received. The JEXOLYT team will review your requirements and confirm a quotation.",
                requestId: record._id
            });
        } catch (error) {
            return next(error);
        }
    }

    async function saveCatalog(req, res, next) {
        try {
            const catalog = validatePricingCatalog(req.body?.catalog);
            if (!catalog) {
                return res.status(400).json({ success: false, message: "The catalog contains invalid service, package, or add-on data." });
            }
            await persistCatalog(req, catalog, `Published pricing for ${catalog.services.length} services.`);
            return res.json({ success: true, services: catalog.services, message: "The pricing catalog is live on the public website." });
        } catch (error) {
            return next(error);
        }
    }

    async function persistCatalog(req, catalog, summary) {
        const existing = await AdminRecord.findOne({
            module: "pricing",
            "data.type": "pricing-catalog",
            deletedAt: null
        });
        if (existing) {
            existing.title = "Public pricing catalog";
            existing.status = "published";
            existing.data = { type: "pricing-catalog", catalog };
            existing.updatedBy = req.user._id;
            await existing.save();
        } else {
            await AdminRecord.create({
                module: "pricing",
                title: "Public pricing catalog",
                status: "published",
                data: { type: "pricing-catalog", catalog },
                createdBy: req.user._id,
                updatedBy: req.user._id
            });
        }
        await AuditLog.create({
            actor: req.user._id,
            actorEmail: req.user.email,
            action: "pricing.catalog.updated",
            module: "pricing",
            targetId: null,
            summary
        });
    }

    async function uploadServiceIcon(req, res, next) {
        try {
            const { serviceId, mimeType, image } = req.body || {};
            const allowedTypes = new Set(["image/png", "image/jpeg", "image/webp"]);
            if (!isText(serviceId, 60) || !SERVICE_ID_PATTERN.test(serviceId) ||
                !allowedTypes.has(mimeType) || typeof image !== "string" ||
                image.length > 220_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(image)) {
                return res.status(400).json({ success: false, message: "Choose a PNG, JPEG, or WebP icon smaller than 160 KB." });
            }
            const buffer = Buffer.from(image, "base64");
            if (!buffer.length || buffer.length > 160 * 1024 || buffer.toString("base64") !== image) {
                return res.status(400).json({ success: false, message: "The service icon file is invalid or too large." });
            }
            const validSignature = mimeType === "image/png"
                ? buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
                : mimeType === "image/jpeg"
                    ? buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255
                    : buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
            if (!validSignature) return res.status(400).json({ success: false, message: "The image data does not match its file type." });

            const { FIREBASE_STORAGE_BUCKET } = env;
            if (!FIREBASE_STORAGE_BUCKET) {
                return res.status(503).json({ success: false, message: "Service icon storage is not configured on the server." });
            }
            const catalog = await getCatalog();
            const service = catalog.services.find(item => item.id === serviceId);
            if (!service) return res.status(404).json({ success: false, message: "Service not found." });

            const token = crypto.randomUUID();
            const storagePath = `service-icons/${serviceId}/${token}`;
            const file = getStorage(getFirebaseAdminApp()).bucket(FIREBASE_STORAGE_BUCKET).file(storagePath);
            await file.save(buffer, {
                resumable: false,
                metadata: {
                    contentType: mimeType,
                    cacheControl: "public, max-age=31536000",
                    metadata: { firebaseStorageDownloadTokens: token }
                }
            });
            const iconUrl = `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(FIREBASE_STORAGE_BUCKET)}/o/${encodeURIComponent(storagePath)}?alt=media&token=${encodeURIComponent(token)}`;
            service.iconUrl = iconUrl;
            await persistCatalog(req, catalog, `Uploaded a service icon for ${service.name}.`);
            return res.json({ success: true, iconUrl, services: catalog.services, message: "Service icon uploaded and published." });
        } catch (error) {
            return next(error);
        }
    }

    async function listRequests(req, res, next) {
        try {
            const canListWebsiteInquiries = canViewWebsiteInquiries(req.user) === true;
            const [records, contactRecords] = await Promise.all([
                AdminRecord.find({
                    module: "pricing",
                    "data.type": "pricing-request",
                    deletedAt: null
                }).sort({ createdAt: -1 }).limit(200).lean(),
                canListWebsiteInquiries
                    ? AdminRecord.find({
                        module: "website",
                        "data.type": "contact-submission",
                        deletedAt: null
                    }).sort({ createdAt: -1 }).limit(200).lean()
                    : Promise.resolve([])
            ]);
            return res.json({ success: true, requests: records.map(record => ({
                id: record._id,
                title: record.title,
                status: record.status,
                data: record.data,
                createdAt: record.createdAt,
                updatedAt: record.updatedAt
            })), contactInquiries: contactRecords.map(record => ({
                id: record._id,
                title: record.title,
                status: record.status,
                data: record.data,
                createdAt: record.createdAt,
                updatedAt: record.updatedAt
            })), contactInquiriesAvailable: canListWebsiteInquiries });
        } catch (error) {
            return next(error);
        }
    }

    async function updateRequest(req, res, next) {
        try {
            const { id } = req.params;
            const { status, oneTimeTotal, monthlyTotal, message } = req.body || {};
            if (!["in-review", "approved", "rejected", "quoted"].includes(status) ||
                (oneTimeTotal !== undefined && !validPrice(oneTimeTotal)) ||
                (monthlyTotal !== undefined && !validPrice(monthlyTotal)) ||
                (message !== undefined && !isText(message, 2000, true)) ||
                (status === "quoted" && (oneTimeTotal === undefined || monthlyTotal === undefined))) {
                return res.status(400).json({ success: false, message: "Provide an allowed request status and valid final quotation amounts." });
            }
            const record = await AdminRecord.findOne({
                _id: id,
                module: "pricing",
                "data.type": "pricing-request",
                deletedAt: null
            });
            if (!record) return res.status(404).json({ success: false, message: "Pricing request not found." });

            if (status === "quoted") {
                const { RESEND_API_KEY, RESEND_FROM_EMAIL } = env;
                if (!RESEND_API_KEY || !RESEND_FROM_EMAIL || typeof fetchImpl !== "function") {
                    return res.status(503).json({ success: false, message: "Quotation email is not configured on the server." });
                }
                const formatInr = amount => `₹${amount.toLocaleString("en-IN")}`;
                const response = await fetchImpl("https://api.resend.com/emails", {
                    method: "POST",
                    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
                    body: JSON.stringify({
                        from: RESEND_FROM_EMAIL,
                        to: [record.data.email],
                        reply_to: record.data.email,
                        subject: `Your JEXOLYT ${record.data.serviceName} quotation`,
                        text: [
                            `Hello ${record.data.name},`,
                            "",
                            `Thank you for your ${record.data.serviceName} project request.`,
                            `One-time quotation: ${formatInr(oneTimeTotal)}`,
                            `Monthly quotation: ${formatInr(monthlyTotal)}`,
                            message?.trim() || "",
                            "",
                            "Please reply to this email if you have any questions."
                        ].filter(Boolean).join("\n")
                    }),
                    signal: AbortSignal.timeout(10_000)
                });
                if (!response.ok) {
                    console.error("Pricing quotation email provider rejected the request:", response.status);
                    return res.status(502).json({ success: false, message: "The quotation email could not be sent. The request was not marked as quoted." });
                }
            }

            record.status = status;
            record.updatedBy = req.user._id;
            record.data = {
                ...record.data,
                ...(oneTimeTotal === undefined ? {} : { finalOneTimeTotal: oneTimeTotal }),
                ...(monthlyTotal === undefined ? {} : { finalMonthlyTotal: monthlyTotal }),
                ...(message === undefined ? {} : { quotationMessage: message.trim() })
            };
            await record.save();
            await AuditLog.create({
                actor: req.user._id,
                actorEmail: req.user.email,
                action: `pricing.request.${status}`,
                module: "pricing",
                targetId: record._id.toString(),
                summary: `Updated a pricing request to ${status}.`
            });
            return res.json({ success: true, message: status === "quoted" ? "The final quotation was emailed." : "Pricing request updated." });
        } catch (error) {
            return next(error);
        }
    }

    return { publicCatalog, adminCatalog, resolveService, submitRequest, saveCatalog, uploadServiceIcon, listRequests, updateRequest };
}

module.exports = {
    buildDefaultCatalog,
    getServiceDepartmentId,
    getServiceDepartmentName,
    validatePricingCatalog,
    validatePricingRequest,
    createPricingHandlers
};
