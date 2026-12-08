const crypto = require("crypto");

function safeEqualHex(expected, provided) {
    if (typeof provided !== "string" || !/^[a-f0-9]{64}$/i.test(provided)) return false;
    const expectedBuffer = Buffer.from(expected, "hex");
    const providedBuffer = Buffer.from(provided, "hex");
    return expectedBuffer.length === providedBuffer.length &&
        crypto.timingSafeEqual(expectedBuffer, providedBuffer);
}

function getPaymentPublic(payment) {
    return {
        id: payment._id?.toString(),
        orderId: payment.orderId,
        quoteVersion: payment.quoteVersion,
        razorpayOrderId: payment.razorpayOrderId,
        amountPaise: payment.amountPaise,
        currency: payment.currency,
        status: payment.status,
        capturedAt: payment.capturedAt,
        refundedAt: payment.refundedAt,
        createdAt: payment.createdAt
    };
}

function createPaymentHandlers({
    ServiceOrder,
    ServicePayment,
    PaymentWebhookEvent,
    env = process.env,
    fetchImpl = globalThis.fetch,
    now = () => new Date()
}) {
    async function createPaymentOrder(req, res, next) {
        try {
            if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET || typeof fetchImpl !== "function") {
                return res.status(503).json({ success: false, message: "Secure payment processing is not configured on the server." });
            }
            const order = await ServiceOrder.findOne({
                orderId: req.params.orderId,
                clientUid: req.client.uid,
                status: "quote-accepted",
                "quotation.acceptedAt": { $ne: null }
            }).lean();
            if (!order) return res.status(404).json({ success: false, message: "An accepted quotation for this client order was not found." });
            if (order.paymentStatus === "paid" || order.paymentStatus === "refunded") {
                return res.status(409).json({ success: false, message: "This order already has a completed or refunded payment." });
            }
            if (order.quotation.monthlyTotal !== 0) {
                return res.status(409).json({ success: false, message: "This quotation includes recurring monthly fees. Recurring billing is not enabled; contact JEXOLYT for an approved payment schedule." });
            }
            const amountPaise = order.quotation.oneTimeTotal * 100;
            if (!Number.isSafeInteger(amountPaise) || amountPaise < 100) {
                return res.status(400).json({ success: false, message: "The accepted quotation does not have a payable one-time amount." });
            }

            const quoteVersion = order.quotation.version;
            let payment = await ServicePayment.findOne({ orderId: order.orderId, quoteVersion });
            if (payment) {
                if (payment.clientUid !== req.client.uid) {
                    return res.status(404).json({ success: false, message: "Payment not found." });
                }
                if (payment.razorpayOrderId && ["created", "failed"].includes(payment.status)) {
                    return res.json({
                        success: true,
                        payment: getPaymentPublic(payment),
                        keyId: env.RAZORPAY_KEY_ID,
                        customer: { name: order.clientName, email: order.clientEmail, contact: order.clientPhone }
                    });
                }
                if (payment.status === "failed" && !payment.razorpayOrderId) {
                    payment = await ServicePayment.findOneAndUpdate({
                        _id: payment._id,
                        status: "failed",
                        razorpayOrderId: null
                    }, {
                        $set: { status: "creating", failureCode: null }
                    }, { new: true });
                }
                if (!payment || payment.status !== "creating" || payment.razorpayOrderId) {
                    return res.status(409).json({ success: false, message: "A payment order is already being created or requires reconciliation. Please contact JEXOLYT before retrying." });
                }
            }

            if (!payment) {
                try {
                    payment = await ServicePayment.create({
                        orderId: order.orderId,
                        clientUid: req.client.uid,
                        quoteVersion,
                        amountPaise,
                        currency: "INR",
                        status: "creating"
                    });
                } catch (error) {
                    if (error.code !== 11000) throw error;
                    return res.status(409).json({ success: false, message: "A payment order is already being prepared. Refresh this page before trying again." });
                }
            }

            let providerResponse;
            try {
                providerResponse = await fetchImpl("https://api.razorpay.com/v1/orders", {
                    method: "POST",
                    headers: {
                        Authorization: `Basic ${Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString("base64")}`,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        amount: amountPaise,
                        currency: "INR",
                        receipt: `JXL-${crypto.randomBytes(12).toString("hex")}`,
                        notes: { jexolyt_order_id: order.orderId, quote_version: String(quoteVersion) }
                    }),
                    signal: AbortSignal.timeout(12_000)
                });
            } catch (error) {
                payment.status = "creation-unknown";
                await payment.save();
                console.error("Razorpay order creation outcome is unknown:", error.name);
                return res.status(503).json({ success: false, message: "Payment order status could not be confirmed. Do not retry; contact JEXOLYT for reconciliation." });
            }

            if (!providerResponse.ok) {
                const outcomeUnknown = providerResponse.status >= 500 ||
                    providerResponse.status === 408 || providerResponse.status === 429;
                payment.status = outcomeUnknown ? "creation-unknown" : "failed";
                payment.failureCode = outcomeUnknown ? "provider-order-outcome-unknown" : "provider-order-rejected";
                await payment.save();
                console.error("Razorpay order creation was rejected:", providerResponse.status);
                return res.status(502).json({
                    success: false,
                    message: outcomeUnknown
                        ? "The payment provider response was inconclusive. Do not retry; contact JEXOLYT for reconciliation."
                        : "The payment provider rejected the order. No payment has been taken; review your details and retry."
                });
            }
            const providerOrder = await providerResponse.json();
            if (typeof providerOrder.id !== "string" ||
                providerOrder.amount !== amountPaise ||
                providerOrder.currency !== "INR" ||
                providerOrder.status !== "created") {
                payment.status = "creation-unknown";
                await payment.save();
                console.error("Razorpay returned an invalid order response.");
                return res.status(502).json({ success: false, message: "The payment provider returned an unverifiable order. Contact JEXOLYT before retrying." });
            }

            payment.razorpayOrderId = providerOrder.id;
            payment.status = "created";
            await payment.save();
            await ServiceOrder.updateOne({ _id: order._id, status: "quote-accepted" }, { $set: { paymentStatus: "pending" } });
            return res.status(201).json({
                success: true,
                payment: getPaymentPublic(payment),
                keyId: env.RAZORPAY_KEY_ID,
                customer: { name: order.clientName, email: order.clientEmail, contact: order.clientPhone }
            });
        } catch (error) {
            return next(error);
        }
    }

    async function verifyCheckoutSignature(req, res, next) {
        try {
            const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body || {};
            if (typeof razorpayOrderId !== "string" || razorpayOrderId.length > 100 ||
                typeof razorpayPaymentId !== "string" || razorpayPaymentId.length > 100 ||
                typeof razorpaySignature !== "string" || razorpaySignature.length !== 64) {
                return res.status(400).json({ success: false, message: "The payment confirmation is invalid." });
            }
            const payment = await ServicePayment.findOne({
                orderId: req.params.orderId,
                clientUid: req.client.uid,
                razorpayOrderId
            });
            if (!payment || !["created", "authorized", "failed", "captured"].includes(payment.status)) {
                return res.status(404).json({ success: false, message: "Payment order not found for this client." });
            }
            const expected = crypto.createHmac("sha256", env.RAZORPAY_KEY_SECRET || "")
                .update(`${razorpayOrderId}|${razorpayPaymentId}`)
                .digest("hex");
            if (!env.RAZORPAY_KEY_SECRET || !safeEqualHex(expected, razorpaySignature)) {
                return res.status(400).json({ success: false, message: "Payment signature verification failed." });
            }
            if (payment.razorpayPaymentId &&
                payment.razorpayPaymentId !== razorpayPaymentId &&
                payment.status !== "failed") {
                return res.status(409).json({ success: false, message: "This payment order is already linked to another payment attempt." });
            }
            if (payment.status !== "captured") {
                payment.razorpayPaymentId = razorpayPaymentId;
                payment.status = "authorized";
                await payment.save();
            }
            return res.json({
                success: true,
                payment: getPaymentPublic(payment),
                message: "Payment signature verified. The order will be marked paid only after Razorpay confirms capture."
            });
        } catch (error) {
            return next(error);
        }
    }

    async function handleWebhook(req, res, next) {
        try {
            const secret = env.RAZORPAY_WEBHOOK_SECRET;
            const signature = req.get("x-razorpay-signature");
            const providerEventId = req.get("x-razorpay-event-id");
            if (!secret) return res.status(503).json({ success: false, message: "Payment webhook verification is not configured." });
            if (!Buffer.isBuffer(req.body) ||
                typeof providerEventId !== "string" || !/^[A-Za-z0-9_-]{1,100}$/.test(providerEventId) ||
                typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) {
                return res.status(400).json({ success: false, message: "Invalid payment webhook headers or payload." });
            }
            const expected = crypto.createHmac("sha256", secret).update(req.body).digest("hex");
            if (!safeEqualHex(expected, signature)) {
                return res.status(400).json({ success: false, message: "Payment webhook signature verification failed." });
            }

            let payload;
            try {
                payload = JSON.parse(req.body.toString("utf8"));
            } catch {
                return res.status(400).json({ success: false, message: "Invalid payment webhook JSON." });
            }
            if (typeof payload.event !== "string" || payload.event.length > 100) {
                return res.status(400).json({ success: false, message: "Payment webhook event type is missing." });
            }
            const paymentEntity = payload.payload?.payment?.entity;
            const refundEntity = payload.payload?.refund?.entity;
            const razorpayOrderId = typeof paymentEntity?.order_id === "string" ? paymentEntity.order_id : null;
            const razorpayPaymentId = typeof paymentEntity?.id === "string"
                ? paymentEntity.id
                : typeof refundEntity?.payment_id === "string" ? refundEntity.payment_id : null;
            let event;
            try {
                event = await PaymentWebhookEvent.create({
                    providerEventId,
                    eventType: payload.event,
                    status: "processing",
                    razorpayOrderId,
                    razorpayPaymentId
                });
            } catch (error) {
                if (error.code !== 11000) throw error;
                event = await PaymentWebhookEvent.findOne({ providerEventId });
                if (!event || event.status === "processed") {
                    return res.status(200).json({ success: true, duplicate: true });
                }
                const claimFilter = event.status === "failed"
                    ? { providerEventId, status: "failed" }
                    : {
                        providerEventId,
                        status: "processing",
                        updatedAt: { $lt: new Date(Date.now() - 5 * 60 * 1000) }
                    };
                const claimed = await PaymentWebhookEvent.findOneAndUpdate(
                    claimFilter,
                    { $set: { status: "processing", eventType: payload.event, razorpayOrderId, razorpayPaymentId } },
                    { new: true }
                );
                if (!claimed) return res.status(503).json({ success: false, message: "This payment event is already being processed. Retry later." });
                event = claimed;
            }

            try {
                if (["payment.captured", "payment.authorized", "payment.failed", "refund.processed"].includes(payload.event)) {
                    if (!razorpayPaymentId || payload.event !== "refund.processed" && !razorpayOrderId) {
                        throw new Error("Payment event is missing its provider identifiers.");
                    }
                    const payment = await ServicePayment.findOne(payload.event === "refund.processed"
                        ? { razorpayPaymentId }
                        : { razorpayOrderId });
                    if (!payment) throw new Error("No JEXOLYT payment record matches this provider order.");
                    if (payload.event === "refund.processed" &&
                        refundEntity?.payment_id !== payment.razorpayPaymentId) {
                        throw new Error("Refund payment identifier does not match the recorded payment.");
                    }
                    if (payload.event !== "refund.processed" &&
                        (paymentEntity.amount !== payment.amountPaise || paymentEntity.currency !== payment.currency)) {
                        throw new Error("Provider payment amount or currency does not match the approved quote.");
                    }
                    const currentTime = now();
                    if (payload.event === "payment.captured") {
                        if (paymentEntity.status !== "captured") throw new Error("Provider did not confirm the payment as captured.");
                        if (!["captured", "refunded"].includes(payment.status)) {
                            payment.status = "captured";
                            payment.razorpayPaymentId = razorpayPaymentId;
                            payment.capturedAt = currentTime;
                            await payment.save();
                        }
                        if (payment.status !== "refunded") {
                            await ServiceOrder.updateOne(
                                { orderId: payment.orderId, clientUid: payment.clientUid, "quotation.version": payment.quoteVersion },
                                { $set: { paymentStatus: "paid" } }
                            );
                        }
                    } else if (payload.event === "payment.authorized") {
                        if (paymentEntity.status !== "authorized") throw new Error("Provider did not confirm the payment as authorized.");
                        if (!["captured", "refunded"].includes(payment.status)) {
                            payment.status = "authorized";
                            payment.razorpayPaymentId = razorpayPaymentId;
                            await payment.save();
                        }
                    } else if (payload.event === "payment.failed") {
                        if (paymentEntity.status !== "failed") throw new Error("Provider did not confirm the payment as failed.");
                        if (payment.razorpayPaymentId &&
                            payment.razorpayPaymentId !== razorpayPaymentId &&
                            payment.status !== "failed") {
                            event.status = "processed";
                            event.processedAt = now();
                            await event.save();
                            return res.status(200).json({ success: true, stale: true });
                        }
                        if (!["captured", "refunded"].includes(payment.status)) {
                            payment.status = "failed";
                            payment.failureCode = typeof paymentEntity.error_code === "string"
                                ? paymentEntity.error_code.slice(0, 100) : "payment-failed";
                            payment.razorpayPaymentId = razorpayPaymentId;
                            await payment.save();
                            await ServiceOrder.updateOne(
                                { orderId: payment.orderId, clientUid: payment.clientUid, paymentStatus: { $ne: "paid" } },
                                { $set: { paymentStatus: "failed" } }
                            );
                        }
                    } else if (payload.event === "refund.processed") {
                        if (refundEntity?.payment_id === payment.razorpayPaymentId &&
                            refundEntity.status === "processed" &&
                            Number.isSafeInteger(refundEntity.amount) &&
                            refundEntity.amount === payment.amountPaise &&
                            refundEntity.currency === payment.currency) {
                            payment.status = "refunded";
                            payment.refundedAt = currentTime;
                            await payment.save();
                            await ServiceOrder.updateOne(
                                { orderId: payment.orderId, clientUid: payment.clientUid },
                                { $set: { paymentStatus: "refunded" } }
                            );
                        }
                    }
                }
                event.status = "processed";
                event.processedAt = now();
                await event.save();
                return res.status(200).json({ success: true });
            } catch (error) {
                event.status = "failed";
                await event.save();
                throw error;
            }
        } catch (error) {
            return next(error);
        }
    }

    return { createPaymentOrder, verifyCheckoutSignature, handleWebhook };
}

module.exports = { createPaymentHandlers, safeEqualHex, getPaymentPublic };
