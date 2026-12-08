const crypto = require("crypto");

const EMAIL_PATTERN = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
const WHATSAPP_NUMBER = "917323048982";

function validationError(statusCode, message) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function validateReplyMessage(body) {
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).some(key => key !== "message") ||
        typeof body.message !== "string" ||
        !body.message.trim() ||
        body.message.length > 5000) return null;
    return body.message.trim().replace(/\r\n?/g, "\n");
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function formatWhatsAppNumber(number = WHATSAPP_NUMBER) {
    return `+91 ${number.slice(2, 7)} ${number.slice(7)}`;
}

function buildWhatsAppUrl(serviceName = "your JEXOLYT inquiry") {
    const message = `Hi, I would like to continue chatting about ${serviceName}.`;
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

function createInquiryReplyService({ AdminRecord, fetchImpl = globalThis.fetch, env = process.env }) {
    async function sendReply(record, message, sender) {
        const email = typeof record.data.email === "string" ? record.data.email.trim().toLowerCase() : "";
        if (!EMAIL_PATTERN.test(email)) {
            throw validationError(422, "This inquiry does not have a valid client email address.");
        }
        const { RESEND_API_KEY, RESEND_FROM_EMAIL } = env;
        if (!RESEND_API_KEY || !RESEND_FROM_EMAIL || typeof fetchImpl !== "function") {
            throw validationError(503, "Email replies are unavailable. Configure the server email service.");
        }

        const serviceName = String(record.data.serviceName || record.data.service || "JEXOLYT").replace(/[\r\n]+/g, " ").slice(0, 120);
        const whatsappUrl = buildWhatsAppUrl(serviceName);
        const whatsappNumber = formatWhatsAppNumber();
        const recipientName = String(record.data.name || "there").replace(/[\r\n]+/g, " ").slice(0, 100);
        const htmlMessage = escapeHtml(message).replace(/\n/g, "<br>");
        const text = [
            `Hello ${recipientName},`,
            "",
            `Here is a reply to your ${serviceName} inquiry from JEXOLYT:`,
            "",
            message,
            "",
            "Need more chat? Go to WhatsApp for more chat:",
            whatsappUrl,
            `WhatsApp: ${whatsappNumber}`
        ].join("\n");
        let response;
        try {
            response = await fetchImpl("https://api.resend.com/emails", {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${RESEND_API_KEY}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    from: RESEND_FROM_EMAIL,
                    to: [email],
                    reply_to: env.SUPPORT_INBOX_EMAIL || RESEND_FROM_EMAIL,
                    subject: `Re: Your JEXOLYT inquiry about ${serviceName}`.slice(0, 180),
                    text,
                    html: `<p>Hello ${escapeHtml(recipientName)},</p><p>Here is a reply to your <strong>${escapeHtml(serviceName)}</strong> inquiry from JEXOLYT:</p><p>${htmlMessage}</p><p>Need more chat? <a href="${whatsappUrl}">Go to WhatsApp for more chat</a></p><p>WhatsApp: <a href="${whatsappUrl}">${whatsappNumber}</a></p>`
                }),
                signal: AbortSignal.timeout(10_000)
            });
        } catch (error) {
            console.error("Inquiry reply email delivery failed:", error.name);
            throw validationError(502, "The reply could not be emailed. Check the email service and try again.");
        }
        if (!response.ok) {
            console.error("Inquiry reply email provider rejected the request:", response.status);
            throw validationError(502, "The reply could not be emailed. Check the email service and try again.");
        }

        const reply = {
            id: crypto.randomUUID(),
            senderName: String(sender.name || sender.email || "JEXOLYT staff").replace(/[\r\n]+/g, " ").slice(0, 100),
            senderRole: String(sender.role || "staff").replace(/[\r\n]+/g, " ").slice(0, 40),
            message,
            channel: "email",
            sentAt: new Date()
        };
        const update = await AdminRecord.updateOne({
            _id: record._id,
            module: record.module,
            "data.type": record.data.type,
            deletedAt: null
        }, {
            $push: { "data.replies": reply },
            ...(sender.userId ? { $set: { updatedBy: sender.userId } } : {})
        });
        if (update.matchedCount !== 1) {
            throw validationError(409, "The inquiry changed before the reply could be saved. Refresh and try again.");
        }
        return { reply, whatsappNumber, whatsappUrl };
    }

    return { sendReply };
}

function createAdminInquiryReplyHandler({ AdminRecord, sendReply }) {
    return async function replyToAdminInquiry(req, res, next) {
        const { module, id } = req.params;
        const type = module === "pricing" ? "pricing-request"
            : module === "website" ? "contact-submission" : null;
        if (!type) return res.status(404).json({ success: false, message: "Inquiry not found." });
        if (!/^[a-f\d]{24}$/i.test(id)) {
            return res.status(404).json({ success: false, message: "Inquiry not found." });
        }
        const message = validateReplyMessage(req.body);
        if (!message) {
            return res.status(400).json({ success: false, message: "Enter a reply of up to 5,000 characters." });
        }

        try {
            const record = await AdminRecord.findOne({
                _id: id,
                module,
                "data.type": type,
                deletedAt: null
            });
            if (!record) return res.status(404).json({ success: false, message: "Inquiry not found." });
            const { reply, whatsappNumber, whatsappUrl } = await sendReply(record, message, {
                name: req.user.fullName,
                email: req.user.email,
                role: req.user.role,
                userId: req.user._id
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
    buildWhatsAppUrl,
    createAdminInquiryReplyHandler,
    createInquiryReplyService,
    formatWhatsAppNumber,
    validateReplyMessage
};
