const express = require("express");
const { getFirestore } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");
const { createFirebaseAdminHandlers } = require("../controllers/firebaseAdminController");
const { getFirebaseAdminApp } = require("../services/firebaseAdminApp");

const OWNER_EMAILS = ["govindsh.dev@gmail.com", "gkraja82110@gmail.com"];
const PRIMARY_OWNER_EMAIL = "govindsh.dev@gmail.com";

function createFirebaseOwnerRoutes({
    getDatabase = () => getFirestore(getFirebaseAdminApp()),
    getFirebaseAuth = () => getAuth(getFirebaseAdminApp()),
    verifyIdToken = token => getAuth(getFirebaseAdminApp()).verifyIdToken(token),
    handlers
} = {}) {
    const router = express.Router();
    const firebaseHandlers = handlers || createFirebaseAdminHandlers(getDatabase, async () => {}, getFirebaseAuth);

    const requireOwner = (allowedEmails, forbiddenMessage) => async (req, res, next) => {
        const authorization = req.headers.authorization || "";
        const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
        if (!token) {
            return res.status(401).json({ success: false, message: "Firebase authentication is required." });
        }

        let decoded;
        try {
            decoded = await verifyIdToken(token);
        } catch {
            return res.status(401).json({ success: false, message: "Firebase authentication is invalid or expired." });
        }

        const email = String(decoded.email || "").trim().toLowerCase();
        if (!allowedEmails.includes(email)) {
            return res.status(403).json({ success: false, message: forbiddenMessage });
        }

        req.user = { role: "super_admin", email };
        return next();
    };

    router.post(
        "/staff/provision",
        requireOwner([PRIMARY_OWNER_EMAIL], "Only the Super Admin can provision staff accounts."),
        firebaseHandlers.provisionStaff
    );
    router.post(
        "/team/website-visibility",
        requireOwner(OWNER_EMAILS, "Only an authorized owner can change public team visibility."),
        firebaseHandlers.setTeamWebsiteVisibility
    );
    router.patch(
        "/applications/:id/status",
        requireOwner(OWNER_EMAILS, "Only an authorized owner can review Join Us applications."),
        firebaseHandlers.updateJoinApplicationStatus
    );
    router.patch(
        "/profiles/:type/:id",
        requireOwner(OWNER_EMAILS, "Only an authorized owner can edit workforce profiles."),
        firebaseHandlers.updateWorkforceProfile
    );
    router.delete(
        "/profiles/:type/:id",
        requireOwner(OWNER_EMAILS, "Only an authorized owner can delete workforce profiles."),
        firebaseHandlers.deleteWorkforceProfile
    );

    return router;
}

module.exports = { createFirebaseOwnerRoutes };
