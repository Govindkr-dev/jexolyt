const mongoose = require("mongoose");

const servicePaymentSchema = new mongoose.Schema({
    orderId: { type: String, required: true, index: true },
    clientUid: { type: String, required: true, index: true },
    quoteVersion: { type: Number, required: true, min: 1 },
    razorpayOrderId: { type: String, default: null, unique: true, sparse: true },
    razorpayPaymentId: { type: String, default: null, unique: true, sparse: true },
    amountPaise: { type: Number, required: true, min: 1 },
    currency: { type: String, enum: ["INR"], default: "INR" },
    status: {
        type: String,
        enum: ["creating", "created", "authorized", "captured", "failed", "refunded", "creation-unknown"],
        default: "creating",
        index: true
    },
    failureCode: { type: String, maxlength: 100, default: null },
    capturedAt: { type: Date, default: null },
    refundedAt: { type: Date, default: null }
}, { timestamps: true });

servicePaymentSchema.index({ orderId: 1, quoteVersion: 1 }, { unique: true });
servicePaymentSchema.index({ clientUid: 1, createdAt: -1 });

module.exports = mongoose.model("ServicePayment", servicePaymentSchema);
