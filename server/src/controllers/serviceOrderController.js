const crypto = require("crypto");
const { validatePricingRequest } = require("./pricingController");

const IDEMPOTENCY_KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_AMOUNT = 10_000_000;

function isAmount(value) {
    return Number.isSafeInteger(value) && value >= 0 && value <= MAX_AMOUNT;
}

function createOrderId(now = new Date(), randomBytes = crypto.randomBytes) {
    const year = now.getUTCFullYear();
    const suffix = randomBytes(10).toString("hex").toUpperCase();
    return `JXL-${year}-${suffix}`;
}

function makeOrderInput(body, client) {
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).some(key => ![
            "phone", "serviceId", "packageId", "featureIds",
            "additionalServiceIds", "deliveryPreference", "requirements"
        ].includes(key))) return null;
    return {
        name: client.name,
        email: client.email,
        phone: body.phone,
        serviceId: body.serviceId,
        packageId: body.packageId,
        featureIds: body.featureIds,
        additionalServiceIds: body.additionalServiceIds,
        deliveryPreference: body.deliveryPreference,
        requirements: body.requirements
    };
}

function publicOrder(order) {
    return {
        orderId: order.orderId,
        clientName: order.clientName,
        clientEmail: order.clientEmail,
        clientPhone: order.clientPhone,
        serviceId: order.serviceId,
        serviceName: order.serviceName,
        packageId: order.packageId,
        packageName: order.packageName,
        selectedFeatures: order.selectedFeatures,
        additionalServices: order.additionalServices,
        deliveryPreference: order.deliveryPreference,
        requirements: order.requirements,
        estimate: order.estimate,
        quotation: order.quotation,
        status: order.status,
        paymentStatus: order.paymentStatus,
        timeline: order.timeline,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt
    };
}

function createServiceOrderHandlers({ ServiceOrder, getCatalog, AuditLog, now = () => new Date() }) {
    async function createClientOrder(req, res, next) {
        try {
            const idempotencyKey = req.get("Idempotency-Key");
            if (typeof idempotencyKey !== "string" || !IDEMPOTENCY_KEY_PATTERN.test(idempotencyKey)) {
                return res.status(400).json({ success: false, message: "A valid Idempotency-Key UUID is required." });
            }
            const input = makeOrderInput(req.body, req.client);
            const catalog = await getCatalog();
            const selection = input && validatePricingRequest(input, catalog);
            if (!selection) {
                return res.status(400).json({ success: false, message: "Check the selected service, package, contact number, and project requirements." });
            }

            const currentTime = now();
            try {
                const order = await ServiceOrder.create({
                    orderId: createOrderId(currentTime),
                    clientUid: req.client.uid,
                    clientEmail: req.client.email,
                    clientName: req.client.name,
                    clientPhone: selection.phone,
                    idempotencyKey: idempotencyKey.toLowerCase(),
                    serviceId: selection.service.id,
                    serviceName: selection.service.name,
                    packageId: selection.packageId,
                    packageName: selection.selectedPackage?.name || "Custom",
                    selectedFeatures: selection.selectedAddons.map(item => ({
                        id: item.id,
                        name: item.name,
                        price: item.approved ? item.price : null,
                        billing: item.billing,
                        quoteRequired: !item.approved
                    })),
                    additionalServices: selection.additionalServices.map(item => ({
                        id: item.id,
                        name: item.name,
                        price: item.price,
                        billing: item.billing,
                        quoteRequired: false
                    })),
                    deliveryPreference: selection.deliveryPreference,
                    requirements: selection.requirements,
                    estimate: {
                        oneTimeTotal: selection.oneTimeTotal,
                        monthlyTotal: selection.monthlyTotal,
                        quotationRequired: selection.quotationRequired
                    },
                    status: "submitted",
                    paymentStatus: "unpaid",
                    timeline: [{
                        status: "submitted",
                        note: "Client submitted a service order request.",
                        actorType: "client",
                        actorId: req.client.uid,
                        createdAt: currentTime
                    }]
                });
                return res.status(201).json({
                    success: true,
                    message: "Your project request was submitted. Payment is unavailable until JEXOLYT issues and you accept a final quotation.",
                    order: publicOrder(order)
                });
            } catch (error) {
                if (error.code !== 11000) throw error;
                const existing = await ServiceOrder.findOne({
                    clientUid: req.client.uid,
                    idempotencyKey: idempotencyKey.toLowerCase()
                }).lean();
                if (!existing) throw error;
                return res.status(200).json({
                    success: true,
                    duplicate: true,
                    message: "This request was already received.",
                    order: publicOrder(existing)
                });
            }
        } catch (error) {
            return next(error);
        }
    }

    async function listClientOrders(req, res, next) {
        try {
            const orders = await ServiceOrder.find({ clientUid: req.client.uid })
                .sort({ createdAt: -1 }).limit(100).lean();
            res.set("Cache-Control", "no-store");
            return res.json({ success: true, orders: orders.map(publicOrder) });
        } catch (error) {
            return next(error);
        }
    }

    async function acceptQuotation(req, res, next) {
        try {
            const orderId = req.params.orderId;
            const order = await ServiceOrder.findOneAndUpdate({
                orderId,
                clientUid: req.client.uid,
                status: "quoted",
                "quotation.acceptedAt": null
            }, {
                $set: { status: "quote-accepted", "quotation.acceptedAt": now() },
                $push: {
                    timeline: {
                        status: "quote-accepted",
                        note: "Client accepted the final quotation.",
                        actorType: "client",
                        actorId: req.client.uid,
                        createdAt: now()
                    }
                }
            }, { new: true }).lean();
            if (!order) {
                return res.status(409).json({ success: false, message: "This quotation is unavailable, has changed, or has already been accepted." });
            }
            return res.json({ success: true, order: publicOrder(order) });
        } catch (error) {
            return next(error);
        }
    }

    async function listAdminOrders(req, res, next) {
        try {
            const orders = await ServiceOrder.find().sort({ createdAt: -1 }).limit(200).lean();
            return res.json({ success: true, orders: orders.map(publicOrder) });
        } catch (error) {
            return next(error);
        }
    }

    async function issueQuotation(req, res, next) {
        try {
            const body = req.body;
            if (!body || typeof body !== "object" || Array.isArray(body) ||
                Object.keys(body).some(key => ![
                    "oneTimeTotal", "monthlyTotal", "scope", "deliveryDays",
                    "revisions", "support", "paymentTerms"
                ].includes(key)) ||
                !isAmount(body.oneTimeTotal) || !isAmount(body.monthlyTotal) ||
                typeof body.scope !== "string" || !body.scope.trim() || body.scope.length > 5000 ||
                !Number.isSafeInteger(body.deliveryDays) || body.deliveryDays < 1 || body.deliveryDays > 365 ||
                typeof body.revisions !== "string" || !body.revisions.trim() || body.revisions.length > 300 ||
                typeof body.support !== "string" || !body.support.trim() || body.support.length > 300 ||
                typeof body.paymentTerms !== "string" || !body.paymentTerms.trim() || body.paymentTerms.length > 2000) {
                return res.status(400).json({ success: false, message: "Provide valid quotation totals, scope, delivery time, revision and support terms, and payment terms." });
            }

            const currentTime = now();
            const order = await ServiceOrder.findOneAndUpdate({
                orderId: req.params.orderId,
                status: { $in: ["submitted", "quoted"] }
            }, {
                $set: {
                    status: "quoted",
                    "quotation.oneTimeTotal": body.oneTimeTotal,
                    "quotation.monthlyTotal": body.monthlyTotal,
                    "quotation.scope": body.scope.trim(),
                    "quotation.deliveryDays": body.deliveryDays,
                    "quotation.revisions": body.revisions.trim(),
                    "quotation.support": body.support.trim(),
                    "quotation.paymentTerms": body.paymentTerms.trim(),
                    "quotation.issuedBy": req.user.email,
                    "quotation.issuedAt": currentTime,
                    "quotation.acceptedAt": null
                },
                $inc: { "quotation.version": 1 },
                $push: {
                    timeline: {
                        status: "quoted",
                        note: "JEXOLYT issued a final quotation.",
                        actorType: "admin",
                        actorId: req.user._id.toString(),
                        createdAt: currentTime
                    }
                }
            }, { new: true }).lean();
            if (!order) return res.status(404).json({ success: false, message: "Order not found or no longer eligible for quotation." });
            if (AuditLog) {
                await AuditLog.create({
                    actor: req.user._id,
                    actorEmail: req.user.email,
                    action: "order.quotation.issued",
                    module: "orders",
                    targetId: order.orderId,
                    summary: `Issued quotation version ${order.quotation.version}.`
                });
            }
            return res.json({ success: true, order: publicOrder(order) });
        } catch (error) {
            return next(error);
        }
    }

    return { createClientOrder, listClientOrders, acceptQuotation, listAdminOrders, issueQuotation };
}

module.exports = { createServiceOrderHandlers, createOrderId, makeOrderInput, publicOrder, isAmount };
