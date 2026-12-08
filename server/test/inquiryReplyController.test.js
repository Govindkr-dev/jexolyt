const test = require("node:test");
const assert = require("node:assert/strict");
const {
    buildWhatsAppUrl,
    createAdminInquiryReplyHandler,
    createInquiryReplyService,
    formatWhatsAppNumber,
    validateReplyMessage
} = require("../src/controllers/inquiryReplyController");

function createResponse() {
    return {
        statusCode: null,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        }
    };
}

test("reply validation accepts only non-empty messages up to the limit", () => {
    assert.equal(validateReplyMessage({ message: "  Hello\r\nthere  " }), "Hello\nthere");
    assert.equal(validateReplyMessage({ message: " " }), null);
    assert.equal(validateReplyMessage({ message: "Hello", senderEmail: "attacker@example.com" }), null);
    assert.equal(validateReplyMessage({ message: "x".repeat(5001) }), null);
});

test("replies email and persist a WhatsApp handoff for the client", async () => {
    let emailRequest;
    let updateQuery;
    let updatePayload;
    const service = createInquiryReplyService({
        AdminRecord: {
            updateOne: async (query, update) => {
                updateQuery = query;
                updatePayload = update;
                return { matchedCount: 1 };
            }
        },
        env: {
            RESEND_API_KEY: "test-key",
            RESEND_FROM_EMAIL: "JEXOLYT <hello@example.com>",
            SUPPORT_INBOX_EMAIL: "support@example.com"
        },
        fetchImpl: async (url, options) => {
            emailRequest = { url, options };
            return { ok: true, status: 200 };
        }
    });
    const record = {
        _id: "507f1f77bcf86cd799439011",
        module: "pricing",
        data: {
            type: "pricing-request",
            email: "client@example.com",
            name: "Client Name",
            serviceName: "Website Development"
        }
    };

    const result = await service.sendReply(record, "Thanks for your inquiry.", {
        name: "Staff Member",
        role: "department_head",
        userId: "507f1f77bcf86cd799439012"
    });

    const email = JSON.parse(emailRequest.options.body);
    assert.equal(emailRequest.url, "https://api.resend.com/emails");
    assert.deepEqual(email.to, ["client@example.com"]);
    assert.equal(email.reply_to, "support@example.com");
    assert.match(email.text, /Thanks for your inquiry/);
    assert.match(email.text, /Go to WhatsApp for more chat/);
    assert.match(email.html, /fa-whatsapp|WhatsApp/);
    assert.equal(result.whatsappNumber, "+91 73230 48982");
    assert.equal(result.whatsappUrl, buildWhatsAppUrl("Website Development"));
    assert.equal(formatWhatsAppNumber(), "+91 73230 48982");
    assert.equal(updateQuery._id, record._id);
    assert.equal(updatePayload.$push["data.replies"].senderName, "Staff Member");
    assert.equal(updatePayload.$push["data.replies"].message, "Thanks for your inquiry.");
    assert.equal(updatePayload.$set.updatedBy, "507f1f77bcf86cd799439012");
});

test("failed reply delivery is explicit and does not store a sent reply", async () => {
    let stored = false;
    const service = createInquiryReplyService({
        AdminRecord: {
            updateOne: async () => {
                stored = true;
                return { matchedCount: 1 };
            }
        },
        env: { RESEND_API_KEY: "test-key", RESEND_FROM_EMAIL: "JEXOLYT <hello@example.com>" },
        fetchImpl: async () => ({ ok: false, status: 503 })
    });
    const originalError = console.error;
    console.error = () => {};
    try {
        await assert.rejects(
            service.sendReply({ _id: "507f1f77bcf86cd799439011", module: "pricing", data: { email: "client@example.com" } }, "Reply", {}),
            error => error.statusCode === 502
        );
    } finally {
        console.error = originalError;
    }
    assert.equal(stored, false);
});

test("admin reply handler looks up only the requested inquiry type", async () => {
    let query;
    const handler = createAdminInquiryReplyHandler({
        AdminRecord: {
            findOne: async value => {
                query = value;
                return { _id: value._id, module: value.module, data: { email: "client@example.com" } };
            }
        },
        sendReply: async () => ({
            reply: { id: "reply-id" },
            whatsappNumber: "+91 73230 48982",
            whatsappUrl: "https://wa.me/917323048982"
        })
    });
    const response = createResponse();

    await handler({
        params: { module: "website", id: "507f1f77bcf86cd799439011" },
        body: { message: "We can help with that." },
        user: { fullName: "Admin", email: "admin@example.com", role: "super_admin", _id: "admin-id" }
    }, response, error => { throw error; });

    assert.equal(query.module, "website");
    assert.equal(query["data.type"], "contact-submission");
    assert.equal(response.statusCode, 201);
    assert.equal(response.body.success, true);
});
