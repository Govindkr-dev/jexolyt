const express = require("express");
const {
    createStaffInquiryHandler,
    createStaffInquiryReplyHandler
} = require("../controllers/staffInquiryController");
const { createInquiryReplyService } = require("../controllers/inquiryReplyController");

function createStaffRouter({ AdminRecord, verifyIdToken, getFirestore, getCatalog }) {
    const router = express.Router();
    const dependencies = { AdminRecord, verifyIdToken, getFirestore, getCatalog };
    const { sendReply } = createInquiryReplyService({ AdminRecord });
    router.get("/inquiries", createStaffInquiryHandler(dependencies));
    router.post("/inquiries/:id/replies", createStaffInquiryReplyHandler({
        ...dependencies,
        sendReply
    }));
    return router;
}

module.exports = { createStaffRouter };
