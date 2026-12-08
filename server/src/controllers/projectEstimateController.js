const EMAIL_PATTERN = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
const PHONE_PATTERN = /^\+[1-9]\d{9,14}$/;
const DEFAULT_SUPPORT_INBOX = "govindsh.dev@gmail.com";
const MAX_ESTIMATE_TOTAL = 10_000_000;
const {
    buildDefaultCatalog,
    getServiceDepartmentId,
    getServiceDepartmentName
} = require("./pricingController");

function validateProjectEstimate(body) {
    if (!body || typeof body !== "object" || Array.isArray(body)) return null;

    const { name, email, phone, services, oneTimeTotal, monthlyTotal } = body;
    if (
        typeof name !== "string" || !name.trim() || name.trim().length > 100 ||
        typeof email !== "string" || email.length > 254 || !EMAIL_PATTERN.test(email.trim()) ||
        typeof phone !== "string" || !PHONE_PATTERN.test(phone) ||
        !Array.isArray(services) || services.length < 1 || services.length > 20 ||
        services.some(service => typeof service !== "string" || !service.trim() || service.trim().length > 100) ||
        !Number.isSafeInteger(oneTimeTotal) || oneTimeTotal < 0 || oneTimeTotal > MAX_ESTIMATE_TOTAL ||
        !Number.isSafeInteger(monthlyTotal) || monthlyTotal < 0 || monthlyTotal > MAX_ESTIMATE_TOTAL
    ) {
        return null;
    }

    return {
        name: name.trim().replace(/[\r\n]+/g, " "),
        email: email.trim().toLowerCase(),
        phone,
        services: services.map(service => service.trim().replace(/[\r\n]+/g, " ")),
        oneTimeTotal,
        monthlyTotal
    };
}

function createProjectEstimateHandler({
    AdminRecord,
    fetchImpl = globalThis.fetch,
    env = process.env,
    getCatalog = async () => buildDefaultCatalog()
} = {}) {
    return async function sendProjectEstimate(req, res, next) {
        const submittedEstimate = validateProjectEstimate(req.body);
        if (!submittedEstimate) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid name, email, mobile number, selected services, and estimate."
            });
        }

        let catalog;
        try {
            catalog = await getCatalog();
        } catch (error) {
            console.error("Could not load catalog for project estimate:", error.name);
            return res.status(503).json({
                success: false,
                message: "Current service pricing is unavailable. Please try again later."
            });
        }
        const selected = submittedEstimate.services.map(name =>
            catalog.services.find(service => service.enabled && service.name === name)
        );
        if (selected.some(service => !service) || new Set(selected.map(service => service.id)).size !== selected.length) {
            return res.status(400).json({
                success: false,
                message: "Choose each available service once from the current JEXOLYT catalog."
            });
        }
        const estimate = {
            ...submittedEstimate,
            oneTimeTotal: selected.filter(service => service.billing !== "monthly").reduce((total, service) => total + service.price, 0),
            monthlyTotal: selected.filter(service => service.billing === "monthly").reduce((total, service) => total + service.price, 0)
        };
        if (typeof AdminRecord?.create !== "function") {
            return res.status(503).json({
                success: false,
                message: "The inquiry service is unavailable. Please try again later."
            });
        }

        const serviceItems = selected.map(service => ({
            id: service.id,
            name: service.name,
            departmentId: getServiceDepartmentId(service)
        }));
        const departmentIds = [...new Set(serviceItems.map(service => service.departmentId).filter(Boolean))];
        if (departmentIds.length !== new Set(serviceItems.map(service => service.departmentId)).size) {
            return res.status(503).json({
                success: false,
                message: "A selected service is missing its department assignment. Please try again later."
            });
        }
        const departmentNames = departmentIds.map(getServiceDepartmentName);
        let inquiry;
        try {
            inquiry = await AdminRecord.create({
                module: "pricing",
                title: `${estimate.services.slice(0, 2).join(", ")}${estimate.services.length > 2 ? " and more" : ""} estimate from ${estimate.name}`.slice(0, 160),
                status: "new",
                data: {
                    type: "pricing-request",
                    source: "project-estimate",
                    sourceLabel: "Project Planner",
                    name: estimate.name,
                    email: estimate.email,
                    phone: estimate.phone,
                    serviceIds: serviceItems.map(service => service.id),
                    serviceItems,
                    serviceName: estimate.services.join(", "),
                    departmentId: departmentIds.length === 1 ? departmentIds[0] : null,
                    departmentIds,
                    departmentNames,
                    packageId: "custom",
                    packageName: "Project estimate",
                    selectedFeatures: [],
                    additionalServices: [],
                    deliveryPreference: "standard",
                    requirements: "Project Planner request for selected services.",
                    estimatedOneTimeTotal: estimate.oneTimeTotal,
                    estimatedMonthlyTotal: estimate.monthlyTotal,
                    quotationRequired: false,
                    read: false
                },
                createdBy: null,
                updatedBy: null
            });
        } catch (error) {
            return next(error);
        }

        const { RESEND_API_KEY, RESEND_FROM_EMAIL } = env;
        if (!RESEND_API_KEY || !RESEND_FROM_EMAIL) {
            console.error("Project estimate inquiry was saved but the email notification is not configured.");
            return res.status(202).json({
                success: true,
                requestId: inquiry._id,
                message: "Your inquiry was received. Email notifications are currently unavailable."
            });
        }
        if (typeof fetchImpl !== "function") {
            console.error("Project estimate inquiry was saved but the email service is unavailable.");
            return res.status(202).json({
                success: true,
                requestId: inquiry._id,
                message: "Your inquiry was received. Email notifications are currently unavailable."
            });
        }

        const formatInr = amount => `₹${amount.toLocaleString("en-IN")}`;
        const lines = [
            "A client requested a JEXOLYT project estimate.",
            "",
            `Name: ${estimate.name}`,
            `Email: ${estimate.email}`,
            `Mobile: ${estimate.phone}`,
            "",
            "Selected services:",
            ...estimate.services.map(service => `- ${service}`),
            "",
            `Estimated one-time starting total: ${formatInr(estimate.oneTimeTotal)}`,
            `Recurring per month: ${formatInr(estimate.monthlyTotal)}`,
            "",
            "This is an initial estimate. Confirm final scope and pricing with the client."
        ];

        try {
            const response = await fetchImpl("https://api.resend.com/emails", {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${RESEND_API_KEY}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    from: RESEND_FROM_EMAIL,
                    to: [env.SUPPORT_INBOX_EMAIL || DEFAULT_SUPPORT_INBOX],
                    reply_to: estimate.email,
                    subject: "New JEXOLYT project estimate request",
                    text: lines.join("\n")
                }),
                signal: AbortSignal.timeout(10_000)
            });

            if (!response.ok) {
                console.error("Project estimate email provider rejected the request:", response.status);
                return res.status(202).json({
                    success: true,
                    requestId: inquiry._id,
                    message: "Your inquiry was received. Email notification could not be sent."
                });
            }

            return res.status(202).json({
                success: true,
                requestId: inquiry._id,
                message: "Your inquiry was received and forwarded to JEXOLYT."
            });
        } catch (error) {
            console.error("Project estimate email delivery failed:", error.name);
            return res.status(202).json({
                success: true,
                requestId: inquiry._id,
                message: "Your inquiry was received. Email notification could not be sent."
            });
        }
    };
}

module.exports = { createProjectEstimateHandler, validateProjectEstimate };
