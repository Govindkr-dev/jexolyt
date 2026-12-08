const mongoose = require("mongoose");

const lineItemSchema = new mongoose.Schema({
    id: { type: String, required: true, maxlength: 60 },
    name: { type: String, required: true, maxlength: 120 },
    price: { type: Number, min: 0, default: null },
    billing: { type: String, enum: ["once", "monthly"], required: true },
    quoteRequired: { type: Boolean, default: false }
}, { _id: false });

const timelineEntrySchema = new mongoose.Schema({
    status: { type: String, required: true, maxlength: 40 },
    note: { type: String, required: true, maxlength: 500 },
    actorType: { type: String, enum: ["client", "admin", "system"], required: true },
    actorId: { type: String, required: true, maxlength: 100 },
    createdAt: { type: Date, required: true }
}, { _id: false });

const serviceOrderSchema = new mongoose.Schema({
    orderId: { type: String, required: true, unique: true, immutable: true },
    clientUid: { type: String, required: true, immutable: true, index: true },
    clientEmail: { type: String, required: true, maxlength: 254, immutable: true },
    clientName: { type: String, required: true, maxlength: 100, immutable: true },
    clientPhone: { type: String, required: true, maxlength: 16 },
    idempotencyKey: { type: String, required: true, maxlength: 36, immutable: true },
    serviceId: { type: String, required: true, maxlength: 60, immutable: true },
    serviceName: { type: String, required: true, maxlength: 120, immutable: true },
    packageId: { type: String, enum: ["basic", "standard", "premium", "custom"], required: true, immutable: true },
    packageName: { type: String, required: true, maxlength: 40, immutable: true },
    selectedFeatures: { type: [lineItemSchema], default: [], immutable: true },
    additionalServices: { type: [lineItemSchema], default: [], immutable: true },
    deliveryPreference: { type: String, enum: ["standard", "priority", "flexible"], required: true, immutable: true },
    requirements: { type: String, maxlength: 5000, default: "", immutable: true },
    estimate: {
        oneTimeTotal: { type: Number, min: 0, required: true },
        monthlyTotal: { type: Number, min: 0, required: true },
        quotationRequired: { type: Boolean, required: true }
    },
    status: {
        type: String,
        enum: ["submitted", "quoted", "quote-accepted", "in-progress", "completed", "cancelled"],
        default: "submitted",
        index: true
    },
    paymentStatus: {
        type: String,
        enum: ["not-required", "unpaid", "pending", "paid", "failed", "refunded"],
        default: "unpaid",
        index: true
    },
    quotation: {
        version: { type: Number, min: 0, default: 0 },
        oneTimeTotal: { type: Number, min: 0, default: null },
        monthlyTotal: { type: Number, min: 0, default: null },
        scope: { type: String, maxlength: 5000, default: "" },
        deliveryDays: { type: Number, min: 1, max: 365, default: null },
        revisions: { type: String, maxlength: 300, default: "" },
        support: { type: String, maxlength: 300, default: "" },
        paymentTerms: { type: String, maxlength: 2000, default: "" },
        issuedBy: { type: String, maxlength: 254, default: "" },
        issuedAt: { type: Date, default: null },
        acceptedAt: { type: Date, default: null }
    },
    timeline: { type: [timelineEntrySchema], default: [] }
}, { timestamps: true, minimize: false });

serviceOrderSchema.index({ clientUid: 1, idempotencyKey: 1 }, { unique: true });
serviceOrderSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("ServiceOrder", serviceOrderSchema);
