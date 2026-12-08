const test = require("node:test");
const assert = require("node:assert/strict");
const {
    buildDefaultCatalog,
    getServiceDepartmentId,
    getServiceDepartmentName,
    validatePricingCatalog,
    validatePricingRequest,
    createPricingHandlers
} = require("../src/controllers/pricingController");

const STARTING_PRICES = {
    website: 15999,
    webapp: 39999,
    design: 3599,
    database: 5999,
    maintenance: 999,
    ai: 19999,
    video: 2999,
    marketing: 1999,
    graphics: 1999,
    documents: 999,
    social: 5999,
    seo: 3999
};

test("default catalog preserves all twelve starting prices and monthly billing", () => {
    const catalog = buildDefaultCatalog();
    assert.equal(catalog.services.length, 12);
    const expectedDepartments = {
        technology: ["website", "webapp", "database", "maintenance", "ai"],
        digital: ["marketing", "social", "seo"],
        creativity: ["design", "video", "graphics"],
        advanced: ["documents"]
    };
    for (const [department, ids] of Object.entries(expectedDepartments)) {
        assert.deepEqual(
            catalog.services.filter(service => service.department === department).map(service => service.id).sort(),
            ids.sort()
        );
    }
    for (const service of catalog.services) {
        assert.equal(service.price, STARTING_PRICES[service.id]);
        assert.equal(service.packages.basic.price, service.price);
        assert.equal(service.packages.basic.approved, true);
        if (service.id === "maintenance") {
            assert.deepEqual(
                ["basic", "standard", "premium"].map(id => service.packages[id].price),
                [999, 2499, 4999]
            );
            assert.deepEqual(
                ["basic", "standard", "premium"].map(id => service.packages[id].annualPrice),
                [9999, 24999, 49999]
            );
            assert.equal(service.packages.standard.name, "Premium");
            assert.equal(service.packages.premium.name, "Advanced");
        } else if (service.id === "marketing") {
            assert.deepEqual(
                ["basic", "standard", "premium"].map(id => service.packages[id].price),
                [1999, 4999, 9999]
            );
            assert.deepEqual(
                ["basic", "standard", "premium"].map(id => service.packages[id].annualPrice),
                [19999, 49999, 99999]
            );
            assert.deepEqual(
                ["basic", "standard", "premium"].map(id => service.packages[id].name),
                ["Basic", "Premium", "Advanced"]
            );
        } else {
            assert.equal(service.packages.standard.price, null);
            assert.equal(service.packages.standard.approved, false);
        }
    }
    for (const id of ["maintenance", "marketing", "social", "seo"]) {
        assert.equal(catalog.services.find(service => service.id === id).billing, "monthly");
    }
});

test("service department helpers preserve catalog routing and department labels", () => {
    assert.equal(getServiceDepartmentId({ department: "digital" }), "digital");
    assert.equal(getServiceDepartmentId({ category: "Design & Creative" }), "creativity");
    assert.equal(getServiceDepartmentId({ category: "Unknown" }), null);
    assert.equal(getServiceDepartmentName("advanced"), "Advanced Department");
});

test("website contact service names resolve to server-owned catalog departments", async () => {
    const handlers = createPricingHandlers({
        AdminRecord: { findOne: () => ({ lean: async () => null }) }
    });

    assert.deepEqual(await handlers.resolveService("Website Development"), {
        id: "website",
        name: "Website Development",
        departmentId: "technology",
        departmentName: "Technology Department"
    });
    assert.equal(await handlers.resolveService("Other"), null);
});

test("legacy catalog entries infer service departments from their existing categories", () => {
    const legacy = buildDefaultCatalog();
    legacy.services.forEach(service => delete service.department);
    const normalized = validatePricingCatalog(legacy);

    assert.ok(normalized);
    assert.deepEqual(
        Object.fromEntries(normalized.services.map(service => [service.id, service.department])),
        {
            website: "technology",
            webapp: "technology",
            design: "creativity",
            database: "technology",
            maintenance: "technology",
            ai: "technology",
            video: "creativity",
            marketing: "digital",
            graphics: "creativity",
            documents: "advanced",
            social: "digital",
            seo: "digital"
        }
    );
});

test("annual maintenance requests use approved annual prices as one-time totals", () => {
    const catalog = buildDefaultCatalog();
    const request = validatePricingRequest({
        name: "Client Name",
        email: "client@example.com",
        phone: "+919876543210",
        serviceId: "maintenance",
        packageId: "standard",
        billingPeriod: "annual",
        featureIds: [],
        additionalServiceIds: [],
        deliveryPreference: "flexible",
        requirements: "Maintain my business website."
    }, catalog);

    assert.equal(request.billingPeriod, "annual");
    assert.equal(request.oneTimeTotal, 24999);
    assert.equal(request.monthlyTotal, 0);
    assert.equal(request.quotationRequired, false);
});

test("annual digital marketing requests use approved annual prices as one-time totals", () => {
    const catalog = buildDefaultCatalog();
    const request = validatePricingRequest({
        name: "Client Name",
        email: "client@example.com",
        phone: "+919876543210",
        serviceId: "marketing",
        packageId: "standard",
        billingPeriod: "annual",
        featureIds: [],
        additionalServiceIds: [],
        deliveryPreference: "flexible",
        requirements: "Grow our business through digital marketing."
    }, catalog);

    assert.equal(request.billingPeriod, "annual");
    assert.equal(request.oneTimeTotal, 49999);
    assert.equal(request.monthlyTotal, 0);
    assert.equal(request.quotationRequired, false);
});

test("maintenance one-time add-ons retain starting prices and require a scoped quote", () => {
    const catalog = buildDefaultCatalog();
    const maintenance = catalog.services.find(service => service.id === "maintenance");
    const request = validatePricingRequest({
        name: "Client Name",
        email: "client@example.com",
        phone: "+919876543210",
        serviceId: "maintenance",
        packageId: "basic",
        featureIds: ["website-bug-fixing"],
        additionalServiceIds: [],
        deliveryPreference: "flexible",
        requirements: "Please investigate a checkout error."
    }, catalog);

    assert.equal(maintenance.addons[0].startingPrice, 299);
    assert.equal(request.monthlyTotal, 999);
    assert.equal(request.quotationRequired, true);
    assert.equal(request.breakdown.find(line => line.label === "Website Bug Fixing").price, null);
});

test("catalog validation rejects duplicate IDs and unapproved package prices", () => {
    const catalog = buildDefaultCatalog();
    assert.ok(validatePricingCatalog(catalog));
    const duplicate = structuredClone(catalog);
    duplicate.services[1].id = duplicate.services[0].id;
    assert.equal(validatePricingCatalog(duplicate), null);
    const unapproved = structuredClone(catalog);
    unapproved.services[0].packages.standard.approved = true;
    assert.equal(validatePricingCatalog(unapproved), null);
    const unsafeIcon = structuredClone(catalog);
    unsafeIcon.services[0].iconUrl = "https://example.com/icon.png";
    assert.equal(validatePricingCatalog(unsafeIcon), null);
    const invalidRange = structuredClone(catalog);
    invalidRange.services[0].maximumPrice = 100;
    assert.equal(validatePricingCatalog(invalidRange), null);
    const invalidDepartment = structuredClone(catalog);
    invalidDepartment.services[0].department = "unknown";
    assert.equal(validatePricingCatalog(invalidDepartment), null);
});

test("custom estimate accepts catalogued options and separates one-time and monthly totals", () => {
    const catalog = buildDefaultCatalog();
    const website = catalog.services.find(service => service.id === "website");
    website.addons[0].price = 2500;
    website.addons[0].approved = true;
    const request = validatePricingRequest({
        name: "Client Name",
        email: "client@example.com",
        phone: "+919876543210",
        serviceId: "website",
        packageId: "custom",
        featureIds: ["extra-pages", "advanced-seo"],
        additionalServiceIds: ["maintenance"],
        deliveryPreference: "standard",
        requirements: "A business website"
    }, catalog);

    assert.equal(request.oneTimeTotal, 18499);
    assert.equal(request.monthlyTotal, 999);
    assert.equal(request.quotationRequired, true);
    assert.equal(request.breakdown.find(line => line.label === "Advanced SEO").quoteRequired, true);
});

test("custom estimate rejects disabled services, unknown features, and client-supplied prices", () => {
    const catalog = buildDefaultCatalog();
    const input = {
        name: "Client Name",
        email: "client@example.com",
        phone: "+919876543210",
        serviceId: "website",
        packageId: "custom",
        featureIds: ["unlisted-feature"],
        additionalServiceIds: [],
        deliveryPreference: "standard",
        requirements: "",
        total: 1
    };
    assert.equal(validatePricingRequest(input, catalog), null);
    catalog.services[0].enabled = false;
    assert.equal(validatePricingRequest({ ...input, featureIds: [] }, catalog), null);
});

test("pricing requests persist server-calculated selections and mark unpriced options for quotation", async () => {
    const stored = [];
    const AdminRecord = {
        findOne: () => ({ lean: async () => null }),
        create: async input => {
            stored.push(input);
            return { _id: "request-id" };
        }
    };
    const handlers = createPricingHandlers({ AdminRecord });
    const response = {
        statusCode: null,
        body: null,
        status(code) { this.statusCode = code; return this; },
        json(body) { this.body = body; return this; }
    };

    await handlers.submitRequest({
        body: {
            name: "Client Name",
            email: "client@example.com",
            phone: "+919876543210",
            serviceId: "website",
            packageId: "custom",
            featureIds: ["extra-pages"],
            additionalServiceIds: ["maintenance"],
            deliveryPreference: "standard",
            requirements: "Five-page business website"
        }
    }, response);

    assert.equal(response.statusCode, 201);
    assert.equal(stored[0].module, "pricing");
    assert.equal(stored[0].data.estimatedOneTimeTotal, 15999);
    assert.equal(stored[0].data.estimatedMonthlyTotal, 999);
    assert.equal(stored[0].data.quotationRequired, true);
    assert.equal(stored[0].data.selectedFeatures[0].quoteRequired, true);
    assert.deepEqual(stored[0].data.departmentIds, ["technology"]);
    assert.equal(stored[0].data.departmentId, "technology");
});

test("admin inquiry list combines pricing requests and website contact submissions", async () => {
    const records = {
        pricing: [{ _id: "pricing-id", title: "Pricing inquiry", status: "new", data: { source: "service-pricing" } }],
        website: [{ _id: "contact-id", title: "Contact inquiry", status: "new", data: { type: "contact-submission" } }]
    };
    const AdminRecord = {
        find: filter => ({
            sort() { return this; },
            limit() { return this; },
            lean: async () => records[filter.module]
        })
    };
    const handlers = createPricingHandlers({
        AdminRecord,
        canViewWebsiteInquiries: () => true
    });
    const response = {
        body: null,
        json(body) { this.body = body; return this; }
    };

    await handlers.listRequests({}, response, error => { throw error; });

    assert.deepEqual(response.body.requests.map(item => item.id), ["pricing-id"]);
    assert.deepEqual(response.body.contactInquiries.map(item => item.id), ["contact-id"]);
});

test("admin inquiry list does not expose website contacts without website view permission", async () => {
    const queriedModules = [];
    const AdminRecord = {
        find: filter => {
            queriedModules.push(filter.module);
            return {
                sort() { return this; },
                limit() { return this; },
                lean: async () => [{ _id: "pricing-id", title: "Pricing inquiry", status: "new", data: {} }]
            };
        }
    };
    const handlers = createPricingHandlers({ AdminRecord });
    const response = {
        body: null,
        json(body) { this.body = body; return this; }
    };

    await handlers.listRequests({ user: { permissions: {} } }, response, error => { throw error; });

    assert.deepEqual(queriedModules, ["pricing"]);
    assert.deepEqual(response.body.contactInquiries, []);
    assert.equal(response.body.contactInquiriesAvailable, false);
});
