const {
    buildDefaultCatalog,
    getServiceDepartmentId,
    getServiceDepartmentName
} = require("./pricingController");
const { validateReplyMessage } = require("./inquiryReplyController");

const LEGACY_STAFF_DEPARTMENTS = {
    technology: "technology",
    "web and technology": "technology",
    "website maintenance": "technology",
    digital: "digital",
    "digital marketing": "digital",
    "marketing and growth": "digital",
    creativity: "creativity",
    creative: "creativity",
    advance: "advanced",
    "video editing and design": "creativity",
    "design and creative": "creativity",
    advanced: "advanced",
    operations: "advanced",
    "business support": "advanced"
};

function normalizeStaffDepartment(value) {
    if (typeof value !== "string") return null;
    const key = value.trim().toLowerCase().replace(/&/g, "and").replace(/\s+/g, " ")
        .replace(/\s+department$/, "");
    return LEGACY_STAFF_DEPARTMENTS[key] || null;
}

function recordDepartmentIds(data, catalog) {
    const stored = Array.isArray(data.departmentIds)
        ? data.departmentIds.filter(item => ["technology", "digital", "creativity", "advanced"].includes(item))
        : [];
    if (stored.length) return [...new Set(stored)];
    if (["technology", "digital", "creativity", "advanced"].includes(data.departmentId)) {
        return [data.departmentId];
    }

    const serviceById = new Map(catalog.services.map(service => [service.id, service]));
    const serviceIds = [
        ...(Array.isArray(data.serviceIds) ? data.serviceIds : []),
        ...(data.serviceId ? [data.serviceId] : []),
        ...(Array.isArray(data.serviceItems) ? data.serviceItems.map(service => service.id) : [])
    ];
    const serviceNames = [
        ...(Array.isArray(data.serviceItems) ? data.serviceItems.map(service => service.name) : []),
        ...(data.serviceName ? [data.serviceName] : []),
        ...(data.service ? [data.service] : [])
    ];
    const departments = serviceIds
        .map(id => serviceById.get(id))
        .filter(Boolean)
        .map(getServiceDepartmentId);
    for (const name of serviceNames) {
        const service = catalog.services.find(item => item.name.toLowerCase() === String(name).toLowerCase());
        if (service) departments.push(getServiceDepartmentId(service));
    }
    return [...new Set(departments.filter(Boolean))];
}

function staffInquiryData(data, departmentId) {
    const serviceItems = Array.isArray(data.serviceItems)
        ? data.serviceItems.filter(item => item.departmentId === departmentId)
        : [];
    const serviceName = serviceItems.length
        ? serviceItems.map(item => item.name).join(", ")
        : data.serviceName || data.service || "";
    return {
        type: data.type,
        source: data.source || "website-contact",
        sourceLabel: data.sourceLabel || (data.type === "contact-submission" ? "Website contact form" : "Service pricing"),
        name: data.name || "",
        email: data.email || "",
        phone: data.phone || "",
        serviceName,
        departmentId,
        departmentName: getServiceDepartmentName(departmentId),
        packageName: data.packageName || "",
        requirements: data.requirements || data.message || "",
        createdAt: data.createdAt,
        read: data.read === true,
        replies: Array.isArray(data.replies) ? data.replies.map(reply => ({
            senderName: reply.senderName || "JEXOLYT staff",
            senderRole: reply.senderRole || "staff",
            message: reply.message || "",
            sentAt: reply.sentAt || null
        })) : []
    };
}

async function getActiveStaffContext(req, res, next, { verifyIdToken, getFirestore }) {
    const authorization = req.headers?.authorization || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
    if (!token) {
        res.status(401).json({ success: false, message: "Sign in to view department inquiries." });
        return null;
    }

    let claims;
    try {
        claims = await verifyIdToken(token, true);
    } catch (error) {
        if (/^auth\/(argument-error|id-token-expired|id-token-revoked|invalid-id-token|user-disabled)$/.test(error?.code || "")) {
            res.status(401).json({ success: false, message: "Your staff session is invalid or expired." });
            return null;
        }
        return next(error);
    }
    const email = typeof claims?.email === "string" ? claims.email.trim().toLowerCase() : "";
    if (!email) {
        res.status(403).json({ success: false, message: "An active staff email is required." });
        return null;
    }

    try {
        const profileSnapshot = await getFirestore().collection("team").doc(email).get();
        if (!profileSnapshot.exists || profileSnapshot.data()?.active === false) {
            res.status(403).json({ success: false, message: "Only active JEXOLYT staff can view inquiries." });
            return null;
        }
        const profile = profileSnapshot.data();
        const departmentId = normalizeStaffDepartment(profile?.department);
        if (!departmentId) {
            res.status(403).json({
                success: false,
                message: "Your staff profile needs a supported department before inquiries can be shown."
            });
            return null;
        }
        return { email, profile, departmentId };
    } catch (error) {
        return next(error);
    }
}

function createStaffInquiryHandler({
    AdminRecord,
    verifyIdToken,
    getFirestore,
    getCatalog = async () => buildDefaultCatalog()
}) {
    return async function listStaffInquiries(req, res, next) {
        const staff = await getActiveStaffContext(req, res, next, { verifyIdToken, getFirestore });
        if (!staff) return;

        try {
            const { departmentId } = staff;
            const catalog = await getCatalog();
            const departmentServices = catalog.services.filter(service =>
                getServiceDepartmentId(service) === departmentId
            );
            const serviceIds = departmentServices.map(service => service.id);
            const serviceNames = departmentServices.map(service => service.name);
            const [pricingRecords, contactRecords] = await Promise.all([
                AdminRecord.find({
                    module: "pricing",
                    "data.type": "pricing-request",
                    deletedAt: null,
                    $or: [
                        { "data.departmentIds": departmentId },
                        { "data.departmentId": departmentId },
                        { "data.serviceId": { $in: serviceIds } },
                        { "data.serviceIds": { $in: serviceIds } },
                        { "data.serviceItems.departmentId": departmentId },
                        { "data.serviceItems.id": { $in: serviceIds } }
                    ]
                }).sort({ createdAt: -1 }).limit(200).lean(),
                AdminRecord.find({
                    module: "website",
                    "data.type": "contact-submission",
                    deletedAt: null,
                    $or: [
                        { "data.departmentIds": departmentId },
                        { "data.departmentId": departmentId },
                        { "data.serviceId": { $in: serviceIds } },
                        { "data.service": { $in: serviceNames } }
                    ]
                }).sort({ createdAt: -1 }).limit(200).lean()
            ]);
            const inquiries = [...pricingRecords, ...contactRecords]
                .filter(record => recordDepartmentIds(record.data || {}, catalog).includes(departmentId))
                .map(record => {
                    const data = staffInquiryData(record.data || {}, departmentId);
                    return {
                        id: String(record._id),
                        title: record.module === "pricing" && data.serviceName
                            ? `${data.serviceName} inquiry from ${data.name}`.slice(0, 160)
                            : record.title,
                        status: record.status,
                        createdAt: record.createdAt,
                        data
                    };
                });
            return res.json({
                success: true,
                departmentId,
                department: getServiceDepartmentName(departmentId),
                inquiries
            });
        } catch (error) {
            return next(error);
        }
    };
}

function createStaffInquiryReplyHandler({
    AdminRecord,
    verifyIdToken,
    getFirestore,
    getCatalog = async () => buildDefaultCatalog(),
    sendReply
}) {
    return async function replyToStaffInquiry(req, res, next) {
        const staff = await getActiveStaffContext(req, res, next, { verifyIdToken, getFirestore });
        if (!staff) return;
        const { id } = req.params;
        if (!/^[a-f\d]{24}$/i.test(id)) {
            return res.status(404).json({ success: false, message: "Inquiry not found in your department." });
        }
        const message = validateReplyMessage(req.body);
        if (!message) {
            return res.status(400).json({ success: false, message: "Enter a reply of up to 5,000 characters." });
        }

        try {
            const record = await AdminRecord.findOne({
                _id: id,
                deletedAt: null,
                $or: [
                    { module: "pricing", "data.type": "pricing-request" },
                    { module: "website", "data.type": "contact-submission" }
                ]
            });
            if (!record) {
                return res.status(404).json({ success: false, message: "Inquiry not found in your department." });
            }
            const catalog = await getCatalog();
            if (!recordDepartmentIds(record.data || {}, catalog).includes(staff.departmentId)) {
                return res.status(404).json({ success: false, message: "Inquiry not found in your department." });
            }
            const { reply, whatsappNumber, whatsappUrl } = await sendReply(record, message, {
                name: staff.profile.name,
                email: staff.email,
                role: staff.profile.accessRole || "employee"
            });
            return res.status(201).json({
                success: true,
                message: "Your reply was emailed to the client and saved.",
                reply,
                whatsappNumber,
                whatsappUrl
            });
        } catch (error) {
            if (error.statusCode) {
                return res.status(error.statusCode).json({ success: false, message: error.message });
            }
            return next(error);
        }
    };
}

module.exports = {
    createStaffInquiryReplyHandler,
    createStaffInquiryHandler,
    normalizeStaffDepartment,
    recordDepartmentIds
};
