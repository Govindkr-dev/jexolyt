const express = require("express");
const rateLimit = require("express-rate-limit");
const { createClientAuthMiddleware } = require("../middleware/clientAuthMiddleware");
const { createServiceOrderHandlers } = require("../controllers/serviceOrderController");
const { createPaymentHandlers } = require("../controllers/paymentController");

function createClientRouter({
    verifyIdToken,
    getClientProfile,
    ServiceOrder,
    ServicePayment,
    getCatalog,
    paymentEnv,
    fetchImpl
}) {
    const router = express.Router();
    const requireClient = createClientAuthMiddleware({ verifyIdToken, getClientProfile });
    const orders = createServiceOrderHandlers({ ServiceOrder, getCatalog });
    const payments = createPaymentHandlers({ ServiceOrder, ServicePayment, env: paymentEnv, fetchImpl });
    const orderSubmissionLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 10,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        message: { success: false, message: "Too many project requests were submitted. Please try again later." }
    });

    router.get("/me", requireClient, (req, res) => {
        res.set("Cache-Control", "no-store");
        return res.json({
            success: true,
            client: req.client
        });
    });
    router.get("/orders", requireClient, orders.listClientOrders);
    router.post("/orders", orderSubmissionLimiter, requireClient, orders.createClientOrder);
    router.post("/orders/:orderId/accept-quotation", requireClient, orders.acceptQuotation);
    router.post("/orders/:orderId/payments", orderSubmissionLimiter, requireClient, payments.createPaymentOrder);
    router.post("/orders/:orderId/payments/verify", orderSubmissionLimiter, requireClient, payments.verifyCheckoutSignature);

    return router;
}

module.exports = { createClientRouter };
