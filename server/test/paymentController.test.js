const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const { createPaymentHandlers } = require("../src/controllers/paymentController");

const client = { uid: "client-123", email: "client@example.com", name: "Client Name" };
const order = {
    _id: "mongo-order-id",
    orderId: "JXL-2026-0123456789ABCDEF0123",
    clientUid: client.uid,
    clientName: client.name,
    clientEmail: client.email,
    clientPhone: "+919876543210",
    status: "quote-accepted",
    paymentStatus: "unpaid",
    quotation: {
        version: 1,
        oneTimeTotal: 15999,
        monthlyTotal: 0,
        acceptedAt: new Date("2026-11-06T00:00:00Z")
    }
};

function createResponse() {
    return {
        statusCode: null,
        headers: {},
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

function createRequest({ clientContext = client, body = {}, params = {}, headers = {} } = {}) {
    return {
        client: clientContext,
        body,
        params,
        get(name) {
            return headers[name.toLowerCase()];
        }
    };
}

function createPaymentModel(initialPayment = null) {
    const records = initialPayment ? [initialPayment] : [];
    return {
        records,
        async findOne(filter) {
            return records.find(record =>
                (!filter.orderId || record.orderId === filter.orderId) &&
                (!filter.quoteVersion || record.quoteVersion === filter.quoteVersion) &&
                (!filter.razorpayOrderId || record.razorpayOrderId === filter.razorpayOrderId) &&
                (!filter.razorpayPaymentId || record.razorpayPaymentId === filter.razorpayPaymentId) &&
                (!filter.clientUid || record.clientUid === filter.clientUid)
            ) || null;
        },
        async create(record) {
            const created = {
                ...record,
                _id: `payment-${records.length + 1}`,
                createdAt: new Date(),
                async save() { return this; }
            };
            records.push(created);
            return created;
        }
    };
}

test("payment order requires server configuration and an accepted client quote", async () => {
    const handlers = createPaymentHandlers({
        ServiceOrder: { findOne: () => ({ lean: async () => order }) },
        ServicePayment: createPaymentModel(),
        env: {},
        fetchImpl: async () => assert.fail("provider must not be called without configured credentials")
    });
    const response = createResponse();

    await handlers.createPaymentOrder(createRequest({ params: { orderId: order.orderId } }), response, error => { throw error; });

    assert.equal(response.statusCode, 503);
});

test("payment order amount comes from the accepted server quote, never request input", async () => {
    let providerRequest;
    let providerCallCount = 0;
    let paymentStatusUpdate;
    const ServicePayment = createPaymentModel();
    const handlers = createPaymentHandlers({
        ServiceOrder: {
            findOne: filter => ({
                lean: async () => {
                    assert.equal(filter.clientUid, client.uid);
                    assert.equal(filter.orderId, order.orderId);
                    return order;
                }
            }),
            updateOne: async (_filter, update) => { paymentStatusUpdate = update.$set.paymentStatus; }
        },
        ServicePayment,
        env: { RAZORPAY_KEY_ID: "rzp_test_id", RAZORPAY_KEY_SECRET: "server-secret" },
        fetchImpl: async (url, options) => {
            providerCallCount += 1;
            providerRequest = { url, options };
            return {
                ok: true,
                json: async () => ({
                    id: "order_provider_123",
                    amount: 1_599_900,
                    currency: "INR",
                    status: "created"
                })
            };
        }
    });
    const response = createResponse();

    await handlers.createPaymentOrder(createRequest({
        params: { orderId: order.orderId },
        body: { amount: 1 }
    }), response, error => { throw error; });

    assert.equal(response.statusCode, 201);
    assert.equal(response.body.payment.amountPaise, 1_599_900);
    assert.equal(response.body.payment.razorpayOrderId, "order_provider_123");
    assert.equal(response.body.keyId, "rzp_test_id");
    assert.equal(paymentStatusUpdate, "pending");
    assert.equal(providerRequest.url, "https://api.razorpay.com/v1/orders");
    const sentBody = JSON.parse(providerRequest.options.body);
    assert.equal(sentBody.amount, 1_599_900);
    assert.equal(sentBody.currency, "INR");
    assert.equal(providerRequest.options.headers.Authorization.startsWith("Basic "), true);

    const retry = createResponse();
    await handlers.createPaymentOrder(createRequest({ params: { orderId: order.orderId } }), retry, error => { throw error; });
    assert.equal(retry.statusCode, null);
    assert.equal(retry.body.payment.razorpayOrderId, "order_provider_123");
    assert.equal(providerCallCount, 1);
});

test("recurring quotes cannot be charged as one-time payments", async () => {
    const handlers = createPaymentHandlers({
        ServiceOrder: {
            findOne: () => ({ lean: async () => ({ ...order, quotation: { ...order.quotation, monthlyTotal: 4999 } }) })
        },
        ServicePayment: createPaymentModel(),
        env: { RAZORPAY_KEY_ID: "rzp_test_id", RAZORPAY_KEY_SECRET: "secret" },
        fetchImpl: async () => assert.fail("monthly quotes must not create one-time checkout orders")
    });
    const response = createResponse();

    await handlers.createPaymentOrder(createRequest({ params: { orderId: order.orderId } }), response, error => { throw error; });

    assert.equal(response.statusCode, 409);
});

test("checkout signature verification leaves payment pending capture confirmation", async () => {
    const payment = {
        _id: "payment-1",
        orderId: order.orderId,
        clientUid: client.uid,
        quoteVersion: 1,
        razorpayOrderId: "order_provider_123",
        razorpayPaymentId: null,
        amountPaise: 1_599_900,
        currency: "INR",
        status: "created",
        async save() { return this; }
    };
    const secret = "payment-server-secret";
    const paymentId = "pay_provider_123";
    const signature = crypto.createHmac("sha256", secret)
        .update(`${payment.razorpayOrderId}|${paymentId}`)
        .digest("hex");
    let orderUpdateCalled = false;
    const handlers = createPaymentHandlers({
        ServiceOrder: { updateOne: async () => { orderUpdateCalled = true; } },
        ServicePayment: { findOne: async () => payment },
        env: { RAZORPAY_KEY_SECRET: secret }
    });
    const response = createResponse();

    await handlers.verifyCheckoutSignature(createRequest({
        params: { orderId: order.orderId },
        body: {
            razorpayOrderId: payment.razorpayOrderId,
            razorpayPaymentId: paymentId,
            razorpaySignature: signature
        }
    }), response, error => { throw error; });

    assert.equal(response.body.success, true);
    assert.equal(response.body.payment.status, "authorized");
    assert.match(response.body.message, /only after Razorpay confirms capture/i);
    assert.equal(orderUpdateCalled, false);
});

test("webhook verifies raw-body signature, confirms exact amount and handles duplicate event IDs once", async () => {
    const secret = "webhook-secret";
    const rawBody = Buffer.from(JSON.stringify({
        event: "payment.captured",
        payload: {
            payment: {
                entity: {
                    id: "pay_provider_123",
                    order_id: "order_provider_123",
                    amount: 1_599_900,
                    currency: "INR",
                    status: "captured"
                }
            }
        }
    }));
    const signature = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
    const payment = {
        orderId: order.orderId,
        clientUid: client.uid,
        quoteVersion: 1,
        razorpayOrderId: "order_provider_123",
        razorpayPaymentId: null,
        amountPaise: 1_599_900,
        currency: "INR",
        status: "created",
        async save() { return this; }
    };
    const events = new Map();
    let paymentLookups = 0;
    let orderPaymentStatus = null;
    const PaymentWebhookEvent = {
        async create(data) {
            if (events.has(data.providerEventId)) throw Object.assign(new Error("duplicate"), { code: 11000 });
            const event = {
                ...data,
                async save() { events.set(this.providerEventId, this); return this; }
            };
            events.set(data.providerEventId, event);
            return event;
        },
        async findOne({ providerEventId }) {
            return events.get(providerEventId) || null;
        },
        async findOneAndUpdate() {
            return null;
        }
    };
    const handlers = createPaymentHandlers({
        ServiceOrder: {
            updateOne: async (_filter, update) => { orderPaymentStatus = update.$set.paymentStatus; }
        },
        ServicePayment: {
            findOne: async () => {
                paymentLookups += 1;
                return payment;
            }
        },
        PaymentWebhookEvent,
        env: { RAZORPAY_WEBHOOK_SECRET: secret },
        now: () => new Date("2026-11-06T00:00:00Z")
    });
    const request = () => createRequest({
        body: rawBody,
        headers: {
            "x-razorpay-signature": signature,
            "x-razorpay-event-id": "evt_capture_1"
        }
    });
    const first = createResponse();
    await handlers.handleWebhook(request(), first, error => { throw error; });

    assert.equal(first.statusCode, 200);
    assert.equal(payment.status, "captured");
    assert.equal(orderPaymentStatus, "paid");
    assert.equal(events.get("evt_capture_1").status, "processed");

    const duplicate = createResponse();
    await handlers.handleWebhook(request(), duplicate, error => { throw error; });

    assert.equal(duplicate.body.duplicate, true);
    assert.equal(paymentLookups, 1);
});

test("webhook rejects invalid signatures and mismatched captured amounts", async () => {
    const secret = "webhook-secret";
    let lookupCalled = false;
    const handlers = createPaymentHandlers({
        ServiceOrder: { updateOne: async () => {} },
        ServicePayment: { findOne: async () => { lookupCalled = true; return null; } },
        PaymentWebhookEvent: { create: async () => { throw new Error("should not save unverified event"); } },
        env: { RAZORPAY_WEBHOOK_SECRET: secret }
    });
    const rawBody = Buffer.from("{}");
    const invalid = createResponse();
    await handlers.handleWebhook(createRequest({
        body: rawBody,
        headers: {
            "x-razorpay-signature": "0".repeat(64),
            "x-razorpay-event-id": "evt_invalid"
        }
    }), invalid, error => { throw error; });
    assert.equal(invalid.statusCode, 400);
    assert.equal(lookupCalled, false);

    const mismatchBody = Buffer.from(JSON.stringify({
        event: "payment.captured",
        payload: { payment: { entity: {
            id: "pay_wrong_amount",
            order_id: "order_provider_123",
            amount: 1,
            currency: "INR",
            status: "captured"
        } } }
    }));
    const mismatchSignature = crypto.createHmac("sha256", secret).update(mismatchBody).digest("hex");
    const storedEvents = new Map();
    const mismatchPayment = {
        orderId: order.orderId,
        clientUid: client.uid,
        quoteVersion: 1,
        razorpayOrderId: "order_provider_123",
        amountPaise: 1_599_900,
        currency: "INR",
        status: "created",
        async save() { return this; }
    };
    const mismatchHandlers = createPaymentHandlers({
        ServiceOrder: { updateOne: async () => assert.fail("mismatched payment must not update the order") },
        ServicePayment: { findOne: async () => mismatchPayment },
        PaymentWebhookEvent: {
            async create(data) {
                const event = { ...data, async save() { storedEvents.set(this.providerEventId, this); } };
                storedEvents.set(data.providerEventId, event);
                return event;
            },
            async findOne() { return null; },
            async findOneAndUpdate() { return null; }
        },
        env: { RAZORPAY_WEBHOOK_SECRET: secret }
    });
    const mismatchResponse = createResponse();
    await mismatchHandlers.handleWebhook(createRequest({
        body: mismatchBody,
        headers: {
            "x-razorpay-signature": mismatchSignature,
            "x-razorpay-event-id": "evt_wrong_amount"
        }
    }), mismatchResponse, error => {
        assert.match(error.message, /amount or currency/i);
        mismatchResponse.status(500).json({ success: false });
    });
    assert.equal(mismatchResponse.statusCode, 500);
    assert.equal(mismatchPayment.status, "created");
    assert.equal(storedEvents.get("evt_wrong_amount").status, "failed");
});
