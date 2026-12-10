const express = require("express");
const {
    createStaffInquiryHandler,
    createStaffInquiryReplyHandler
} = require("../controllers/staffInquiryController");
const { createStaffProfileImageHandlers } = require("../controllers/staffProfileImageController");
const { createInquiryReplyService } = require("../controllers/inquiryReplyController");

function createStaffRouter({ AdminRecord, verifyIdToken, getFirestore, getCatalog }) {
    const router = express.Router();
    const dependencies = { AdminRecord, verifyIdToken, getFirestore, getCatalog };
    const profileImages = createStaffProfileImageHandlers({ verifyIdToken, getFirestore });
    const { sendReply } = createInquiryReplyService({ AdminRecord });
    router.get("/profile-images/:uid/:fileName", profileImages.read);
    router.post(
        "/profile-images",
        express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "100kb" }),
        profileImages.upload
    );
    router.delete("/profile-images", profileImages.remove);
    router.get("/inquiries", createStaffInquiryHandler(dependencies));
    router.post("/inquiries/:id/replies", createStaffInquiryReplyHandler({
        ...dependencies,
        sendReply
    }));
    return router;
}

module.exports = { createStaffRouter };
