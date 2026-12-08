const test = require("node:test");
const assert = require("node:assert/strict");
const { buildDefaultCatalog } = require("../src/controllers/pricingController");
const { createServiceOrderHandlers } = require("../src/controllers/serviceOrderController");

const client = { uid: "firebase-client-1", email: "client@example.com", name: "Client Name" };
const idempotencyKey = "2d931510-d99f-494a-8c67-87feb05e1594";
const validBody = {
    phone: "+919876543210",
    serviceId: "website",
    packageId: "basic",
    featureIds: [],
    additionalServiceIds: [],
    deliveryPreference: "standard",
    requirements: "A small business website."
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
        set(name, value) {
            this.headers[name] = value;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        }
    };
}

function createRequest({ body = validBody, key = idempotencyKey, clientContext = client, user, params = {} } = {}) {
    return {
        body,
        client: clientContext,
        user,
        params,
        get(name) {
            return name.toLowerCase() === "idempotency-key" ? key : undefined;
        }
    };
}

function createOrderModel() {
    const orders = [];
    return {
        orders,
        async create(document) {
            if (orders.some(order => order.clientUid === document.clientUid && order.idempotencyKey === document.idempotencyKey)) {
                throw Object.assign(new Error("duplicate key"), { code: 11000 });
            }
            const order = { ...document, _id: `order-${orders.length + 1}`, createdAt: new Date(), updatedAt: new Date() };
            orders.push(order);
            return order;
        },
        findOne(filter) {
            return {
                lean: async () => orders.find(order =>
                    order.clientUid === filter.clientUid && order.idempotencyKey === filter.idempotencyKey
                ) || null
            };
        },
        find(filter) {
            return {
                sort() {
                    return this;
                },
                limit() {
                    return this;
                },
                lean: async () => orders.filter(order => order.clientUid === filter.clientUid)
            };
        }
    };
}

test("client order uses server pricing and creates an opaque order ID", async () => {
    const ServiceOrder = createOrderModel();
    const handlers = createServiceOrderHandlers({
        ServiceOrder,
        getCatalog: async () => buildDefaultCatalog(),
        now: () => new Date("2026-11-06T00:00:00Z")
    });
    const response = createResponse();

    await handlers.createClientOrder(createRequest(), response, error => { throw error; });

    assert.equal(response.statusCode, 201);
    assert.match(response.body.order.orderId, /^JXL-2026-[A-F0-9]{20}$/);
    assert.equal(response.body.order.clientUid, undefined);
    assert.equal(response.body.order.estimate.oneTimeTotal, 15999);
    assert.equal(response.body.order.estimate.monthlyTotal, 0);
    assert.equal(response.body.order.status, "submitted");
    assert.equal(response.body.order.paymentStatus, "unpaid");
    assert.equal(response.body.order.quotationRequired, undefined);
    assert.equal(ServiceOrder.orders[0].clientUid, client.uid);
});

test("client order rejects invalid idempotency keys and unknown catalog features", async () => {
    const handlers = createServiceOrderHandlers({
        ServiceOrder: createOrderModel(),
        getCatalog: async () => buildDefaultCatalog()
    });
    const invalidKeyResponse = createResponse();
    await handlers.createClientOrder(createRequest({ key: "not-a-uuid" }), invalidKeyResponse, error => { throw error; });
    assert.equal(invalidKeyResponse.statusCode, 400);

    const invalidSelectionResponse = createResponse();
    await handlers.createClientOrder(createRequest({
        body: { ...validBody, featureIds: ["not-a-real-feature"] }
    }), invalidSelectionResponse, error => { throw error; });
    assert.equal(invalidSelectionResponse.statusCode, 400);
});

test("repeated client order submission returns the existing order", async () => {
    const ServiceOrder = createOrderModel();
    const handlers = createServiceOrderHandlers({
        ServiceOrder,
        getCatalog: async () => buildDefaultCatalog()
    });
    const first = createResponse();
    const second = createResponse();

    await handlers.createClientOrder(createRequest(), first, error => { throw error; });
    await handlers.createClientOrder(createRequest(), second, error => { throw error; });

    assert.equal(first.statusCode, 201);
    assert.equal(second.statusCode, 200);
    assert.equal(second.body.duplicate, true);
    assert.equal(first.body.order.orderId, second.body.order.orderId);
    assert.equal(ServiceOrder.orders.length, 1);
});

test("admin quotation requires explicit scope and billing totals", async () => {
    const handlers = createServiceOrderHandlers({
        ServiceOrder: createOrderModel(),
        getCatalog: async () => buildDefaultCatalog()
    });
    const response = createResponse();

    await handlers.issueQuotation({
        params: { orderId: "JXL-2026-0123456789ABCDEF0123" },
        body: { oneTimeTotal: 0, monthlyTotal: 0 },
        user: { _id: "admin-1", email: "admin@example.com" }
    }, response, error => { throw error; });

    assert.equal(response.statusCode, 400);
});

test("admin can issue a versioned quote with explicit scope and terms", async () => {
    let updated;
    let auditEvent;
    const ServiceOrder = {
        findOneAndUpdate: (filter, update) => ({
            lean: async () => {
                assert.equal(filter.orderId, "JXL-2026-0123456789ABCDEF0123");
                assert.equal(filter.status.$in.includes("submitted"), true);
                updated = {
                    orderId: filter.orderId,
                    clientName: "Client Name",
                    clientEmail: client.email,
                    serviceName: "Website Development",
                    packageName: "Basic",
                    selectedFeatures: [],
                    additionalServices: [],
                    deliveryPreference: "standard",
                    requirements: "A website",
                    estimate: { oneTimeTotal: 15999, monthlyTotal: 0, quotationRequired: false },
                    quotation: {
                        version: update.$inc["quotation.version"],
                        oneTimeTotal: update.$set["quotation.oneTimeTotal"],
                        monthlyTotal: update.$set["quotation.monthlyTotal"],
                        scope: update.$set["quotation.scope"],
                        deliveryDays: update.$set["quotation.deliveryDays"],
                        revisions: update.$set["quotation.revisions"],
                        support: update.$set["quotation.support"],
                        paymentTerms: update.$set["quotation.paymentTerms"],
                        issuedBy: update.$set["quotation.issuedBy"],
                        issuedAt: update.$set["quotation.issuedAt"],
                        acceptedAt: null
                    },
                    status: update.$set.status,
                    paymentStatus: "unpaid",
                    timeline: update.$push.timeline,
                    createdAt: new Date(),
                    updatedAt: new Date()
                };
                return updated;
            }
        })
    };
    const handlers = createServiceOrderHandlers({
        ServiceOrder,
        AuditLog: { create: async event => { auditEvent = event; } },
        getCatalog: async () => buildDefaultCatalog(),
        now: () => new Date("2026-11-06T00:00:00Z")
    });
    const response = createResponse();

    await handlers.issueQuotation({
        params: { orderId: "JXL-2026-0123456789ABCDEF0123" },
        body: {
            oneTimeTotal: 25000,
            monthlyTotal: 0,
            scope: "Five-page business website.",
            deliveryDays: 21,
            revisions: "2 revisions",
            support: "14 days",
            paymentTerms: "Payment schedule to be confirmed after acceptance."
        },
        user: { _id: "admin-1", email: "admin@example.com" }
    }, response, error => { throw error; });

    assert.equal(response.statusCode, null);
    assert.equal(response.body.order.status, "quoted");
    assert.equal(response.body.order.quotation.version, 1);
    assert.equal(response.body.order.quotation.oneTimeTotal, 25000);
    assert.equal(auditEvent.action, "order.quotation.issued");
});

test("client requests and quote acceptance remain scoped to the authenticated client", async () => {
    const ownedOrder = {
        orderId: "JXL-2026-0123456789ABCDEF0123",
        clientUid: "another-client",
        status: "quoted"
    };
    const ServiceOrder = {
        find: filter => ({
            sort() { return this; },
            limit() { return this; },
            lean: async () => filter.clientUid === client.uid ? [] : [ownedOrder]
        }),
        findOneAndUpdate: filter => ({
            lean: async () => {
                assert.equal(filter.clientUid, client.uid);
                return null;
            }
        })
    };
    const handlers = createServiceOrderHandlers({
        ServiceOrder,
        getCatalog: async () => buildDefaultCatalog()
    });
    const listResponse = createResponse();
    await handlers.listClientOrders(createRequest(), listResponse, error => { throw error; });
    assert.deepEqual(listResponse.body.orders, []);

    const acceptResponse = createResponse();
    await handlers.acceptQuotation({
        params: { orderId: ownedOrder.orderId },
        client
    }, acceptResponse, error => { throw error; });
    assert.equal(acceptResponse.statusCode, 409);
});

test("client can accept their current quotation without creating a payment", async () => {
    let update;
    const quotedOrder = {
        orderId: "JXL-2026-0123456789ABCDEF0123",
        clientName: client.name,
        clientEmail: client.email,
        clientPhone: validBody.phone,
        serviceId: "website",
        serviceName: "Website Development",
        packageId: "basic",
        packageName: "Basic",
        selectedFeatures: [],
        additionalServices: [],
        deliveryPreference: "standard",
        requirements: validBody.requirements,
        estimate: { oneTimeTotal: 15999, monthlyTotal: 0, quotationRequired: false },
        quotation: {
            version: 1,
            oneTimeTotal: 25000,
            monthlyTotal: 0,
            scope: "Five-page business website.",
            deliveryDays: 21,
            revisions: "2 revisions",
            support: "14 days",
            paymentTerms: "Milestones as agreed.",
            issuedAt: new Date(),
            acceptedAt: null
        },
        status: "quote-accepted",
        paymentStatus: "unpaid",
        timeline: [],
        createdAt: new Date(),
        updatedAt: new Date()
    };
    const handlers = createServiceOrderHandlers({
        ServiceOrder: {
            findOneAndUpdate: (filter, value) => ({
                lean: async () => {
                    assert.equal(filter.clientUid, client.uid);
                    assert.equal(filter.status, "quoted");
                    update = value;
                    return quotedOrder;
                }
            })
        },
        getCatalog: async () => buildDefaultCatalog()
    });
    const response = createResponse();

    await handlers.acceptQuotation({
        params: { orderId: quotedOrder.orderId },
        client
    }, response, error => { throw error; });

    assert.equal(response.body.order.status, "quote-accepted");
    assert.equal(response.body.order.paymentStatus, "unpaid");
    assert.equal(update.$set.status, "quote-accepted");
    assert.equal(update.$push.timeline.status, "quote-accepted");
});
