const mongoose = require("mongoose");

const paymentWebhookEventSchema = new mongoose.Schema({
    providerEventId: { type: String, required: true, unique: true, maxlength: 100 },
    eventType: { type: String, required: true, maxlength: 100 },
    status: { type: String, enum: ["processing", "processed", "failed"], required: true },
    razorpayOrderId: { type: String, default: null, maxlength: 100 },
    razorpayPaymentId: { type: String, default: null, maxlength: 100 },
    processedAt: { type: Date, default: null }
}, { timestamps: true });

module.exports = mongoose.model("PaymentWebhookEvent", paymentWebhookEventSchema);
