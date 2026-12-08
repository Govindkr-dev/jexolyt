const INVALID_TOKEN_CODES = new Set([
    "auth/argument-error",
    "auth/id-token-expired",
    "auth/id-token-revoked",
    "auth/invalid-id-token",
    "auth/user-disabled",
    "auth/user-not-found"
]);

function createClientAuthMiddleware({ verifyIdToken, getClientProfile }) {
    if (typeof verifyIdToken !== "function" || typeof getClientProfile !== "function") {
        throw new TypeError("Client authentication requires token verification and profile lookup.");
    }

    return async function requireClient(req, res, next) {
        const authorization = req.get("authorization");
        const match = typeof authorization === "string" && authorization.match(/^Bearer ([^\s]+)$/);
        if (!match) {
            return res.status(401).json({ success: false, message: "Sign in to your JEXOLYT client account." });
        }

        try {
            const identity = await verifyIdToken(match[1], true);
            if (
                typeof identity?.uid !== "string" ||
                !identity.uid ||
                identity.firebase?.sign_in_provider === "anonymous"
            ) {
                return res.status(401).json({ success: false, message: "A valid client sign-in is required." });
            }
            if (identity.email_verified !== true) {
                return res.status(403).json({ success: false, message: "Verify your email address before using JEXOLYT client services." });
            }

            const profile = await getClientProfile(identity.uid);
            if (
                !profile ||
                profile.uid !== identity.uid ||
                typeof profile.email !== "string" ||
                typeof identity.email !== "string" ||
                profile.email.trim().toLowerCase() !== identity.email.trim().toLowerCase()
            ) {
                return res.status(403).json({ success: false, message: "This account does not have a JEXOLYT client profile." });
            }

            req.client = Object.freeze({
                uid: identity.uid,
                email: identity.email.trim().toLowerCase(),
                name: typeof profile.name === "string" ? profile.name.trim().slice(0, 100) : ""
            });
            return next();
        } catch (error) {
            if (INVALID_TOKEN_CODES.has(error.code)) {
                return res.status(401).json({ success: false, message: "Your client session is invalid or expired. Please sign in again." });
            }
            return next(error);
        }
    };
}

module.exports = { createClientAuthMiddleware };
