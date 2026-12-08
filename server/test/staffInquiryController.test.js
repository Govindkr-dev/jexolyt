const test = require("node:test");
const assert = require("node:assert/strict");
const { buildDefaultCatalog } = require("../src/controllers/pricingController");
const {
    createStaffInquiryHandler,
    createStaffInquiryReplyHandler,
    normalizeStaffDepartment
} = require("../src/controllers/staffInquiryController");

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

function queryResult(records) {
    return {
        sort() { return this; },
        limit() { return this; },
        lean: async () => records
    };
}

function createHandler({ department = "Technology", active = true } = {}) {
    const records = {
        pricing: [
            {
                _id: "legacy-tech",
                module: "pricing",
                title: "Website request",
                status: "new",
                createdAt: new Date("2026-01-01"),
                data: { type: "pricing-request", serviceId: "website", serviceName: "Website Development" }
            },
            {
                _id: "estimate",
                module: "pricing",
                title: "Estimate request",
                status: "new",
                createdAt: new Date("2026-01-02"),
                data: {
                    type: "pricing-request",
                    source: "project-estimate",
                    sourceLabel: "Project Planner",
                    departmentIds: ["technology", "creativity"],
                    serviceItems: [
                        { id: "website", name: "Website Development", departmentId: "technology" },
                        { id: "design", name: "UI/UX Design", departmentId: "creativity" }
                    ],
                    serviceName: "Website Development, UI/UX Design"
                }
            },
            {
                _id: "digital",
                module: "pricing",
                title: "Marketing request",
                status: "new",
                data: { type: "pricing-request", serviceId: "marketing", serviceName: "Digital Marketing" }
            }
        ],
        website: [
            {
                _id: "contact-tech",
                module: "website",
                title: "Client Name",
                status: "new",
                createdAt: new Date("2026-01-03"),
                data: {
                    type: "contact-submission",
                    service: "Website Development",
                    message: "I need a new site.",
                    email: "client@example.com"
                }
            },
            {
                _id: "contact-design",
                module: "website",
                title: "Designer client",
                status: "new",
                data: { type: "contact-submission", service: "Video Editing" }
            }
        ]
    };
    const AdminRecord = {
        find: filter => queryResult(records[filter.module])
    };
    const verifyIdToken = async (token, checkRevoked) => {
        assert.equal(token, "valid-token");
        assert.equal(checkRevoked, true);
        return { email: "staff@example.com" };
    };
    const getFirestore = () => ({
        collection: name => ({
            doc: email => ({
                get: async () => ({
                    exists: true,
                    data: () => ({ email, department, active })
                })
            })
        })
    });
    const handler = createStaffInquiryHandler({
        AdminRecord,
        verifyIdToken,
        getFirestore,
        getCatalog: async () => buildDefaultCatalog()
    });
    return { handler, records };
}

test("legacy staff departments map to the four service departments", () => {
    assert.equal(normalizeStaffDepartment("Technology"), "technology");
    assert.equal(normalizeStaffDepartment("Digital Department"), "digital");
    assert.equal(normalizeStaffDepartment("Creativity Department"), "creativity");
    assert.equal(normalizeStaffDepartment("Advance Department"), "advanced");
    assert.equal(normalizeStaffDepartment("Digital Marketing"), "digital");
    assert.equal(normalizeStaffDepartment("Video Editing & Design"), "creativity");
    assert.equal(normalizeStaffDepartment("Operations"), "advanced");
    assert.equal(normalizeStaffDepartment("Unassigned"), null);
});

test("staff inquiry results include only the assigned department and legacy submissions", async () => {
    const { handler } = createHandler();
    const response = createResponse();

    await handler({
        headers: { authorization: "Bearer valid-token" },
        query: { departmentId: "digital" },
        body: { departmentId: "digital" }
    }, response, error => { throw error; });

    assert.equal(response.statusCode, null);
    assert.equal(response.body.departmentId, "technology");
    assert.deepEqual(response.body.inquiries.map(item => item.id).sort(), ["contact-tech", "estimate", "legacy-tech"]);
    assert.equal(response.body.inquiries.find(item => item.id === "estimate").data.serviceName, "Website Development");
    assert.ok(response.body.inquiries.every(item => item.data.departmentId === "technology"));
});

test("staff inquiry API rejects missing or invalid staff access", async () => {
    const { handler } = createHandler({ active: false });
    const response = createResponse();

    await handler({ headers: {} }, response, error => { throw error; });
    assert.equal(response.statusCode, 401);

    const inactiveResponse = createResponse();
    await handler({ headers: { authorization: "Bearer valid-token" } }, inactiveResponse, error => { throw error; });
    assert.equal(inactiveResponse.statusCode, 403);
});

test("staff replies cannot target inquiries outside their assigned department", async () => {
    let sendCount = 0;
    const handler = createStaffInquiryReplyHandler({
        AdminRecord: {
            findOne: async () => ({
                _id: "507f1f77bcf86cd799439011",
                module: "pricing",
                data: { type: "pricing-request", serviceId: "marketing", email: "client@example.com" }
            })
        },
        verifyIdToken: async () => ({ email: "staff@example.com" }),
        getFirestore: () => ({
            collection: () => ({
                doc: () => ({
                    get: async () => ({
                        exists: true,
                        data: () => ({ name: "Staff Member", department: "Technology", active: true })
                    })
                })
            })
        }),
        getCatalog: async () => buildDefaultCatalog(),
        sendReply: async () => {
            sendCount += 1;
            return {};
        }
    });
    const response = createResponse();

    await handler({
        headers: { authorization: "Bearer valid-token" },
        params: { id: "507f1f77bcf86cd799439011" },
        body: { message: "We can help." }
    }, response, error => { throw error; });

    assert.equal(response.statusCode, 404);
    assert.equal(sendCount, 0);
});

test("staff can reply to inquiries assigned to their department", async () => {
    let sent;
    const handler = createStaffInquiryReplyHandler({
        AdminRecord: {
            findOne: async () => ({
                _id: "507f1f77bcf86cd799439011",
                module: "pricing",
                data: { type: "pricing-request", serviceId: "website", email: "client@example.com" }
            })
        },
        verifyIdToken: async () => ({ email: "staff@example.com" }),
        getFirestore: () => ({
            collection: () => ({
                doc: () => ({
                    get: async () => ({
                        exists: true,
                        data: () => ({ name: "Staff Member", department: "Technology", active: true })
                    })
                })
            })
        }),
        getCatalog: async () => buildDefaultCatalog(),
        sendReply: async (record, message, sender) => {
            sent = { record, message, sender };
            return {
                reply: { id: "reply-id", message },
                whatsappNumber: "+91 73230 48982",
                whatsappUrl: "https://wa.me/917323048982"
            };
        }
    });
    const response = createResponse();

    await handler({
        headers: { authorization: "Bearer valid-token" },
        params: { id: "507f1f77bcf86cd799439011" },
        body: { message: "We can help." }
    }, response, error => { throw error; });

    assert.equal(response.statusCode, 201);
    assert.equal(response.body.whatsappNumber, "+91 73230 48982");
    assert.equal(sent.message, "We can help.");
    assert.equal(sent.sender.email, "staff@example.com");
    assert.equal(sent.sender.name, "Staff Member");
});
