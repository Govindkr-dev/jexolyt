const test = require("node:test");
const assert = require("node:assert/strict");
const { createProjectEstimateHandler, validateProjectEstimate } = require("../src/controllers/projectEstimateController");

const validEstimate = {
    name: "Client Name",
    email: "client@example.com",
    phone: "+919876543210",
    services: ["Website Development", "UI/UX Design"],
    oneTimeTotal: 19598,
    monthlyTotal: 0
};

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

function createStore() {
    const records = [];
    return {
        records,
        AdminRecord: {
            create: async input => {
                records.push(input);
                return { _id: "estimate-request-id" };
            }
        }
    };
}

test("project estimate validation requires client details and selected services", () => {
    assert.deepEqual(validateProjectEstimate(validEstimate), validEstimate);
    assert.equal(validateProjectEstimate({ ...validEstimate, phone: "98765" }), null);
    assert.equal(validateProjectEstimate({ ...validEstimate, services: [] }), null);
    assert.equal(validateProjectEstimate({ ...validEstimate, oneTimeTotal: -1 }), null);
});

test("project estimate emails service and contact details to the support inbox", async () => {
    let emailRequest;
    const store = createStore();
    const handler = createProjectEstimateHandler({
        AdminRecord: store.AdminRecord,
        env: {
            RESEND_API_KEY: "test-key",
            RESEND_FROM_EMAIL: "JEXOLYT <estimates@example.com>",
            SUPPORT_INBOX_EMAIL: "support@example.com"
        },
        fetchImpl: async (url, options) => {
            emailRequest = { url, options };
            return { ok: true, status: 200 };
        }
    });
    const response = createResponse();

    await handler({ body: validEstimate }, response);

    assert.equal(response.statusCode, 202);
    assert.equal(emailRequest.url, "https://api.resend.com/emails");
    const email = JSON.parse(emailRequest.options.body);
    assert.deepEqual(email.to, ["support@example.com"]);
    assert.equal(email.reply_to, validEstimate.email);
    assert.match(email.text, /Name: Client Name/);
    assert.match(email.text, /Mobile: \+919876543210/);
    assert.match(email.text, /Website Development/);
    assert.match(email.text, /₹19,598/);
    assert.equal(store.records[0].module, "pricing");
    assert.equal(store.records[0].data.source, "project-estimate");
    assert.deepEqual(store.records[0].data.departmentIds, ["technology", "creativity"]);
});

test("project estimate uses server catalog prices instead of submitted totals", async () => {
    let emailText;
    const store = createStore();
    const handler = createProjectEstimateHandler({
        AdminRecord: store.AdminRecord,
        env: {
            RESEND_API_KEY: "test-key",
            RESEND_FROM_EMAIL: "JEXOLYT <estimates@example.com>"
        },
        fetchImpl: async (url, options) => {
            emailText = JSON.parse(options.body).text;
            return { ok: true, status: 200 };
        }
    });
    const response = createResponse();

    await handler({ body: { ...validEstimate, oneTimeTotal: 1, monthlyTotal: 10_000_000 } }, response);

    assert.equal(response.statusCode, 202);
    assert.match(emailText, /Estimated one-time starting total: ₹19,598/);
    assert.match(emailText, /Recurring per month: ₹0/);
});

test("project estimate rejects services outside the enabled catalog", async () => {
    const handler = createProjectEstimateHandler({
        AdminRecord: createStore().AdminRecord,
        getCatalog: async () => ({ services: [] })
    });
    const response = createResponse();

    await handler({ body: validEstimate }, response);

    assert.equal(response.statusCode, 400);
    assert.match(response.body.message, /current JEXOLYT catalog/i);
});

test("project estimate is stored when email notifications are not configured", async () => {
    const store = createStore();
    const handler = createProjectEstimateHandler({ AdminRecord: store.AdminRecord, env: {} });
    const response = createResponse();
    const originalError = console.error;
    console.error = () => {};
    try {
        await handler({ body: validEstimate }, response);
    } finally {
        console.error = originalError;
    }

    assert.equal(response.statusCode, 202);
    assert.equal(response.body.success, true);
    assert.equal(store.records.length, 1);
    assert.match(response.body.message, /email notifications are currently unavailable/i);
});

test("project estimate remains available in the inquiry queue if email delivery fails", async () => {
    const originalError = console.error;
    console.error = () => {};
    try {
        const store = createStore();
        const handler = createProjectEstimateHandler({
            AdminRecord: store.AdminRecord,
            env: {
                RESEND_API_KEY: "test-key",
                RESEND_FROM_EMAIL: "JEXOLYT <estimates@example.com>"
            },
            fetchImpl: async () => ({ ok: false, status: 422 })
        });
        const response = createResponse();

        await handler({ body: validEstimate }, response);

        assert.equal(response.statusCode, 202);
        assert.equal(response.body.success, true);
        assert.equal(store.records.length, 1);
        assert.match(response.body.message, /email notification could not be sent/i);
    } finally {
        console.error = originalError;
    }
});
